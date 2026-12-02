import Payment from "../models/Payment.js";
import EmployeePayroll from "../models/EmployeePayroll.js";
import OtherExpense from "../models/OtherExpense.js";
import Service from "../models/Service.js";

const isValidMonth = (month) =>
  typeof month === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(month);

const monthLabel = (month) => {
  const [year, monthNumber] = month.split("-").map(Number);
  return `${new Date(Date.UTC(year, monthNumber - 1, 1)).toLocaleString(
    "en-US",
    { month: "long", timeZone: "UTC" }
  )} ${year}`;
};

// GET /api/business-report/monthly?serviceId=...&month=YYYY-MM
export const getMonthlyBusinessReport = async (req, res) => {
  try {
    const tenantId = req.user.tenantId;
    const { serviceId, month } = req.query;

    if (!serviceId || !isValidMonth(month)) {
      return res.status(400).json({
        success: false,
        message: "Service ID and month (YYYY-MM) are required",
      });
    }

    const service = await Service.findOne({
      _id: serviceId,
      tenantId,
      isActive: true,
    }).select("_id serviceName");

    if (!service) {
      return res.status(404).json({
        success: false,
        message: "Service not found",
      });
    }

    const paymentMonth = monthLabel(month);

    const [payments, payrolls, otherExpense] = await Promise.all([
      Payment.find({
        tenantId,
        serviceId,
        month: paymentMonth,
        status: { $in: ["Paid", "Pending"] },
      })
        .select("amount status")
        .lean(),

      EmployeePayroll.find({
        tenantId,
        serviceId,
        month,
      })
        .select("finalSalary status")
        .lean(),

      OtherExpense.findOne({ tenantId, serviceId, month }).lean(),
    ]);

    const customerCollected = payments.reduce(
      (sum, item) =>
        item.status === "Paid" ? sum + (Number(item.amount) || 0) : sum,
      0
    );

    const customerPending = payments.reduce(
      (sum, item) =>
        item.status === "Pending" ? sum + (Number(item.amount) || 0) : sum,
      0
    );

    const salaryPaid = payrolls.reduce(
      (sum, item) =>
        item.status === "Paid" ? sum + (Number(item.finalSalary) || 0) : sum,
      0
    );

    const salaryPending = payrolls.reduce(
      (sum, item) =>
        item.status !== "Paid" ? sum + (Number(item.finalSalary) || 0) : sum,
      0
    );

    const otherExpenses = Number(otherExpense?.amount) || 0;
    const netProfit = customerCollected - salaryPaid - otherExpenses;

    return res.status(200).json({
      success: true,
      service: {
        id: service._id,
        name: service.serviceName,
      },
      month,
      paymentMonth,
      customer: {
        collected: Number(customerCollected.toFixed(2)),
        pending: Number(customerPending.toFixed(2)),
      },
      salary: {
        paid: Number(salaryPaid.toFixed(2)),
        pending: Number(salaryPending.toFixed(2)),
      },
      otherExpenses: {
        amount: Number(otherExpenses.toFixed(2)),
        note: otherExpense?.note || "",
      },
      netProfit: Number(netProfit.toFixed(2)),
    });
  } catch (error) {
    console.error("Monthly Business Report Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch monthly business report",
    });
  }
};

// PUT /api/business-report/expenses
export const saveMonthlyOtherExpenses = async (req, res) => {
  try {
    const tenantId = req.user.tenantId;
    const { serviceId, month, amount, note = "" } = req.body;

    if (!serviceId || !isValidMonth(month)) {
      return res.status(400).json({
        success: false,
        message: "Service ID and month (YYYY-MM) are required",
      });
    }

    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount < 0) {
      return res.status(400).json({
        success: false,
        message: "Expense amount must be zero or greater",
      });
    }

    if (typeof note !== "string" || note.length > 250) {
      return res.status(400).json({
        success: false,
        message: "Expense note must be 250 characters or less",
      });
    }

    const service = await Service.findOne({
      _id: serviceId,
      tenantId,
      isActive: true,
    }).select("_id");

    if (!service) {
      return res.status(404).json({
        success: false,
        message: "Service not found",
      });
    }

    const expense = await OtherExpense.findOneAndUpdate(
      { tenantId, serviceId, month },
      {
        $set: {
          amount: Number(numericAmount.toFixed(2)),
          note: note.trim(),
        },
        $setOnInsert: { tenantId, serviceId, month },
      },
      { new: true, upsert: true, runValidators: true }
    );

    return res.status(200).json({
      success: true,
      message: "Other expenses saved successfully",
      expense,
    });
  } catch (error) {
    console.error("Save Monthly Other Expenses Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to save other expenses",
    });
  }
};
