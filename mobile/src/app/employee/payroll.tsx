import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  Modal,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { storage } from "@/utils/storage";

import {
  EmployeePayrollItem,
  fetchMonthlyPayroll,
  generateMonthlyPayroll,
  markEmployeePayrollPaid,
} from "@/services/employeeService";

const currentMonth = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
};

const monthToDate = (month: string) => {
  const [year, monthNumber] = month.split("-").map(Number);
  return new Date(year, monthNumber - 1, 1);
};

const formatMonth = (month: string) =>
  monthToDate(month).toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
  });

const money = (value: number) =>
  `₹${Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const formatLeaveDate = (date: string) => {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
};

export default function EmployeePayrollScreen() {
  const router = useRouter();

  const [serviceId, setServiceId] = useState("");
  const [selectedMonth, setSelectedMonth] = useState(currentMonth());

  const [payrolls, setPayrolls] = useState<EmployeePayrollItem[]>([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [showGenerateConfirm, setShowGenerateConfirm] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [feedbackError, setFeedbackError] = useState(false);
  const [payingId, setPayingId] = useState("");
  const [showMarkPaidConfirm, setShowMarkPaidConfirm] = useState(false);
  const [selectedPayrollItem, setSelectedPayrollItem] =
    useState<EmployeePayrollItem | null>(null);

  const [showMonthPicker, setShowMonthPicker] = useState(false);
  const [pickerYear, setPickerYear] = useState(
    Number(currentMonth().slice(0, 4)),
  );

  const loadPayroll = useCallback(async (month: string, showLoader = false) => {
    try {
      if (showLoader) setLoading(true);

      const savedServiceId = await storage.getItem("autoflow_service_id");

      if (!savedServiceId) {
        throw new Error("Please select a service first.");
      }

      setServiceId(savedServiceId);

      const response = await fetchMonthlyPayroll(savedServiceId, month);

      setPayrolls(response.payrolls || []);
    } catch (error: any) {
      console.log(
        "Payroll loading error:",
        error.response?.data || error.message,
      );

      Alert.alert(
        "Payroll Error",
        error.response?.data?.message ||
          error.message ||
          "Unable to load payroll.",
      );
    } finally {
      if (showLoader) setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadPayroll(selectedMonth, true);
    }, [loadPayroll, selectedMonth]),
  );

  const handleGeneratePayroll = () => {
    if (!serviceId || payrolls.length === 0 || generating) return;
    setFeedback("");
    setFeedbackError(false);
    setShowGenerateConfirm(true);
  };

  const confirmGeneratePayroll = async () => {
    if (!serviceId || generating) return;

    try {
      setGenerating(true);
      setFeedback("");
      setFeedbackError(false);

      const result = await generateMonthlyPayroll(serviceId, selectedMonth);

      if (result?.success === false) {
        throw new Error(result.message || "Unable to generate payroll.");
      }

      await loadPayroll(selectedMonth);
      setShowGenerateConfirm(false);
      setFeedback("Payroll generated successfully.");
    } catch (error: any) {
      console.log(
        "Generate payroll error:",
        error.response?.data || error.message,
      );

      setFeedback(
        error.response?.data?.message ||
          error.message ||
          "Unable to generate payroll. Please try again.",
      );
      setFeedbackError(true);
      setShowGenerateConfirm(false);
    } finally {
      setGenerating(false);
    }
  };

  const handleSendAttendanceReport = async (item: EmployeePayrollItem) => {
    // Remove spaces, hyphens and other non-digit characters.
    let phone = String(item.employee.phone || "").replace(/\D/g, "");

    if (phone.startsWith("0") && phone.length === 11) {
      phone = phone.slice(1);
    }

    // Accept Indian 10-digit numbers or 91 + 10 digits.
    const whatsappNumber =
      phone.length === 10
        ? `91${phone}`
        : phone.length === 12 && phone.startsWith("91")
          ? phone
          : "";

    if (!whatsappNumber) {
      Alert.alert(
        "Invalid WhatsApp number",
        "Enter a valid 10-digit Indian mobile number, with or without +91.",
      );
      return;
    }
    const payroll = item.payroll;
    const absentDetails = payroll.absentDetails || [];
    const leaveLines = absentDetails.length
      ? absentDetails
          .map(
            (leave) =>
              `• ${formatLeaveDate(leave.date)}: ${leave.reason || "No reason provided"}`,
          )
          .join("\n")
      : "No leave recorded.";

    const workingDays = Math.max(
      0,
      Number(payroll.presentDays || 0) + Number(payroll.absentDays || 0),
    );
    const message = [
      `Hi ${item.employee.name},`,
      "",
      `${formatMonth(selectedMonth)} - Attendance & Salary`,
      "",
      `Present: ${payroll.presentDays} Days`,
      `Leave: ${payroll.absentDays} ${Number(payroll.absentDays) === 1 ? "Day" : "Days"}`,
      `Weekly Off: ${payroll.weeklyOffDays} Days`,
      "",
      "Leave Details:",
      leaveLines,
      "",
      `Monthly Salary: ${money(payroll.monthlySalarySnapshot)}`,
      `Deduction: ${money(payroll.totalDeduction)}`,
      `Final Salary: ${money(payroll.finalSalary)}`,
      "",
      "Thank you!",
    ].join("\n");

    const url = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;

    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert(
        "WhatsApp unavailable",
        "Unable to open WhatsApp on this device.",
      );
    }
  };

  const handleMarkPaid = (item: EmployeePayrollItem) => {
    const payrollId = item.payroll._id;

    if (!payrollId || !item.isGenerated) {
      Alert.alert(
        "Generate Payroll First",
        "Please generate payroll before marking salary as paid.",
      );
      return;
    }

    if (item.payroll.status === "Paid") return;

    setSelectedPayrollItem(item);
    setShowMarkPaidConfirm(true);
  };

  const confirmMarkPaid = async () => {
    const item = selectedPayrollItem;
    const payrollId = item?.payroll._id;

    if (!item || !payrollId || payingId) return;

    try {
      setPayingId(payrollId);

      const result = await markEmployeePayrollPaid(payrollId);

      if (result?.success === false) {
        throw new Error(result.message || "Unable to mark salary as paid.");
      }

      setShowMarkPaidConfirm(false);
      setSelectedPayrollItem(null);

      await loadPayroll(selectedMonth);

      setFeedback(`${item.employee.name}'s salary marked as paid.`);
      setFeedbackError(false);
    } catch (error: any) {
      setFeedback(
        error.response?.data?.message ||
          error.message ||
          "Unable to mark salary as paid. Please try again.",
      );
      setFeedbackError(true);
    } finally {
      setPayingId("");
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadPayroll(selectedMonth);
    setRefreshing(false);
  };

  const totalSalary = payrolls.reduce(
    (sum, item) => sum + Number(item.payroll.monthlySalarySnapshot || 0),
    0,
  );

  const totalDeduction = payrolls.reduce(
    (sum, item) => sum + Number(item.payroll.totalDeduction || 0),
    0,
  );

  const totalPayable = payrolls.reduce(
    (sum, item) => sum + Number(item.payroll.finalSalary || 0),
    0,
  );

  const generatedCount = payrolls.filter((item) => item.isGenerated).length;

  const paidCount = payrolls.filter(
    (item) => item.payroll.status === "Paid",
  ).length;

  const totalAbsentDays = payrolls.reduce(
    (sum, item) => sum + Number(item.payroll.absentDays || 0),
    0,
  );

  const selectMonth = (monthIndex: number) => {
    const month = `${pickerYear}-${String(monthIndex + 1).padStart(2, "0")}`;
    setSelectedMonth(month);
    setShowMonthPicker(false);
  };

  const currentMonthValue = currentMonth();
  const selectedMonthValue = selectedMonth;
  const isFutureMonth = (monthIndex: number) =>
    `${pickerYear}-${String(monthIndex + 1).padStart(2, "0")}` >
    currentMonthValue;

  const changePickerYear = (direction: -1 | 1) => {
    setPickerYear((year) => year + direction);
  };

  if (loading) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-slate-50">
        <ActivityIndicator size="large" color="#2563EB" />
        <Text className="mt-3 text-slate-500">Loading payroll...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-slate-50" edges={["top"]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
        }
      >
        <View className="px-5 pb-10 pt-5">
          {/* Header */}
          <View className="flex-row items-center">
            <Pressable
              onPress={() => {
                if (router.canGoBack()) {
                  router.back();
                } else {
                  router.replace("/(tabs)");
                }
              }}
              className="mr-3 h-10 w-10 items-center justify-center rounded-full bg-white"
            >
              <Text className="text-xl text-slate-700">‹</Text>
            </Pressable>

            <View className="flex-1">
              <Text className="text-2xl font-extrabold text-slate-900">
                Employee Payroll
              </Text>
              <Text className="mt-1 text-sm text-slate-500">
                Monthly salary and payment tracking
              </Text>
            </View>
          </View>

          {/* Month selector */}
          <Text className="mb-2 mt-6 text-sm font-bold text-slate-700">
            Select Month
          </Text>

          <Pressable
            onPress={() => {
              setPickerYear(Number(selectedMonth.split("-")[0]));
              setShowMonthPicker(true);
            }}
            className="flex-row items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-4"
          >
            <Text className="font-bold text-slate-900">
              {formatMonth(selectedMonth)}
            </Text>
            <Text className="text-xl">📅</Text>
          </Pressable>

          {showMonthPicker && (
            <View className="mt-3 rounded-2xl border border-slate-200 bg-white p-4">
              <View className="mb-4 flex-row items-center justify-between">
                <Pressable
                  onPress={() => changePickerYear(-1)}
                  className="h-10 w-10 items-center justify-center rounded-full bg-slate-100"
                >
                  <Text className="text-xl font-bold text-slate-700">‹</Text>
                </Pressable>

                <Text className="text-lg font-extrabold text-slate-900">
                  {pickerYear}
                </Text>

                <Pressable
                  onPress={() => changePickerYear(1)}
                  disabled={pickerYear >= Number(currentMonthValue.slice(0, 4))}
                  className="h-10 w-10 items-center justify-center rounded-full bg-slate-100"
                >
                  <Text className="text-xl font-bold text-slate-700">›</Text>
                </Pressable>
              </View>

              <View className="flex-row flex-wrap">
                {[
                  "January",
                  "February",
                  "March",
                  "April",
                  "May",
                  "June",
                  "July",
                  "August",
                  "September",
                  "October",
                  "November",
                  "December",
                ].map((monthName, monthIndex) => {
                  const monthValue = `${pickerYear}-${String(monthIndex + 1).padStart(2, "0")}`;
                  const selected = monthValue === selectedMonthValue;
                  const disabled = isFutureMonth(monthIndex);

                  return (
                    <Pressable
                      key={monthName}
                      disabled={disabled}
                      onPress={() => selectMonth(monthIndex)}
                      className="w-1/3 p-1"
                    >
                      <View
                        className={`items-center rounded-xl border py-3 ${
                          selected
                            ? "border-blue-600 bg-blue-600"
                            : disabled
                              ? "border-slate-100 bg-slate-50"
                              : "border-slate-200 bg-white"
                        }`}
                      >
                        <Text
                          className={`text-xs font-bold ${
                            selected
                              ? "text-white"
                              : disabled
                                ? "text-slate-300"
                                : "text-slate-700"
                          }`}
                        >
                          {monthName.slice(0, 3)}
                        </Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>

              <Pressable
                onPress={() => setShowMonthPicker(false)}
                className="mt-3 rounded-xl bg-slate-100 py-3"
              >
                <Text className="text-center font-bold text-slate-700">
                  Close
                </Text>
              </Pressable>
            </View>
          )}

          {/* Summary */}
          <View className="mt-5 rounded-2xl bg-white p-4">
            <Text className="text-sm text-slate-500">Total Monthly Salary</Text>

            <Text className="mt-1 text-2xl font-extrabold text-slate-900">
              {money(totalSalary)}
            </Text>

            <View className="my-4 h-px bg-slate-100" />

            <View className="flex-row justify-between">
              <View>
                <Text className="text-xs text-slate-500">Deduction</Text>
                <Text className="mt-1 font-bold text-red-600">
                  {money(totalDeduction)}
                </Text>
              </View>

              <View>
                <Text className="text-xs text-slate-500">Final Payable</Text>
                <Text className="mt-1 font-extrabold text-green-700">
                  {money(totalPayable)}
                </Text>
              </View>
            </View>

            <View className="my-4 h-px bg-slate-100" />

            <View className="flex-row justify-between">
              <View>
                <Text className="text-xs text-slate-500">
                  Generated: {generatedCount}/{payrolls.length}
                </Text>
                <Text className="mt-1 text-xs text-red-600">
                  Total Absent Days: {totalAbsentDays}
                </Text>
              </View>

              <Text className="text-xs font-bold text-green-700">
                Paid: {paidCount}
              </Text>
            </View>
          </View>

          {feedback ? (
            <View
              className={`mt-4 rounded-xl border p-3 ${
                feedbackError
                  ? "border-red-200 bg-red-50"
                  : "border-green-200 bg-green-50"
              }`}
            >
              <Text
                className={`text-sm font-semibold ${
                  feedbackError ? "text-red-700" : "text-green-700"
                }`}
              >
                {feedback}
              </Text>
            </View>
          ) : null}

          {/* Generate button */}
          <Pressable
            onPress={handleGeneratePayroll}
            disabled={generating || payrolls.length === 0}
            className={`mt-5 items-center rounded-xl py-4 ${
              generating || payrolls.length === 0
                ? "bg-blue-300"
                : "bg-blue-600"
            }`}
          >
            {generating ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text className="font-extrabold text-white">
                Generate / Refresh Payroll
              </Text>
            )}
          </Pressable>

          <Text className="mt-2 text-xs leading-5 text-slate-500">
            Generate payroll after completing attendance. Pending payrolls will
            be recalculated. Paid payrolls are preserved.
          </Text>

          {/* Employee payroll list */}
          <View className="mb-3 mt-7 flex-row items-center justify-between">
            <Text className="text-lg font-extrabold text-slate-900">
              Employee Salary List
            </Text>
            <Text className="text-xs text-slate-500">
              {payrolls.length} employees
            </Text>
          </View>

          {payrolls.length === 0 ? (
            <View className="items-center rounded-2xl bg-white p-8">
              <Text className="text-4xl">💰</Text>
              <Text className="mt-3 font-bold text-slate-800">
                No employees found
              </Text>
              <Text className="mt-1 text-center text-sm text-slate-500">
                Active employees who joined by this month can appear here.
              </Text>
            </View>
          ) : (
            payrolls.map((item) => {
              const payroll = item.payroll;
              const isPaid = payroll.status === "Paid";
              const isPaying = payingId === payroll._id;

              return (
                <View
                  key={item.employee._id}
                  className="mb-4 rounded-2xl border border-slate-100 bg-white p-4"
                >
                  {/* Employee */}
                  <View className="flex-row items-center">
                    <View className="h-11 w-11 items-center justify-center rounded-full bg-blue-50">
                      <Text className="font-extrabold text-blue-700">
                        {item.employee.name.charAt(0).toUpperCase()}
                      </Text>
                    </View>

                    <View className="ml-3 flex-1">
                      <Text className="font-extrabold text-slate-900">
                        {item.employee.name}
                      </Text>
                      <Text className="mt-1 text-xs text-slate-500">
                        {item.employee.phone || "No phone number"}
                      </Text>
                    </View>

                    <View
                      className={`rounded-full px-3 py-1 ${
                        isPaid
                          ? "bg-green-50"
                          : item.isGenerated
                            ? "bg-amber-50"
                            : "bg-slate-100"
                      }`}
                    >
                      <Text
                        className={`text-xs font-bold ${
                          isPaid
                            ? "text-green-700"
                            : item.isGenerated
                              ? "text-amber-700"
                              : "text-slate-600"
                        }`}
                      >
                        {isPaid
                          ? "Paid"
                          : item.isGenerated
                            ? "Pending"
                            : "Preview"}
                      </Text>
                    </View>
                  </View>

                  {/* Salary details */}
                  <View className="mt-4 rounded-xl bg-slate-50 p-3">
                    <View className="flex-row justify-between">
                      <Text className="text-sm text-slate-500">
                        Monthly Salary
                      </Text>
                      <Text className="font-semibold text-slate-800">
                        {money(payroll.monthlySalarySnapshot)}
                      </Text>
                    </View>

                    <View className="mt-3 flex-row justify-between">
                      <Text className="text-sm text-slate-500">
                        Daily Salary
                      </Text>
                      <Text className="font-semibold text-slate-800">
                        {money(payroll.dailySalary)}
                      </Text>
                    </View>

                    <View className="mt-3 flex-row justify-between">
                      <Text className="text-sm text-green-700">
                        Present Days
                      </Text>
                      <Text className="font-bold text-green-700">
                        {payroll.presentDays}
                      </Text>
                    </View>

                    <View className="mt-3 flex-row justify-between">
                      <Text className="text-sm text-red-600">Absent Days</Text>
                      <Text className="font-bold text-red-600">
                        {payroll.absentDays}
                      </Text>
                    </View>

                    {/* Leave History */}
                    {payroll.absentDetails?.length ? (
                      <View className="mt-4 rounded-xl bg-red-50 p-3">
                        <Text className="mb-3 font-bold text-red-700">
                          Leave History
                        </Text>

                        {payroll.absentDetails.map((leave, index) => (
                          <View
                            key={`${leave.date}-${index}`}
                            className={`pb-3 ${
                              index !== payroll.absentDetails!.length - 1
                                ? "mb-3 border-b border-red-100"
                                : ""
                            }`}
                          >
                            <Text className="font-semibold text-slate-800">
                              {formatLeaveDate(leave.date)}
                            </Text>

                            <Text className="mt-1 text-sm text-red-700">
                              Reason: {leave.reason || "No reason provided"}
                            </Text>
                          </View>
                        ))}
                      </View>
                    ) : (
                      <View className="mt-3 rounded-xl bg-green-50 p-3">
                        <Text className="text-sm font-medium text-green-700">
                          No leave recorded for this month
                        </Text>
                      </View>
                    )}

                    <View className="mt-3 flex-row justify-between">
                      <Text className="text-sm text-slate-500">Weekly Off</Text>
                      <Text className="font-semibold text-slate-700">
                        {payroll.weeklyOffDays}
                      </Text>
                    </View>

                    <View className="my-3 h-px bg-slate-200" />

                    <View className="flex-row justify-between">
                      <Text className="text-sm text-red-600">
                        Total Deduction
                      </Text>
                      <Text className="font-bold text-red-600">
                        − {money(payroll.totalDeduction)}
                      </Text>
                    </View>

                    <View className="mt-3 flex-row items-center justify-between">
                      <Text className="font-bold text-slate-900">
                        Final Salary
                      </Text>
                      <Text className="text-xl font-extrabold text-green-700">
                        {money(payroll.finalSalary)}
                      </Text>
                    </View>
                  </View>

                  {/* Send monthly attendance report */}
                  <Pressable
                    onPress={() => handleSendAttendanceReport(item)}
                    className="mt-3 items-center rounded-xl border border-green-200 bg-green-50 py-3"
                  >
                    <Text className="font-bold text-green-700">
                      Send Attendance Report on WhatsApp
                    </Text>
                  </Pressable>

                  {/* Payment status */}
                  {isPaid ? (
                    <View className="mt-4 rounded-xl bg-green-50 p-3">
                      <Text className="text-center text-sm font-bold text-green-700">
                        ✓ Salary Paid
                      </Text>

                      {payroll.paidAt ? (
                        <Text className="mt-1 text-center text-xs text-green-600">
                          {new Date(payroll.paidAt).toLocaleDateString("en-IN")}
                        </Text>
                      ) : null}
                    </View>
                  ) : item.isGenerated ? (
                    <Pressable
                      onPress={() => handleMarkPaid(item)}
                      disabled={isPaying}
                      className="mt-4 items-center rounded-xl bg-green-600 py-3"
                    >
                      {isPaying ? (
                        <ActivityIndicator color="#FFFFFF" />
                      ) : (
                        <Text className="font-extrabold text-white">
                          Mark Salary as Paid
                        </Text>
                      )}
                    </Pressable>
                  ) : (
                    <Text className="mt-3 text-center text-xs text-slate-500">
                      Generate payroll to enable payment.
                    </Text>
                  )}
                </View>
              );
            })
          )}
        </View>
      </ScrollView>

      {/* Web and native compatible Generate confirmation */}
      <Modal
        visible={showGenerateConfirm}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!generating) setShowGenerateConfirm(false);
        }}
      >
        <View className="flex-1 items-center justify-center bg-black/50 px-6">
          <View className="w-full max-w-sm rounded-2xl bg-white p-5">
            <Text className="text-lg font-extrabold text-slate-900">
              Generate Payroll?
            </Text>

            <Text className="mt-2 text-sm leading-6 text-slate-600">
              Generate payroll for {formatMonth(selectedMonth)}? Pending
              payrolls will be recalculated using the latest attendance.
              Already paid payrolls will remain unchanged.
            </Text>

            <View className="mt-5 flex-row gap-3">
              <Pressable
                disabled={generating}
                onPress={() => setShowGenerateConfirm(false)}
                className="flex-1 items-center rounded-xl border border-slate-200 py-3"
              >
                <Text className="font-bold text-slate-700">Cancel</Text>
              </Pressable>

              <Pressable
                disabled={generating}
                onPress={confirmGeneratePayroll}
                className={`flex-1 items-center rounded-xl py-3 ${
                  generating ? "bg-blue-300" : "bg-blue-600"
                }`}
              >
                {generating ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text className="font-bold text-white">Generate</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Web and native compatible Salary Paid confirmation */}
      <Modal
        visible={showMarkPaidConfirm}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!payingId) {
            setShowMarkPaidConfirm(false);
            setSelectedPayrollItem(null);
          }
        }}
      >
        <View className="flex-1 items-center justify-center bg-black/50 px-6">
          <View className="w-full max-w-sm rounded-2xl bg-white p-5">
            <Text className="text-lg font-extrabold text-slate-900">
              Confirm Salary Payment
            </Text>

            <Text className="mt-2 text-sm leading-6 text-slate-600">
              {selectedPayrollItem
                ? `Mark ${money(selectedPayrollItem.payroll.finalSalary)} as paid for ${selectedPayrollItem.employee.name} (${formatMonth(selectedMonth)})?`
                : "Confirm this salary payment?"}
            </Text>

            <View className="mt-5 flex-row gap-3">
              <Pressable
                disabled={Boolean(payingId)}
                onPress={() => {
                  setShowMarkPaidConfirm(false);
                  setSelectedPayrollItem(null);
                }}
                className="flex-1 items-center rounded-xl border border-slate-200 py-3"
              >
                <Text className="font-bold text-slate-700">Cancel</Text>
              </Pressable>

              <Pressable
                disabled={Boolean(payingId)}
                onPress={confirmMarkPaid}
                className={`flex-1 items-center rounded-xl py-3 ${
                  payingId ? "bg-green-300" : "bg-green-600"
                }`}
              >
                {payingId ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text className="font-bold text-white">Confirm Paid</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
