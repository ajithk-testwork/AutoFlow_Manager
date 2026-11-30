import mongoose from "mongoose";

import Employee from "../models/Employee.js";
import EmployeeAttendance from "../models/EmployeeAttendance.js";
import EmployeePayroll from "../models/EmployeePayroll.js";
import Service from "../models/Service.js";

const verifyService = (serviceId, tenantId) =>
  Service.findOne({
    _id: serviceId,
    tenantId,
    isActive: true,
  });

const parseMonth = (month) => {
  const match =
    typeof month === "string" ? month.match(/^(\d{4})-(\d{2})$/) : null;

  if (!match) return null;

  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;

  if (
    !Number.isInteger(year) ||
    year < 2000 ||
    monthIndex < 0 ||
    monthIndex > 11
  ) {
    return null;
  }

  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

  return {
    year,
    monthIndex,
    daysInMonth,
    startDate: `${month}-01`,
    endDate: `${month}-${String(daysInMonth).padStart(2, "0")}`,
  };
};

const getWeekday = (date) =>
  new Date(`${date}T00:00:00.000Z`).toLocaleDateString("en-US", {
    weekday: "long",
    timeZone: "UTC",
  });

// Calculate individual employee payroll
const calculatePayroll = async ({
  employee,
  tenantId,
  serviceId,
  month,
  monthInfo,
}) => {
  const { daysInMonth, startDate, endDate } = monthInfo;

  const attendance = await EmployeeAttendance.find({
    tenantId,
    serviceId,
    employeeId: employee._id,
    date: {
      $gte: startDate,
      $lte: endDate,
    },
  }).lean();

  const attendanceMap = new Map(
    attendance.map((record) => [record.date, record]),
  );

  const dailySalary = Number(employee.monthlySalary) / daysInMonth;

  let presentDays = 0;
  let absentDays = 0;
  let weeklyOffDays = 0;
  let eligibleDays = 0;

  const absentDetails = [];

  const firstDate =
    employee.joiningDate > startDate ? employee.joiningDate : startDate;

  for (let day = Number(firstDate.slice(8, 10)); day <= daysInMonth; day++) {
    const date = `${month}-${String(day).padStart(2, "0")}`;

    const weekday = getWeekday(date);

    // Weekly off days are excluded from attendance and deduction.
    if (employee.weeklyOffDays.includes(weekday)) {
      weeklyOffDays++;
      continue;
    }

    eligibleDays++;

    const record = attendanceMap.get(date);

    // No attendance record means Present by default.
    if (record?.status === "Absent") {
      absentDays++;

      absentDetails.push({
        date,
        reason: record.note || "No reason provided",
      });
    } else {
      presentDays++;
    }
  } // IMPORTANT: Close the for loop here.

  // Calculate deduction after completing the attendance loop.
  const totalDeduction = Number((dailySalary * absentDays).toFixed(2));

  const finalSalary = Number(
    Math.max(0, employee.monthlySalary - totalDeduction).toFixed(2),
  );

  return {
    tenantId,
    serviceId,
    employeeId: employee._id,
    month,
    monthlySalarySnapshot: employee.monthlySalary,
    daysInMonth,
    dailySalary: Number(dailySalary.toFixed(2)),
    presentDays,
    absentDays,
    weeklyOffDays,
    totalDeduction,
    finalSalary,
    absentDetails,
    eligibleDays,
  };
};

// GET /api/employee-payroll/monthly
export const getMonthlyPayroll = async (req, res) => {
  try {
    const tenantId = req.user.tenantId;
    const { serviceId, month } = req.query;

    const monthInfo = parseMonth(month);

    if (!serviceId || !monthInfo) {
      return res.status(400).json({
        success: false,
        message: "Service ID and month (YYYY-MM) are required",
      });
    }

    const service = await verifyService(serviceId, tenantId);

    if (!service) {
      return res.status(404).json({
        success: false,
        message: "Service not found",
      });
    }

    const employees = await Employee.find({
      tenantId,
      serviceId,
      isActive: true,
      joiningDate: { $lte: monthInfo.endDate },
    })
      .sort({ name: 1 })
      .lean();

    const payrolls = await Promise.all(
      employees.map(async (employee) => {
        const calculated = await calculatePayroll({
          employee,
          tenantId,
          serviceId,
          month,
          monthInfo,
        });

        const saved = await EmployeePayroll.findOne({
          tenantId,
          serviceId,
          employeeId: employee._id,
          month,
        }).lean();

        // Return saved payroll snapshot when available.
        return {
          employee: {
            _id: employee._id,
            name: employee.name,
            phone: employee.phone,
          },
          payroll: saved || calculated,
          isGenerated: Boolean(saved),
        };
      }),
    );

    return res.json({
      success: true,
      month,
      count: payrolls.length,
      payrolls,
    });
  } catch (error) {
    console.error("Monthly Payroll Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to calculate monthly payroll",
    });
  }
};

