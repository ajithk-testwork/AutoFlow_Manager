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
import { CalendarDays, RefreshCw, Save, TrendingUp } from "lucide-react-native";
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
        setError("Service select pannunga. Settings / service selection check pannunga.");
        return;
      }
      if (!serviceId) setServiceId(selectedServiceId);

      const data = await fetchMonthlyBusinessReport(selectedServiceId, month);
      setReport(data);
      setExpenseAmount(String(data.otherExpenses.amount ?? 0));
      setExpenseNote(data.otherExpenses.note ?? "");
    } catch (err: any) {
      setError(
        err?.response?.data?.message ||
          "Report load aagala. Internet connection check pannunga.",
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
    setMonth(
      `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`,
    );
  };

  const saveExpenses = async () => {
    const amount = Number(expenseAmount);
    if (!Number.isFinite(amount) || amount < 0) {
      Alert.alert("Invalid amount", "Zero or positive amount enter pannunga.");
      return;
    }
    if (!serviceId) return;

    setSaving(true);
    try {
      await saveMonthlyOtherExpenses({
        serviceId,
        month,
        amount,
        note: expenseNote.trim(),
      });
      await loadReport();
      Alert.alert("Saved", "Other expenses update aagiduchu.");
    } catch (err: any) {
      Alert.alert(
        "Save failed",
        err?.response?.data?.message || "Expenses save panna mudiyala.",
      );
    } finally {
      setSaving(false);
    }
  };

  const profitColor = (report?.netProfit ?? 0) >= 0 ? "#15803D" : "#DC2626";

  return (
    <ScrollView
      className="flex-1 bg-slate-50"
      contentContainerStyle={{ padding: 18, paddingBottom: 120 }}
      keyboardShouldPersistTaps="handled"
    >
      <View className="mb-5 flex-row items-center justify-between">
        <View>
          <Text className="text-2xl font-extrabold text-slate-900">
            Business Report
          </Text>
          <Text className="mt-1 text-sm text-slate-500">
            Monthly collection, salary & profit
          </Text>
        </View>
        <TrendingUp color="#2563EB" size={27} />
      </View>

      <View className="mb-4 flex-row items-center justify-between rounded-2xl border border-slate-200 bg-white p-3">
        <Pressable onPress={() => changeMonth(-1)} className="rounded-xl bg-slate-100 px-4 py-3">
          <Text className="font-bold text-slate-700">‹</Text>
        </Pressable>
        <View className="items-center">
          <CalendarDays color="#64748B" size={17} />
          <Text className="mt-1 font-bold text-slate-900">{monthTitle(month)}</Text>
        </View>
        <Pressable
          onPress={() => changeMonth(1)}
          disabled={month >= currentMonth()}
          className="rounded-xl bg-slate-100 px-4 py-3"
        >
          <Text className="font-bold text-slate-700">›</Text>
        </Pressable>
      </View>

      {loading ? (
        <View className="py-16">
          <ActivityIndicator size="large" color="#2563EB" />
          <Text className="mt-3 text-center text-slate-500">Report loading...</Text>
        </View>
      ) : error ? (
        <View className="rounded-2xl bg-white p-5">
          <Text className="text-center text-sm text-red-600">{error}</Text>
          <Pressable onPress={loadReport} className="mt-4 rounded-xl bg-blue-600 p-3">
            <Text className="text-center font-bold text-white">Retry</Text>
          </Pressable>
        </View>
      ) : report ? (
        <>
          <View className="rounded-2xl bg-white p-4">
            <Text className="mb-3 text-base font-extrabold text-slate-900">
              Customer Payments
            </Text>
            <Metric label="Collected Amount" value={money(report.customer.collected)} color="#15803D" />
            <Metric label="Pending Amount" value={money(report.customer.pending)} color="#D97706" />
          </View>

          <View className="mt-3 rounded-2xl bg-white p-4">
            <Text className="mb-3 text-base font-extrabold text-slate-900">
              Employee Salary
            </Text>
            <Metric label="Salary Paid" value={money(report.salary.paid)} color="#2563EB" />
            <Metric label="Salary Pending" value={money(report.salary.pending)} color="#D97706" />
          </View>

          <View className="mt-3 rounded-2xl bg-white p-4">
            <Text className="text-base font-extrabold text-slate-900">
              Other Expenses
            </Text>
            <Text className="mt-1 text-xs text-slate-500">
              This month expenses mattum enter pannunga
            </Text>
            <TextInput
              value={expenseAmount}
              onChangeText={setExpenseAmount}
              keyboardType="decimal-pad"
              placeholder="Enter amount"
              className="mt-3 rounded-xl border border-slate-200 px-4 py-3 text-base font-bold text-slate-900"
            />
            <TextInput
              value={expenseNote}
              onChangeText={setExpenseNote}
              maxLength={250}
              placeholder="Note (optional) - Petrol, materials..."
              className="mt-2 rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-900"
            />
            <Pressable
              onPress={saveExpenses}
              disabled={saving}
              className="mt-3 flex-row items-center justify-center rounded-xl bg-blue-600 py-3"
            >
              {saving ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <>
                  <Save color="#FFFFFF" size={17} />
                  <Text className="ml-2 font-bold text-white">Save Expenses</Text>
                </>
              )}
            </Pressable>
          </View>

          <View className="mt-3 rounded-2xl bg-slate-900 p-5">
            <Text className="text-sm font-semibold text-slate-300">
              Owner Net Profit
            </Text>
            <Text style={{ color: report.netProfit >= 0 ? "#4ADE80" : "#F87171" }} className="mt-2 text-3xl font-extrabold">
              {money(report.netProfit)}
            </Text>
            <Text className="mt-2 text-xs text-slate-400">
              Collection − Salary Paid − Other Expenses
            </Text>
          </View>

          <Pressable
            onPress={loadReport}
            className="mt-4 flex-row items-center justify-center rounded-xl border border-slate-200 bg-white py-3"
          >
            <RefreshCw size={16} color="#475569" />
            <Text className="ml-2 font-bold text-slate-700">Refresh Report</Text>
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
}: {
  label: string;
  value: string;
  color: string;
}) {
  return (
    <View className="mb-2 flex-row items-center justify-between">
      <Text className="text-sm text-slate-500">{label}</Text>
      <Text style={{ color }} className="text-base font-extrabold">
        {value}
      </Text>
    </View>
  );
}
