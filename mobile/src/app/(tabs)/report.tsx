import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { useFocusEffect } from "expo-router";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Save,
  TrendingUp,
  Wallet,
  Users,
  BriefcaseBusiness,
  Receipt,
} from "lucide-react-native";

import { storage } from "@/utils/storage";
import {
  fetchMonthlyBusinessReport,
  saveMonthlyOtherExpenses,
  type MonthlyBusinessReport,
} from "@/services/businessReportService";

const money = (value: number) =>
  `₹${(Number(value) || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const currentMonth = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
};

const monthTitle = (month: string) => {
  const [year, monthNumber] = month.split("-").map(Number);
  return new Date(year, monthNumber - 1, 1).toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
  });
};

export default function BusinessReportScreen() {
  const [month, setMonth] = useState(currentMonth());
  const [serviceId, setServiceId] = useState("");
  const [report, setReport] = useState<MonthlyBusinessReport | null>(null);
  const [expenseAmount, setExpenseAmount] = useState("0");
  const [expenseNote, setExpenseNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const selectedServiceId =
        serviceId || (await storage.getItem("autoflow_service_id")) || "";

      if (!selectedServiceId) {
        setError("Service select pannunga. Settings check pannunga.");
        return;
      }

      if (!serviceId) setServiceId(selectedServiceId);

      const data = await fetchMonthlyBusinessReport(selectedServiceId, month);

      // Prevent displaying a response for a different month.
      if (data.month !== month) {
        throw new Error("Selected month report match aagala. Retry pannunga.");
      }

      setReport(data);
      setExpenseAmount(String(data.otherExpenses?.amount ?? 0));
      setExpenseNote(data.otherExpenses?.note ?? "");
    } catch (err: any) {
      setReport(null);
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Report load panna mudiyala. Retry pannunga.",
      );
    } finally {
      setLoading(false);
    }
  }, [month, serviceId]);

  useFocusEffect(
    useCallback(() => {
      loadReport();
    }, [loadReport]),
  );

  const changeMonth = (offset: number) => {
    const [year, monthNumber] = month.split("-").map(Number);
    const date = new Date(year, monthNumber - 1 + offset, 1);

    const nextMonth = `${date.getFullYear()}-${String(
      date.getMonth() + 1,
    ).padStart(2, "0")}`;

    if (nextMonth > currentMonth()) return;

    setMonth(nextMonth);
  };

  const saveExpenses = async () => {
    const amount = Number(expenseAmount);

    if (!Number.isFinite(amount) || amount < 0) {
      Alert.alert("Invalid amount", "Correct expense amount enter pannunga.");
      return;
    }

    if (!serviceId) {
      Alert.alert("Service missing", "Please select your service.");
      return;
    }

    setSaving(true);

    try {
      await saveMonthlyOtherExpenses({
        serviceId,
        month,
        amount,
        note: expenseNote.trim(),
      });

      await loadReport();
      Alert.alert("Saved", "Other expenses successfully updated.");
    } catch (err: any) {
      Alert.alert(
        "Save failed",
        err?.response?.data?.message || "Expenses save panna mudiyala.",
      );
    } finally {
      setSaving(false);
    }
  };

  const profit = report?.netProfit ?? 0;

  return (
    <ScrollView
      className="flex-1 bg-slate-50"
      contentContainerStyle={{ padding: 16, paddingBottom: 125 }}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <View className="mb-5 flex-row items-center justify-between">
        <View>
          <Text className="text-2xl font-extrabold text-slate-900">
            Business Report
          </Text>
          <Text className="mt-1 text-sm text-slate-500">
            Your monthly business performance
          </Text>
        </View>

        <View className="rounded-2xl bg-blue-100 p-3">
          <TrendingUp color="#2563EB" size={24} />
        </View>
      </View>

      {/* Month selector */}
      <View className="mb-4 flex-row items-center justify-between rounded-2xl border border-slate-200 bg-white p-3">
        <Pressable
          onPress={() => changeMonth(-1)}
          className="rounded-xl bg-slate-100 p-3"
        >
          <ChevronLeft color="#334155" size={20} />
        </Pressable>

        <View className="items-center">
          <CalendarDays color="#64748B" size={19} />
          <Text className="mt-1 font-bold text-slate-900">
            {monthTitle(month)}
          </Text>
          <Text className="text-xs text-slate-400">Selected month</Text>
        </View>

        <Pressable
          onPress={() => changeMonth(1)}
          disabled={month >= currentMonth()}
          className={`rounded-xl p-3 ${
            month >= currentMonth() ? "bg-slate-50" : "bg-slate-100"
          }`}
        >
          <ChevronRight
            color={month >= currentMonth() ? "#CBD5E1" : "#334155"}
            size={20}
          />
        </Pressable>
      </View>

      {loading ? (
        <View className="items-center rounded-2xl bg-white py-16">
          <ActivityIndicator size="large" color="#2563EB" />
          <Text className="mt-3 text-sm text-slate-500">
            Loading {monthTitle(month)} report...
          </Text>
        </View>
      ) : error ? (
        <View className="rounded-2xl bg-white p-5">
          <Text className="text-center font-semibold text-red-600">
            {error}
          </Text>

          <Pressable
            onPress={loadReport}
            className="mt-4 items-center rounded-xl bg-blue-600 py-3"
          >
            <Text className="font-bold text-white">Retry</Text>
          </Pressable>
        </View>
      ) : report ? (
        <>
          {/* Owner profit card */}
          <View className="mb-4 overflow-hidden rounded-3xl bg-slate-900 p-5">
            <View className="flex-row items-center justify-between">
              <View>
                <Text className="text-sm font-semibold text-slate-300">
                  Owner Net Profit
                </Text>
                <Text className="mt-1 text-xs text-slate-400">
                  {monthTitle(month)}
                </Text>
              </View>

              <View className="rounded-xl bg-white/10 p-3">
                <Wallet color="#FFFFFF" size={23} />
              </View>
            </View>

            <Text
              className="mt-4 text-3xl font-extrabold"
              style={{ color: profit >= 0 ? "#4ADE80" : "#F87171" }}
            >
              {money(profit)}
            </Text>

            <View className="mt-4 border-t border-white/15 pt-3">
              <Text className="text-xs text-slate-400">
                Collected − Salary Paid − Other Expenses
              </Text>
            </View>
          </View>

          {/* Customer collection */}
          <View className="mb-3 rounded-2xl border border-slate-100 bg-white p-4">
            <View className="mb-4 flex-row items-center">
              <View className="rounded-xl bg-emerald-50 p-2">
                <Users color="#059669" size={20} />
              </View>
              <View className="ml-3">
                <Text className="font-extrabold text-slate-900">
                  Customer Payments
                </Text>
                <Text className="text-xs text-slate-400">
                  Monthly collection status
                </Text>
              </View>
            </View>

            <Metric
              label="Collected Amount"
              value={money(report.customer.collected)}
              color="#059669"
            />
            <Metric
              label="Pending Amount"
              value={money(report.customer.pending)}
              color="#D97706"
            />
          </View>

          {/* Employee salary */}
          <View className="mb-3 rounded-2xl border border-slate-100 bg-white p-4">
            <View className="mb-4 flex-row items-center">
              <View className="rounded-xl bg-blue-50 p-2">
                <BriefcaseBusiness color="#2563EB" size={20} />
              </View>
              <View className="ml-3">
                <Text className="font-extrabold text-slate-900">
                  Employee Salary
                </Text>
                <Text className="text-xs text-slate-400">
                  Selected month's payroll only
                </Text>
              </View>
            </View>

            <Metric
              label="Salary Paid"
              value={money(report.salary.paid)}
              color="#2563EB"
            />
            <Metric
              label="Salary Pending"
              value={money(report.salary.pending)}
              color="#D97706"
            />
          </View>

          {/* Other expenses */}
          <View className="mb-3 rounded-2xl border border-slate-100 bg-white p-4">
            <View className="mb-2 flex-row items-center">
              <View className="rounded-xl bg-orange-50 p-2">
                <Receipt color="#EA580C" size={20} />
              </View>
              <View className="ml-3">
                <Text className="font-extrabold text-slate-900">
                  Other Expenses
                </Text>
                <Text className="text-xs text-slate-400">
                  Enter this month's expenses
                </Text>
              </View>
            </View>

            <Text className="mb-2 mt-3 text-xs font-semibold text-slate-600">
              Expense Amount (₹)
            </Text>

            <TextInput
              value={expenseAmount}
              onChangeText={setExpenseAmount}
              keyboardType="decimal-pad"
              placeholder="Enter amount"
              className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-base font-bold text-slate-900"
            />

            <Text className="mb-2 mt-3 text-xs font-semibold text-slate-600">
              Description (Optional)
            </Text>

            <TextInput
              value={expenseNote}
              onChangeText={setExpenseNote}
              maxLength={250}
              placeholder="Petrol, materials, maintenance..."
              className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900"
            />

            <Pressable
              onPress={saveExpenses}
              disabled={saving}
              className="mt-4 flex-row items-center justify-center rounded-xl bg-blue-600 py-3"
            >
              {saving ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <>
                  <Save color="#FFFFFF" size={17} />
                  <Text className="ml-2 font-bold text-white">
                    Save Expenses
                  </Text>
                </>
              )}
            </Pressable>
          </View>

          {/* Calculation summary */}
          <View className="rounded-2xl border border-slate-100 bg-white p-4">
            <Text className="mb-3 font-extrabold text-slate-900">
              Monthly Summary
            </Text>

            <Metric
              label="Customer Collection"
              value={money(report.customer.collected)}
              color="#059669"
            />
            <Metric
              label="Employee Salary Paid"
              value={`− ${money(report.salary.paid)}`}
              color="#2563EB"
            />
            <Metric
              label="Other Expenses"
              value={`− ${money(report.otherExpenses.amount)}`}
              color="#EA580C"
            />

            <View className="my-2 border-t border-dashed border-slate-200" />

            <Metric
              label="Owner Net Profit"
              value={money(profit)}
              color={profit >= 0 ? "#15803D" : "#DC2626"}
              bold
            />
          </View>

          <Pressable
            onPress={loadReport}
            className="mt-4 flex-row items-center justify-center rounded-xl border border-slate-200 bg-white py-3"
          >
            <RefreshCw size={16} color="#475569" />
            <Text className="ml-2 font-bold text-slate-700">
              Refresh Report
            </Text>
          </Pressable>
        </>
      ) : null}
    </ScrollView>
  );
}

function Metric({
  label,
  value,
  color,
  bold = false,
}: {
  label: string;
  value: string;
  color: string;
  bold?: boolean;
}) {
  return (
    <View className="mb-3 flex-row items-center justify-between">
      <Text className="flex-1 text-sm text-slate-500">{label}</Text>
      <Text
        style={{ color }}
        className={`ml-3 text-right ${
          bold ? "text-base font-extrabold" : "text-sm font-bold"
        }`}
      >
        {value}
      </Text>
    </View>
  );
}
