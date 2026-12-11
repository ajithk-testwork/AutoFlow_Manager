import mongoose from "mongoose";

import Customer from "../models/Customer.js";
import Payment from "../models/Payment.js";
import Employee from "../models/Employee.js";
import EmployeePayroll from "../models/EmployeePayroll.js";
import OtherExpense from "../models/OtherExpense.js";
import Service from "../models/Service.js";

// Validate YYYY-MM format
const isValidMonth = (month) =>
  typeof month === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(month);

// Convert YYYY-MM to existing Payment month format.
const monthLabel = (month) => {
  const [year, monthNumber] = month.split("-").map(Number);

  return `${new Date(Date.UTC(year, monthNumber - 1, 1)).toLocaleString(
    "en-US",
    {
      month: "long",
      timeZone: "UTC",
    },
  )} ${year}`;
};

// Normalize phone number for duplicate employee matching.
const normalizePhone = (phone) =>
  String(phone || "")
    .replace(/\D/g, "")
    .slice(-10);

// Deduplicate payroll records for the same employee.
// Active employee record gets priority.
// If multiple records have the same priority, latest employee record wins.
const getUniqueEmployeePayrolls = (payrolls, employees) => {
  const employeeMap = new Map(
    employees.map((employee) => [String(employee._id), employee]),
  );

  const grouped = new Map();

  for (const payroll of payrolls) {
    const employeeId = String(payroll.employeeId);
    const employee = employeeMap.get(employeeId);

    const phone = normalizePhone(employee?.phone);

    // If phone is unavailable, use employeeId to avoid grouping
    // unrelated employees together.
    const groupKey = phone || employeeId;

    const candidate = {
      payroll,
      employee,
      isActive: employee?.isActive === true,
      createdAt: employee?.createdAt
        ? new Date(employee.createdAt).getTime()
        : 0,
    };

    const existing = grouped.get(groupKey);

    if (!existing) {
      grouped.set(groupKey, candidate);
      continue;
    }

    const candidatePriority = [
      candidate.isActive ? 1 : 0,
      candidate.createdAt,
      candidate.payroll.status === "Paid" ? 1 : 0,
    ];

    const existingPriority = [
      existing.isActive ? 1 : 0,
      existing.createdAt,
      existing.payroll.status === "Paid" ? 1 : 0,
    ];

    const candidateWins =
      candidatePriority[0] > existingPriority[0] ||
      (candidatePriority[0] === existingPriority[0] &&
        candidatePriority[1] > existingPriority[1]) ||
      (candidatePriority[0] === existingPriority[0] &&
        candidatePriority[1] === existingPriority[1] &&
        candidatePriority[2] > existingPriority[2]);

    if (candidateWins) {
      grouped.set(groupKey, candidate);
    }
  }

  return Array.from(grouped.values()).map((item) => item.payroll);
};

// GET /api/business-report/monthly?serviceId=...&month=YYYY-MM

export const getMonthlyBusinessReport = async (req, res) => {
  try {
    const tenantId = req.user.tenantId;
    const { serviceId, month } = req.query;

    // 1. Validate input
    if (!serviceId || !isValidMonth(month)) {
      return res.status(400).json({
        success: false,
        message: "Service ID and month (YYYY-MM) are required",
      });
    }

    if (!mongoose.isValidObjectId(serviceId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid service ID",
      });
    }

    // 2. Verify service belongs to logged-in tenant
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

    // 3. Find all existing customers.
    // Active and inactive customers are included.
    // Permanently deleted customers are excluded.

    // Find only active customers, exactly matching Payments API.
    const existingCustomerIds = await Customer.distinct("_id", {
      tenantId,
      serviceId,
      isActive: true,
    });

    // 4. Fetch monthly records
    const [payments, payrolls, otherExpense] = await Promise.all([
      // Customer payments for selected month
      Payment.find({
        tenantId,
        serviceId,
        month: paymentMonth,
        status: {
          $in: ["Paid", "Pending"],
        },
        customerId: {
          $in: existingCustomerIds,
        },
      })
        .select("amount status customerId")
        .lean(),

      // Employee payroll for selected month only
      EmployeePayroll.find({
        tenantId,
        serviceId,
        month,
        status: {
          $in: ["Paid", "Pending"],
        },
      })
        .select("month finalSalary status employeeId")
        .lean(),

      // Other expenses for selected month only
      OtherExpense.findOne({
        tenantId,
        serviceId,
        month,
      }).lean(),
    ]);

    // 5. Fetch employee details for payroll records.
    const employeeIds = [
      ...new Set(payrolls.map((item) => String(item.employeeId))),
    ];

    const employees = employeeIds.length
      ? await Employee.find({
          _id: { $in: employeeIds },
          tenantId,
          serviceId,
        })
          .select("_id phone isActive createdAt")
          .lean()
      : [];

    // 6. Remove duplicate payroll entries for the same employee.
    const uniquePayrolls = getUniqueEmployeePayrolls(payrolls, employees);

    // 7. Customer collection
    const customerCollected = payments.reduce((total, item) => {
      if (item.status === "Paid") {
        return total + (Number(item.amount) || 0);
      }

      return total;
    }, 0);

    // 8. Customer pending
    const customerPending = payments.reduce((total, item) => {
      if (item.status === "Pending") {
        return total + (Number(item.amount) || 0);
      }

      return total;
    }, 0);

    // 9. Employee salary paid
    const salaryPaid = uniquePayrolls.reduce((total, item) => {
      if (item.status === "Paid") {
        return total + (Number(item.finalSalary) || 0);
      }

      return total;
    }, 0);

    // 10. Employee salary pending
    const salaryPending = uniquePayrolls.reduce((total, item) => {
      if (item.status === "Pending") {
        return total + (Number(item.finalSalary) || 0);
      }

      return total;
    }, 0);

    // 11. Other expenses
    const otherExpenses = Number(otherExpense?.amount) || 0;

    // 12. Owner net profit
    const netProfit = customerCollected - salaryPaid - otherExpenses;

    // 13. Return monthly report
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

    // 1. Validate required fields
    if (!serviceId || !isValidMonth(month)) {
      return res.status(400).json({
        success: false,
        message: "Service ID and month (YYYY-MM) are required",
      });
    }

    if (!mongoose.isValidObjectId(serviceId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid service ID",
      });
    }

    // 2. Validate expense amount
    if (amount === undefined || amount === null || amount === "") {
      return res.status(400).json({
        success: false,
        message: "Expense amount is required",
      });
    }

    const numericAmount = Number(amount);

    if (!Number.isFinite(numericAmount) || numericAmount < 0) {
      return res.status(400).json({
        success: false,
        message: "Expense amount must be zero or greater",
      });
    }

    // 3. Validate note
    if (typeof note !== "string" || note.length > 250) {
      return res.status(400).json({
        success: false,
        message: "Expense note must be 250 characters or less",
      });
    }

    // 4. Verify service belongs to logged-in tenant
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

    // 5. Save or update selected month's expenses
    const expense = await OtherExpense.findOneAndUpdate(
      {
        tenantId,
        serviceId,
        month,
      },
      {
        $set: {
          amount: Number(numericAmount.toFixed(2)),
          note: note.trim(),
        },
        $setOnInsert: {
          tenantId,
          serviceId,
          month,
        },
      },
      {
        new: true,
        upsert: true,
        runValidators: true,
      },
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
