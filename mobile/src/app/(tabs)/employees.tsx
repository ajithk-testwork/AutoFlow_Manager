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
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { useRouter } from "expo-router";

import DateTimePicker from "@react-native-community/datetimepicker";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "expo-router";
import { storage } from "@/utils/storage";

import {
  Employee,
  EmployeePayload,
  fetchEmployees,
  createEmployee,
  updateEmployee,
  deactivateEmployee,
} from "@/services/employeeService";

/* -------------------- Constants -------------------- */

const DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

/* -------------------- Date Helpers -------------------- */

// Local date without UTC timezone conversion
const today = () => {
  const date = new Date();

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

// Convert YYYY-MM-DD to local Date
const dateFromYMD = (value: string) => {
  const [year, month, day] = value.split("-").map(Number);

  return new Date(year, month - 1, day);
};

// Convert Date to YYYY-MM-DD without timezone issue
const formatYMD = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

// Validate calendar date
const isValidYMD = (value: string) => {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);

  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
};

/* -------------------- Currency -------------------- */

const currency = (amount: number) =>
  `₹${(Number(amount) || 0).toLocaleString("en-IN")}`;

/* -------------------- Screen -------------------- */

export default function EmployeesScreen() {
  const router = useRouter();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [serviceId, setServiceId] = useState("");

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deactivating, setDeactivating] = useState(false);
  const [employeeToDeactivate, setEmployeeToDeactivate] =
    useState<Employee | null>(null);
  const [feedback, setFeedback] = useState("");

  const [error, setError] = useState("");

  const [modalVisible, setModalVisible] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);

  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);

  /* -------------------- Form States -------------------- */

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [monthlySalary, setMonthlySalary] = useState("");
  const [joiningDate, setJoiningDate] = useState(today());

  const [weeklyOffDays, setWeeklyOffDays] = useState<string[]>(["Sunday"]);

  /* -------------------- Load Employees -------------------- */

  const loadEmployees = useCallback(async () => {
    try {
      setError("");

      const savedServiceId = await 	storage.getItem(
        "autoflow_service_id",
      );

      if (!savedServiceId) {
        throw new Error("Please select a service first.");
      }

      setServiceId(savedServiceId);

      const data = await fetchEmployees(savedServiceId);

      setEmployees(data);
    } catch (err: any) {
      console.log("Employee loading error:", err.response?.data || err.message);

      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to load employees.",
      );
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      let mounted = true;

      const load = async () => {
        setLoading(true);

        await loadEmployees();

        if (mounted) {
          setLoading(false);
        }
      };

      load();

      return () => {
        mounted = false;
      };
    }, [loadEmployees]),
  );

  /* -------------------- Form Reset -------------------- */

  const resetForm = () => {
    setEditingEmployee(null);

    setName("");
    setPhone("");
    setMonthlySalary("");
    setJoiningDate(today());

    setWeeklyOffDays(["Sunday"]);
    setShowDatePicker(false);
  };

  /* -------------------- Open Add Modal -------------------- */

  const openAddModal = () => {
    resetForm();
    setModalVisible(true);
  };

  /* -------------------- Open Edit Modal -------------------- */

  const openEditModal = (employee: Employee) => {
    setEditingEmployee(employee);

    setName(employee.name || "");
    setPhone(employee.phone || "");

    setMonthlySalary(String(employee.monthlySalary || ""));

    setJoiningDate(employee.joiningDate || today());

    setWeeklyOffDays(employee.weeklyOffDays || ["Sunday"]);

    setShowDatePicker(false);
    setModalVisible(true);
  };

  /* -------------------- Weekly Off Selection -------------------- */

  const toggleWeeklyOff = (day: string) => {
    setWeeklyOffDays((current) =>
      current.includes(day)
        ? current.filter((item) => item !== day)
        : [...current, day],
    );
  };

  /* -------------------- Date Picker Handler -------------------- */

  const handleDateChange = (event: any, selectedDate?: Date) => {
    if (event.type === "dismissed") {
      setShowDatePicker(false);
      return;
    }

    if (selectedDate) {
      setJoiningDate(formatYMD(selectedDate));
    }

    if (Platform.OS === "android") {
      setShowDatePicker(false);
    }
  };

  /* -------------------- Save Employee -------------------- */

  const handleSave = async () => {
    const cleanName = name.trim();
    const salary = Number(monthlySalary);

    if (!cleanName) {
      Alert.alert("Required", "Please enter employee name.");
      return;
    }

    if (!Number.isFinite(salary) || salary <= 0) {
      Alert.alert(
        "Invalid salary",
        "Monthly salary must be greater than zero.",
      );
      return;
    }

    // Validate date without timezone conversion
    if (!isValidYMD(joiningDate)) {
      Alert.alert("Invalid date", "Please select a valid joining date.");
      return;
    }

    if (!serviceId) {
      Alert.alert("Service missing", "Please select a service first.");
      return;
    }

    const payload: EmployeePayload = {
      serviceId,
      name: cleanName,
      phone: phone.trim(),
      monthlySalary: salary,
      joiningDate,
      weeklyOffDays,
    };

    try {
      setSaving(true);

      if (editingEmployee) {
        // Update API uses the employee MongoDB _id in the URL.
        // Do NOT send serviceId in the update body.
        if (!editingEmployee._id) {
          throw new Error(
            "Employee ID not found. Please close and reopen Edit.",
          );
        }

        await updateEmployee(editingEmployee._id, {
          name: cleanName,
          phone: phone.trim(),
          monthlySalary: salary,
          joiningDate,
          weeklyOffDays,
        });

        setModalVisible(false);
        resetForm();
        await loadEmployees();

        Alert.alert("Success", "Employee updated successfully.");
      } else {
        await createEmployee(payload);

        setModalVisible(false);
        resetForm();
        await loadEmployees();

        Alert.alert("Success", "Employee added successfully.");
      }
    } catch (err: any) {
      console.log(
        editingEmployee ? "Update employee error:" : "Create employee error:",
        err.response?.data || err.message,
      );

      Alert.alert(
        editingEmployee ? "Update Failed" : "Unable to save",
        err.response?.data?.message ||
          err.message ||
          "Please check your connection and try again.",
      );
    } finally {
      setSaving(false);
    }
  };

  /* -------------------- Deactivate Employee -------------------- */

  const handleDeactivate = (employee: Employee) => {
    setFeedback("");
    setEmployeeToDeactivate(employee);
  };

  const confirmDeactivate = async () => {
    if (!employeeToDeactivate?._id || deactivating) return;

    const employee = employeeToDeactivate;

    try {
      setDeactivating(true);
      setError("");

      const result = await deactivateEmployee(employee._id);

      if (result?.success === false) {
        throw new Error(result.message || "Unable to deactivate employee.");
      }

      // Remove only from the active list. Backend preserves attendance/payroll.
      setEmployees((current) =>
        current.filter((item) => item._id !== employee._id),
      );

      setEmployeeToDeactivate(null);
      setFeedback(`${employee.name} deactivated successfully.`);
    } catch (err: any) {
      console.log(
        "Deactivate employee error:",
        err.response?.data || err.message,
      );

      setEmployeeToDeactivate(null);
      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to deactivate employee. Please try again.",
      );
    } finally {
      setDeactivating(false);
    }
  };

  /* -------------------- Refresh -------------------- */

  const handleRefresh = async () => {
    setRefreshing(true);

    await loadEmployees();

    setRefreshing(false);
  };

  /* -------------------- Loading Screen -------------------- */

  if (loading) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-slate-50">
        <ActivityIndicator size="large" color="#2563EB" />

        <Text className="mt-3 text-sm text-slate-500">
          Loading employees...
        </Text>
      </SafeAreaView>
    );
  }

  /* -------------------- Main Screen -------------------- */

  return (
    <SafeAreaView className="flex-1 bg-slate-50" edges={["top"]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor="#2563EB"
          />
        }
      >
        <View className="px-5 pb-12 pt-5">
          {/* Header */}

          {/* Header */}
          <View>
            <Text className="text-2xl font-extrabold text-slate-900">
              Employees
            </Text>

            <Text className="mt-1 text-sm text-slate-500">
              Manage your team and monthly salary
            </Text>
          </View>

          {/* Employee Actions */}
          <View className="mt-5 flex-row items-center gap-3">
            {/* Add Employee */}
            <Pressable
              onPress={openAddModal}
              className="h-12 flex-1 items-center justify-center rounded-xl bg-blue-600"
            >
              <Text className="text-sm font-bold text-white">+ Add</Text>
            </Pressable>

            {/* Attendance */}
            <Pressable
              onPress={() => router.push("/employee/attendance")}
              className="h-12 flex-1 items-center justify-center rounded-xl border border-blue-200 bg-white"
            >
              <Text className="text-sm font-bold text-blue-700">
                Attendance
              </Text>
            </Pressable>

            {/* Payroll */}
            <Pressable
              onPress={() => router.push("/employee/payroll")}
              className="h-12 flex-1 items-center justify-center rounded-xl border border-green-200 bg-white"
            >
              <Text className="text-sm font-bold text-green-700">Payroll</Text>
            </Pressable>
          </View>

          {/* Summary Cards */}

          <View className="mt-6 flex-row gap-3">
            <View className="flex-1 rounded-2xl bg-white p-4">
              <Text className="text-xs font-medium text-slate-500">
                Total Employees
              </Text>

              <Text className="mt-2 text-3xl font-extrabold text-slate-900">
                {employees.length}
              </Text>
            </View>

            <View className="flex-1 rounded-2xl bg-white p-4">
              <Text className="text-xs font-medium text-slate-500">
                Monthly Salary
              </Text>

              <Text className="mt-2 text-2xl font-extrabold text-blue-600">
                {currency(
                  employees.reduce(
                    (sum, employee) =>
                      sum + Number(employee.monthlySalary || 0),
                    0,
                  ),
                )}
              </Text>
            </View>
          </View>

          {feedback ? (
            <View className="mt-4 rounded-xl border border-green-200 bg-green-50 p-3">
              <Text className="text-sm font-semibold text-green-700">
                {feedback}
              </Text>
            </View>
          ) : null}

          {/* Error Message */}

          {error ? (
            <View className="mt-5 rounded-2xl bg-red-50 p-4">
              <Text className="font-semibold text-red-700">{error}</Text>

              <Pressable onPress={handleRefresh} className="mt-2">
                <Text className="font-bold text-red-700">Try again</Text>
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
                {employees.length} active
              </Text>
            </View>

            {employees.length === 0 ? (
              <View className="items-center rounded-3xl bg-white px-6 py-10">
                <Text className="text-4xl">👥</Text>

                <Text className="mt-4 text-base font-bold text-slate-800">
                  No employees yet
                </Text>

                <Text className="mt-2 text-center text-sm text-slate-500">
                  Add your first employee to manage attendance and payroll.
                </Text>

                <Pressable
                  onPress={openAddModal}
                  className="mt-5 rounded-xl bg-blue-600 px-6 py-3"
                >
                  <Text className="font-bold text-white">+ Add Employee</Text>
                </Pressable>
              </View>
            ) : (
              employees.map((employee) => (
                <View
                  key={employee._id}
                  className="mb-3 rounded-2xl border border-slate-100 bg-white p-4"
                >
                  <View className="flex-row items-center">
                    {/* Avatar */}

                    <View className="h-12 w-12 items-center justify-center rounded-full bg-blue-50">
                      <Text className="text-lg font-extrabold text-blue-700">
                        {employee.name.charAt(0).toUpperCase()}
                      </Text>
                    </View>

                    {/* Employee Details */}

                    <View className="ml-3 flex-1">
                      <Text className="text-base font-bold text-slate-900">
                        {employee.name}
                      </Text>

                      <Text className="mt-1 text-xs text-slate-500">
                        {employee.phone || "No phone number"}
                      </Text>
                    </View>

                    {/* Salary */}

                    <View className="items-end">
                      <Text className="font-extrabold text-slate-900">
                        {currency(employee.monthlySalary)}
                      </Text>

                      <Text className="mt-1 text-[10px] font-semibold text-green-700">
                        ACTIVE
                      </Text>
                    </View>
                  </View>

                  {/* Joining Date and Weekly Off */}

                  <View className="mt-4 border-t border-slate-100 pt-3">
                    <Text className="text-xs text-slate-500">
                      Joining date: {employee.joiningDate}
                    </Text>

                    <Text className="mt-1 text-xs text-slate-500">
                      Weekly off: {employee.weeklyOffDays?.join(", ") || "None"}
                    </Text>
                  </View>

                  {/* Actions */}

                  <View className="mt-4 flex-row gap-2">
                    <Pressable
                      onPress={() => openEditModal(employee)}
                      className="flex-1 items-center rounded-xl border border-blue-200 py-2.5"
                    >
                      <Text className="font-bold text-blue-700">Edit</Text>
                    </Pressable>

                    <Pressable
                      onPress={() => handleDeactivate(employee)}
                      className="flex-1 items-center rounded-xl border border-red-200 py-2.5"
                    >
                      <Text className="font-bold text-red-600">Deactivate</Text>
                    </Pressable>
                  </View>
                </View>
              ))
            )}
          </View>
        </View>
      </ScrollView>

      {/* ---------------- Deactivate Confirmation Modal ---------------- */}

      <Modal
        visible={Boolean(employeeToDeactivate)}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!deactivating) setEmployeeToDeactivate(null);
        }}
      >
        <View className="flex-1 items-center justify-center bg-black/50 px-6">
          <View className="w-full max-w-sm rounded-2xl bg-white p-5">
            <Text className="text-lg font-extrabold text-slate-900">
              Deactivate Employee?
            </Text>

            <Text className="mt-2 text-sm leading-6 text-slate-600">
              Are you sure you want to deactivate{" "}
              {employeeToDeactivate?.name}? Their attendance and payroll
              history will be preserved.
            </Text>

            <View className="mt-5 flex-row gap-3">
              <Pressable
                disabled={deactivating}
                onPress={() => setEmployeeToDeactivate(null)}
                className="flex-1 items-center rounded-xl border border-slate-200 py-3"
              >
                <Text className="font-bold text-slate-700">Cancel</Text>
              </Pressable>

              <Pressable
                disabled={deactivating}
                onPress={confirmDeactivate}
                className={`flex-1 items-center rounded-xl py-3 ${
                  deactivating ? "bg-red-300" : "bg-red-600"
                }`}
              >
                {deactivating ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text className="font-bold text-white">Deactivate</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* ---------------- Add / Edit Modal ---------------- */}

      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => {
          setModalVisible(false);
          setShowDatePicker(false);
        }}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          className="flex-1 justify-end bg-black/40"
        >
          <View className="max-h-[90%] rounded-t-3xl bg-white px-5 pb-8 pt-5">
            {/* Modal Header */}

            <View className="mb-5 flex-row items-center justify-between">
              <Text className="text-xl font-extrabold text-slate-900">
                {editingEmployee ? "Edit Employee" : "Add Employee"}
              </Text>

              <Pressable
                onPress={() => {
                  setModalVisible(false);
                  setShowDatePicker(false);
                }}
                className="rounded-full bg-slate-100 px-3 py-2"
              >
                <Text className="font-bold text-slate-600">✕</Text>
              </Pressable>
            </View>

            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {/* Employee Name */}

              <Text className="mb-2 text-sm font-semibold text-slate-700">
                Employee Name *
              </Text>

              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="Enter employee name"
                placeholderTextColor="#94A3B8"
                className="mb-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-900"
              />

              {/* Phone */}

              <Text className="mb-2 text-sm font-semibold text-slate-700">
                Phone Number
              </Text>

              <TextInput
                value={phone}
                onChangeText={setPhone}
                placeholder="Enter phone number"
                placeholderTextColor="#94A3B8"
                keyboardType="phone-pad"
                className="mb-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-900"
              />

              {/* Monthly Salary */}

              <Text className="mb-2 text-sm font-semibold text-slate-700">
                Monthly Salary (₹) *
              </Text>

              <TextInput
                value={monthlySalary}
                onChangeText={setMonthlySalary}
                placeholder="Example: 15000"
                placeholderTextColor="#94A3B8"
                keyboardType="numeric"
                className="mb-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-900"
              />

              {/* Joining Date Calendar */}

              <Text className="mb-2 text-sm font-semibold text-slate-700">
                Joining Date *
              </Text>

              <Pressable
                onPress={() => setShowDatePicker(true)}
                className="mb-4 flex-row items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-4"
              >
                <Text className="text-base text-slate-900">
                  {dateFromYMD(joiningDate).toLocaleDateString("en-IN", {
                    day: "2-digit",
                    month: "long",
                    year: "numeric",
                  })}
                </Text>

                <Text className="text-xl">📅</Text>
              </Pressable>

              {/* Native Date Picker */}

              {showDatePicker && (
                <View className="mb-4 overflow-hidden rounded-2xl border border-slate-200 bg-white p-3">
                  <DateTimePicker
                    value={dateFromYMD(joiningDate)}
                    mode="date"
                    display={Platform.OS === "ios" ? "spinner" : "default"}
                    themeVariant="light"
                    textColor="#0F172A"
                    onChange={handleDateChange}
                  />

                  {/* iOS Done Button */}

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

              {/* Weekly Off Days */}

              <Text className="mb-3 text-sm font-semibold text-slate-700">
                Weekly Off Days
              </Text>

              <View className="mb-5 flex-row flex-wrap gap-2">
                {DAYS.map((day) => {
                  const selected = weeklyOffDays.includes(day);

                  return (
                    <Pressable
                      key={day}
                      onPress={() => toggleWeeklyOff(day)}
                      className={`rounded-full border px-3 py-2 ${
                        selected
                          ? "border-blue-600 bg-blue-600"
                          : "border-slate-200 bg-white"
                      }`}
                    >
                      <Text
                        className={`text-xs font-semibold ${
                          selected ? "text-white" : "text-slate-600"
                        }`}
                      >
                        {day.slice(0, 3)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {/* Save Button */}

              <Pressable
                disabled={saving}
                onPress={handleSave}
                className={`items-center rounded-xl py-4 ${
                  saving ? "bg-blue-300" : "bg-blue-600"
                }`}
              >
                {saving ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text className="font-extrabold text-white">
                    {editingEmployee ? "Update Employee" : "Save Employee"}
                  </Text>
                )}
              </Pressable>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}