// POST /api/employee-payroll/generate
export const generateMonthlyPayroll = async (req, res) => {
  try {
    const tenantId = req.user.tenantId;
    const { serviceId, month, employeeId } = req.body;

    const monthInfo = parseMonth(month);

    if (!serviceId || !monthInfo) {
      return res.status(400).json({
        success: false,
        message: "Service ID and month (YYYY-MM) are required",
      });
    }

    const service = await verifyService(serviceId, tenantId);

    if (!service) {
      return res.status(404).json({
        success: false,
        message: "Service not found",
      });
    }

    const employeeFilter = {
      tenantId,
      serviceId,
      isActive: true,
      joiningDate: { $lte: monthInfo.endDate },
    };

    if (employeeId) {
      if (!mongoose.isValidObjectId(employeeId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid employee ID",
        });
      }

      employeeFilter._id = employeeId;
    }

    const employees = await Employee.find(employeeFilter).lean();

    if (employeeId && employees.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Active employee not found",
      });
    }

    const results = [];

    for (const employee of employees) {
      const existing = await EmployeePayroll.findOne({
        tenantId,
        serviceId,
        employeeId: employee._id,
        month,
      });

      // Never overwrite an already-paid payroll.
      if (existing?.status === "Paid") {
        results.push({
          employeeId: employee._id,
          status: "Paid",
          message: "Already paid. Snapshot preserved.",
          payroll: existing,
        });

        continue;
      }

      const calculated = await calculatePayroll({
        employee,
        tenantId,
        serviceId,
        month,
        monthInfo,
      });

      const payroll = await EmployeePayroll.findOneAndUpdate(
        {
          tenantId,
          serviceId,
          employeeId: employee._id,
          month,
        },
        {
          $set: {
            monthlySalarySnapshot: calculated.monthlySalarySnapshot,
            daysInMonth: calculated.daysInMonth,
            dailySalary: calculated.dailySalary,
            presentDays: calculated.presentDays,
            absentDays: calculated.absentDays,
            weeklyOffDays: calculated.weeklyOffDays,
            totalDeduction: calculated.totalDeduction,
            finalSalary: calculated.finalSalary,
            absentDetails: calculated.absentDetails,
          },
          $setOnInsert: {
            tenantId,
            serviceId,
            employeeId: employee._id,
            month,
            status: "Pending",
            paidAt: null,
          },
        },
        {
          new: true,
          upsert: true,
          runValidators: true,
        },
      );

      results.push({
        employeeId: employee._id,
        status: payroll.status,
        payroll,
      });
    }

    return res.json({
      success: true,
      message: "Payroll generated successfully",
      count: results.length,
      payrolls: results,
    });
  } catch (error) {
    console.error("Generate Payroll Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to generate payroll",
    });
  }
};

// PATCH /api/employee-payroll/:id/mark-paid
export const markPayrollPaid = async (req, res) => {
  try {
    const payroll = await EmployeePayroll.findOne({
      _id: req.params.id,
      tenantId: req.user.tenantId,
    });

    if (!payroll) {
      return res.status(404).json({
        success: false,
        message: "Payroll not found",
      });
    }

    if (payroll.status === "Paid") {
      return res.status(400).json({
        success: false,
        message: "Payroll is already marked as paid",
      });
    }

    payroll.status = "Paid";
    payroll.paidAt = new Date();

    await payroll.save();

    return res.json({
      success: true,
      message: "Salary marked as paid",
      payroll,
    });
  } catch (error) {
    console.error("Mark Payroll Paid Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update payroll payment status",
    });
  }
};
