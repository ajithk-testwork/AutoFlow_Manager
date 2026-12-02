import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
  Platform,
  Keyboard,
  KeyboardAvoidingView,
} from "react-native";

import DateTimePicker from "@react-native-community/datetimepicker";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { storage } from "@/utils/storage";

import {
  DailyAttendanceItem,
  fetchDailyAttendance,
  fetchMonthlyAttendance,
  markEmployeeAttendance,
} from "@/services/employeeService";

const today = () => {
  const date = new Date();

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

const dateFromYMD = (value: string) => {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
};

const formatYMD = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

const displayDate = (value: string) =>
  dateFromYMD(value).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

const monthLabel = (value: string) =>
  dateFromYMD(`${value}-01`).toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
  });

const shiftMonth = (value: string, offset: number) => {
  const [year, month] = value.split("-").map(Number);
  const date = new Date(year, month - 1 + offset, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
};

export default function EmployeeAttendanceScreen() {
  const router = useRouter();

  const [serviceId, setServiceId] = useState("");
  const [selectedDate, setSelectedDate] = useState(today());

  const [attendance, setAttendance] = useState<DailyAttendanceItem[]>([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [savingId, setSavingId] = useState("");

  const [error, setError] = useState("");
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  });
  const [monthlyRecords, setMonthlyRecords] = useState<any[]>([]);
  const [selectedLeave, setSelectedLeave] = useState<any | null>(null);

  const [absentModalVisible, setAbsentModalVisible] = useState(false);

  const [selectedEmployee, setSelectedEmployee] =
    useState<DailyAttendanceItem | null>(null);

  const [leaveReason, setLeaveReason] = useState("");

  const loadAttendance = useCallback(
    async (date: string, showLoader = false) => {
      try {
        if (showLoader) setLoading(true);

        setError("");

        const savedServiceId = await storage.getItem(
          "autoflow_service_id",
        );

        if (!savedServiceId) {
          throw new Error("Please select a service first.");
        }

        setServiceId(savedServiceId);

        const response = await fetchDailyAttendance(savedServiceId, date);

        setAttendance(response.attendance || []);
      } catch (err: any) {
        console.log(
          "Attendance loading error:",
          err.response?.data || err.message,
        );

        setError(
          err.response?.data?.message ||
            err.message ||
            "Unable to load attendance.",
        );
      } finally {
        if (showLoader) setLoading(false);
      }
    },
    [],
  );

  const loadMonthlyAttendance = useCallback(async (month: string) => {
    try {
      const savedServiceId = serviceId || await storage.getItem("autoflow_service_id");
      if (!savedServiceId) return;
      const response = await fetchMonthlyAttendance(savedServiceId, month);
      setMonthlyRecords(response.attendance || []);
    } catch (err: any) {
      console.log("Monthly attendance error:", err.response?.data || err.message);
      setMonthlyRecords([]);
    }
  }, [serviceId]);

  useFocusEffect(
    useCallback(() => {
      loadAttendance(selectedDate, true);
      loadMonthlyAttendance(calendarMonth);
    }, [loadAttendance, loadMonthlyAttendance, selectedDate, calendarMonth]),
  );

  const handleDateChange = (event: any, date?: Date) => {
    if (event.type === "dismissed") {
      setShowDatePicker(false);
      return;
    }

    if (date) {
      const formatted = formatYMD(date);
      setSelectedDate(formatted);
      setCalendarMonth(formatted.slice(0, 7));
      setSelectedLeave(null);
    }

    if (Platform.OS === "android") {
      setShowDatePicker(false);
    }
  };

  const saveAttendance = async (
    item: DailyAttendanceItem,
    status: "Present" | "Absent",
    note = "",
  ) => {
    try {
      setSavingId(item.employee._id);

      await markEmployeeAttendance({
        serviceId,
        employeeId: item.employee._id,
        date: selectedDate,
        status,
        note,
      });

      await loadAttendance(selectedDate);
      await loadMonthlyAttendance(calendarMonth);

      setAbsentModalVisible(false);
      setSelectedEmployee(null);
      setLeaveReason("");
    } catch (err: any) {
      Alert.alert(
        "Attendance Error",
        err.response?.data?.message ||
          err.message ||
          "Unable to update attendance.",
      );
    } finally {
      setSavingId("");
    }
  };

  const markPresent = (item: DailyAttendanceItem) => {
    Alert.alert("Mark Present", `Mark ${item.employee.name} as Present?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Confirm",
        onPress: () => saveAttendance(item, "Present"),
      },
    ]);
  };

  const openAbsentModal = (item: DailyAttendanceItem) => {
    setSelectedEmployee(item);
    setLeaveReason("");
    setAbsentModalVisible(true);
  };

  const confirmAbsent = async () => {
    if (!selectedEmployee) return;

    const reason = leaveReason.trim();

    if (!reason) {
      Alert.alert("Reason required", "Please enter the leave reason.");
      return;
    }

    await saveAttendance(selectedEmployee, "Absent", reason);
  };

  const presentCount = attendance.filter(
    (item) => item.attendance.status === "Present" && !item.isWeeklyOff,
  ).length;

  const absentCount = attendance.filter(
    (item) => item.attendance.status === "Absent",
  ).length;

  const weeklyOffCount = attendance.filter((item) => item.isWeeklyOff).length;

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadAttendance(selectedDate);
    setRefreshing(false);
  };

  if (loading) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-slate-50">
        <ActivityIndicator size="large" color="#2563EB" />
        <Text className="mt-3 text-sm text-slate-500">
          Loading attendance...
        </Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-slate-50" edges={["top"]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
        }
      >
        <View className="px-5 pb-10 pt-5">
          {/* Header */}

          <View className="flex-row items-center">
            <Pressable
              onPress={() => router.back()}
              className="mr-3 h-10 w-10 items-center justify-center rounded-full bg-white"
            >
              <Text className="text-xl text-slate-700">‹</Text>
            </Pressable>

            <View className="flex-1">
              <Text className="text-2xl font-extrabold text-slate-900">
                Attendance
              </Text>
              <Text className="mt-1 text-sm text-slate-500">
                Manage daily employee attendance
              </Text>
            </View>
          </View>

          {/* Date Selector */}

          <View className="mt-6">
            <Text className="mb-2 text-sm font-bold text-slate-700">
              Select Date
            </Text>

            <Pressable
              onPress={() => setShowDatePicker(true)}
              className="flex-row items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-4"
            >
              <Text className="font-semibold text-slate-900">
                {displayDate(selectedDate)}
              </Text>
              <Text className="text-xl">📅</Text>
            </Pressable>

            {showDatePicker && (
              <View className="mt-3 rounded-2xl border border-slate-200 bg-white p-3">
                <DateTimePicker
                  value={dateFromYMD(selectedDate)}
                  mode="date"
                  display={Platform.OS === "ios" ? "spinner" : "default"}
                  themeVariant="light"
                  textColor="#0F172A"
                  maximumDate={new Date()}
                  onChange={handleDateChange}
                />

                {Platform.OS === "ios" && (
                  <Pressable
                    onPress={() => setShowDatePicker(false)}
                    className="mt-2 items-center rounded-xl bg-blue-600 py-3"
                  >
                    <Text className="font-bold text-white">Done</Text>
                  </Pressable>
                )}
              </View>
            )}
          </View>

          {/* Month-wise attendance calendar */}
          <View className="mt-5 rounded-2xl border border-slate-100 bg-white p-4">
            <View className="mb-4 flex-row items-center justify-between">
              <Pressable
                onPress={() => {
                  const next = shiftMonth(calendarMonth, -1);
                  setCalendarMonth(next);
                  loadMonthlyAttendance(next);
                }}
                className="h-9 w-9 items-center justify-center rounded-full bg-slate-100"
              >
                <Text className="text-lg font-bold text-slate-700">‹</Text>
              </Pressable>
              <Text className="text-base font-extrabold text-slate-900">
                {monthLabel(calendarMonth)}
              </Text>
              <Pressable
                onPress={() => {
                  const next = shiftMonth(calendarMonth, 1);
                  const todayMonth = today().slice(0, 7);
                  if (next > todayMonth) return;
                  setCalendarMonth(next);
                  loadMonthlyAttendance(next);
                }}
                disabled={calendarMonth >= today().slice(0, 7)}
                className="h-9 w-9 items-center justify-center rounded-full bg-slate-100"
              >
                <Text className="text-lg font-bold text-slate-700">›</Text>
              </Pressable>
            </View>

            <View className="mb-2 flex-row">
              {["S", "M", "T", "W", "T", "F", "S"].map((day, index) => (
                <Text key={`${day}-${index}`} className="w-[14.285%] text-center text-xs font-bold text-slate-400">
                  {day}
                </Text>
              ))}
            </View>

            {(() => {
              const [year, month] = calendarMonth.split("-").map(Number);
              const firstWeekday = new Date(year, month - 1, 1).getDay();
              const days = new Date(year, month, 0).getDate();
              const cells = [
                ...Array(firstWeekday).fill(null),
                ...Array.from({ length: days }, (_, index) => index + 1),
              ];
              while (cells.length % 7) cells.push(null);

              const recordsByDate = new Map(
                monthlyRecords.map((record) => [record.date, record]),
              );

              return (
                <View className="flex-row flex-wrap">
                  {cells.map((day, index) => {
                    if (!day) return <View key={`empty-${index}`} className="w-[14.285%] p-1" />;
                    const date = `${calendarMonth}-${String(day).padStart(2, "0")}`;
                    const record = recordsByDate.get(date);
                    const isAbsent = record?.status === "Absent";
                    const isPresent = record?.status === "Present";
                    const isSelected = selectedDate === date;

                    return (
                      <Pressable
                        key={date}
                        onPress={() => {
                          setSelectedDate(date);
                          if (isAbsent) setSelectedLeave(record);
                          else setSelectedLeave(null);
                        }}
                        className="w-[14.285%] p-1"
                      >
                        <View className={`h-9 items-center justify-center rounded-full ${
                          isSelected ? "border-2 border-blue-600" :
                          isAbsent ? "bg-red-100" :
                          isPresent ? "bg-green-100" : "bg-slate-50"
                        }`}>
                          <Text className={`text-xs font-bold ${
                            isAbsent ? "text-red-700" :
                            isPresent ? "text-green-700" : "text-slate-700"
                          }`}>{day}</Text>
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              );
            })()}

            <View className="mt-3 flex-row flex-wrap gap-3">
              <Text className="text-xs font-medium text-green-700">● Present</Text>
              <Text className="text-xs font-medium text-red-700">● Absent</Text>
              <Text className="text-xs font-medium text-slate-500">○ Not marked / Weekly off</Text>
            </View>

            {selectedLeave ? (
              <View className="mt-3 rounded-xl border border-red-100 bg-red-50 p-3">
                <Text className="text-xs font-bold text-red-700">
                  Leave · {displayDate(selectedLeave.date)}
                </Text>
                <Text className="mt-1 text-sm text-red-900">
                  {selectedLeave.note || "No reason provided"}
                </Text>
                <Text className="mt-1 text-xs text-red-600">
                  {selectedLeave.employeeId?.name || ""}
                </Text>
              </View>
            ) : null}
          </View>

          {/* Summary */}

          <View className="mt-5 flex-row gap-2">
            <View className="flex-1 rounded-2xl bg-white p-3">
              <Text className="text-xs text-slate-500">Total</Text>
              <Text className="mt-2 text-2xl font-extrabold text-slate-900">
                {attendance.length}
              </Text>
            </View>

            <View className="flex-1 rounded-2xl bg-green-50 p-3">
              <Text className="text-xs text-green-700">Present</Text>
              <Text className="mt-2 text-2xl font-extrabold text-green-700">
                {presentCount}
              </Text>
            </View>

            <View className="flex-1 rounded-2xl bg-red-50 p-3">
              <Text className="text-xs text-red-700">Absent</Text>
              <Text className="mt-2 text-2xl font-extrabold text-red-700">
                {absentCount}
              </Text>
            </View>
          </View>

          {weeklyOffCount > 0 && (
            <Text className="mt-3 text-xs text-slate-500">
              Weekly Off: {weeklyOffCount}
            </Text>
          )}

          {/* Error */}

          {error ? (
            <View className="mt-5 rounded-2xl bg-red-50 p-4">
              <Text className="font-semibold text-red-700">{error}</Text>

              <Pressable
                onPress={() => loadAttendance(selectedDate, true)}
                className="mt-2"
              >
                <Text className="font-bold text-red-700">Retry</Text>
              </Pressable>
            </View>
          ) : null}

          {/* Employee List */}

          <View className="mt-7">
            <View className="mb-3 flex-row items-center justify-between">
              <Text className="text-lg font-extrabold text-slate-900">
                Employee List
              </Text>
              <Text className="text-xs text-slate-500">
                {attendance.length} employees
              </Text>
            </View>

            {attendance.length === 0 ? (
              <View className="items-center rounded-2xl bg-white p-8">
                <Text className="text-4xl">👥</Text>
                <Text className="mt-3 font-bold text-slate-800">
                  No employees found
                </Text>
                <Text className="mt-1 text-center text-sm text-slate-500">
                  Add employees or check their joining dates.
                </Text>
              </View>
            ) : (
              attendance.map((item) => {
                const employee = item.employee;
                const status = item.attendance.status;
                const isSaving = savingId === employee._id;

                return (
                  <View
                    key={employee._id}
                    className="mb-3 rounded-2xl border border-slate-100 bg-white p-4"
                  >
                    <View className="flex-row items-center">
                      <View className="h-11 w-11 items-center justify-center rounded-full bg-blue-50">
                        <Text className="font-extrabold text-blue-700">
                          {employee.name.charAt(0).toUpperCase()}
                        </Text>
                      </View>

                      <View className="ml-3 flex-1">
                        <Text className="font-bold text-slate-900">
                          {employee.name}
                        </Text>
                        <Text className="mt-1 text-xs text-slate-500">
                          {employee.phone || "No phone number"}
                        </Text>
                      </View>

                      <View
                        className={`rounded-full px-3 py-1 ${
                          status === "Present"
                            ? "bg-green-50"
                            : status === "Absent"
                              ? "bg-red-50"
                              : "bg-slate-100"
                        }`}
                      >
                        <Text
                          className={`text-xs font-bold ${
                            status === "Present"
                              ? "text-green-700"
                              : status === "Absent"
                                ? "text-red-700"
                                : "text-slate-600"
                          }`}
                        >
                          {status}
                        </Text>
                      </View>
                    </View>

                    {item.isWeeklyOff ? (
                      <View className="mt-4 rounded-xl bg-slate-50 p-3">
                        <Text className="text-center text-sm font-semibold text-slate-500">
                          Weekly Off · No salary deduction
                        </Text>
                      </View>
                    ) : (
                      <View className="mt-4 flex-row gap-2">
                        <Pressable
                          disabled={isSaving}
                          onPress={() => markPresent(item)}
                          className={`flex-1 items-center rounded-xl py-3 ${
                            status === "Present"
                              ? "bg-green-600"
                              : "border border-green-200 bg-white"
                          }`}
                        >
                          {isSaving && status !== "Present" ? (
                            <ActivityIndicator color="#16A34A" />
                          ) : (
                            <Text
                              className={`font-bold ${
                                status === "Present"
                                  ? "text-white"
                                  : "text-green-700"
                              }`}
                            >
                              Present
                            </Text>
                          )}
                        </Pressable>

                        <Pressable
                          disabled={isSaving}
                          onPress={() => openAbsentModal(item)}
                          className={`flex-1 items-center rounded-xl py-3 ${
                            status === "Absent"
                              ? "bg-red-600"
                              : "border border-red-200 bg-white"
                          }`}
                        >
                          <Text
                            className={`font-bold ${
                              status === "Absent"
                                ? "text-white"
                                : "text-red-600"
                            }`}
                          >
                            Absent
                          </Text>
                        </Pressable>
                      </View>
                    )}

                    {status === "Absent" && item.attendance.note ? (
                      <View className="mt-3 rounded-xl bg-red-50 p-3">
                        <Text className="text-xs font-semibold text-red-700">
                          Leave Reason
                        </Text>
                        <Text className="mt-1 text-sm text-red-800">
                          {item.attendance.note}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                );
              })
            )}
          </View>
        </View>
      </ScrollView>

      {/* Absent Reason Modal */}

      <Modal
        visible={absentModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => {
          Keyboard.dismiss();
          setAbsentModalVisible(false);
        }}
      >
        <KeyboardAvoidingView
          className="flex-1 justify-end bg-black/40"
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          keyboardVerticalOffset={0}
        >
          <View className="max-h-[85%] rounded-t-3xl bg-white px-5 pb-6 pt-6">
            {/* Header */}

            <View className="mb-5 flex-row items-center justify-between">
              <Text className="text-xl font-extrabold text-slate-900">
                Mark Absent
              </Text>

              <Pressable
                onPress={() => {
                  Keyboard.dismiss();
                  setAbsentModalVisible(false);
                }}
                className="rounded-full bg-slate-100 px-3 py-2"
              >
                <Text className="font-bold text-slate-600">✕</Text>
              </Pressable>
            </View>

            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingBottom: 12 }}
            >
              {/* Employee */}

              <Text className="mb-2 text-sm text-slate-600">Employee</Text>

              <Text className="mb-5 text-base font-bold text-slate-900">
                {selectedEmployee?.employee.name}
              </Text>

              {/* Leave Reason */}

              <Text className="mb-2 text-sm font-semibold text-slate-700">
                Leave Reason *
              </Text>

              <TextInput
                value={leaveReason}
                onChangeText={setLeaveReason}
                placeholder="Example: Fever, personal leave..."
                placeholderTextColor="#94A3B8"
                multiline
                maxLength={500}
                textAlignVertical="top"
                className="min-h-28 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-900"
              />

              <Text className="mt-1 text-right text-xs text-slate-400">
                {leaveReason.length}/500
              </Text>

              {/* Save Button */}

              <Pressable
                onPress={confirmAbsent}
                disabled={!leaveReason.trim() || savingId !== ""}
                className={`mt-5 items-center rounded-xl py-4 ${
                  !leaveReason.trim() || savingId !== ""
                    ? "bg-red-300"
                    : "bg-red-600"
                }`}
              >
                {savingId !== "" ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text className="font-extrabold text-white">
                    Confirm Absent
                  </Text>
                )}
              </Pressable>

              <Pressable
                onPress={() => Keyboard.dismiss()}
                className="mt-3 items-center py-2"
              >
                <Text className="font-semibold text-slate-500">
                  Close Keyboard
                </Text>
              </Pressable>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}
