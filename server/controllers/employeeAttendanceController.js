import mongoose from "mongoose";

import Employee from "../models/Employee.js";
import EmployeeAttendance from "../models/EmployeeAttendance.js";
import Service from "../models/Service.js";

const validDate = (value) =>
  typeof value === "string" &&
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  !Number.isNaN(Date.parse(`${value}T00:00:00.000Z`)) &&
  new Date(`${value}T00:00:00.000Z`).toISOString().slice(0, 10) === value;

const getWeekday = (date) =>
  new Date(`${date}T00:00:00.000Z`).toLocaleDateString("en-US", {
    weekday: "long",
    timeZone: "UTC",
  });

const verifyService = (serviceId, tenantId) =>
  Service.findOne({
    _id: serviceId,
    tenantId,
    isActive: true,
  });

// GET /api/employee-attendance/daily
export const getDailyAttendance = async (req, res) => {
  try {
    const tenantId = req.user.tenantId;
    const { serviceId, date } = req.query;

    if (!serviceId || !validDate(date)) {
      return res.status(400).json({
        success: false,
        message: "Valid service ID and date (YYYY-MM-DD) are required",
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
      joiningDate: { $lte: date },
    })
      .sort({ name: 1 })
      .lean();

    const records = await EmployeeAttendance.find({
      tenantId,
      serviceId,
      date,
    }).lean();

    const recordMap = new Map(
      records.map((record) => [String(record.employeeId), record]),
    );

    const weekday = getWeekday(date);

    const attendance = employees.map((employee) => {
      const record = recordMap.get(String(employee._id));
      const isWeeklyOff = employee.weeklyOffDays.includes(weekday);

      return {
        employee,
        attendance: record
          ? {
              _id: record._id,
              status: record.status,
              note: record.note,
              markedAt: record.markedAt,
              isMarked: true,
            }
          : {
              status: isWeeklyOff ? "Weekly Off" : "Present",
              note: "",
              isMarked: false,
            },
        isWeeklyOff,
      };
    });

    return res.json({
      success: true,
      date,
      weekday,
      count: attendance.length,
      attendance,
    });
  } catch (error) {
    console.error("Daily Attendance Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch daily attendance",
    });
  }
};

// POST /api/employee-attendance/mark
export const markAttendance = async (req, res) => {
  try {
    const tenantId = req.user.tenantId;

    const { serviceId, employeeId, date, status, note } = req.body;

    if (
      !serviceId ||
      !mongoose.isValidObjectId(employeeId) ||
      !validDate(date)
    ) {
      return res.status(400).json({
        success: false,
        message: "Service, valid employee ID and date are required",
      });
    }

    if (!["Present", "Absent"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be Present or Absent",
      });
    }

    const service = await verifyService(serviceId, tenantId);

    if (!service) {
      return res.status(404).json({
        success: false,
        message: "Service not found",
      });
    }

    const employee = await Employee.findOne({
      _id: employeeId,
      tenantId,
      serviceId,
      isActive: true,
    });

    if (!employee) {
      return res.status(404).json({
        success: false,
        message: "Active employee not found in this service",
      });
    }

    if (date < employee.joiningDate) {
      return res.status(400).json({
        success: false,
        message: "Attendance cannot be marked before joining date",
      });
    }

    const weekday = getWeekday(date);
    const isWeeklyOff = employee.weeklyOffDays.includes(weekday);

    if (isWeeklyOff && status === "Absent") {
      return res.status(400).json({
        success: false,
        message: "Weekly off cannot be marked as absent",
      });
    }

    const cleanNote = typeof note === "string" ? note.trim() : "";

    if (status === "Absent" && !cleanNote) {
      return res.status(400).json({
        success: false,
        message: "Please enter the leave reason",
      });
    }

    if (cleanNote.length > 500) {
      return res.status(400).json({
        success: false,
        message: "Note cannot exceed 500 characters",
      });
    }

    const attendance = await EmployeeAttendance.findOneAndUpdate(
      {
        tenantId,
        serviceId,
        employeeId,
        date,
      },
      {
        $set: {
          status,
          note: status === "Absent" ? cleanNote : "",
          markedAt: new Date(),
        },
        $setOnInsert: {
          tenantId,
          serviceId,
          employeeId,
          date,
        },
      },
      {
        new: true,
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true,
      },
    );

    return res.json({
      success: true,
      message: `Attendance marked as ${status}`,
      attendance,
    });
  } catch (error) {
    console.error("Mark Attendance Error:", error);

    // Handles a duplicate-key race safely.
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Attendance is being updated. Please refresh and try again.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Failed to mark attendance",
    });
  }
};

// GET /api/employee-attendance/monthly
export const getMonthlyAttendance = async (req, res) => {
  try {
    const tenantId = req.user.tenantId;
    const { serviceId, month, employeeId } = req.query;

    const match =
      typeof month === "string" ? month.match(/^(\d{4})-(\d{2})$/) : null;

    if (!serviceId || !match) {
      return res.status(400).json({
        success: false,
        message: "Service ID and month (YYYY-MM) are required",
      });
    }

    const year = Number(match[1]);
    const monthIndex = Number(match[2]) - 1;

    if (monthIndex < 0 || monthIndex > 11) {
      return res.status(400).json({
        success: false,
        message: "Invalid month",
      });
    }

    const service = await verifyService(serviceId, tenantId);

    if (!service) {
      return res.status(404).json({
        success: false,
        message: "Service not found",
      });
    }

    const filter = {
      tenantId,
      serviceId,
      date: {
        $gte: `${month}-01`,
        $lte: `${month}-${String(
          new Date(year, monthIndex + 1, 0).getDate(),
        ).padStart(2, "0")}`,
      },
    };

    if (employeeId) {
      if (!mongoose.isValidObjectId(employeeId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid employee ID",
        });
      }

      filter.employeeId = employeeId;
    }

    // Fetch only active employees in this tenant and service
    const activeEmployees = await Employee.find({
      tenantId,
      serviceId,
      isActive: true,
    }).distinct("_id");

    filter.employeeId = { $in: activeEmployees };

    // Fetch attendance only for active employees
    const records = await EmployeeAttendance.find(filter)
      .populate("employeeId", "name phone monthlySalary weeklyOffDays")
      .sort({ date: 1 })
      .lean();

    const summary = {
      present: records.filter((r) => r.status === "Present").length,
      absent: records.filter((r) => r.status === "Absent").length,
    };

    return res.json({
      success: true,
      month,
      summary,
      attendance: records,
    });
  } catch (error) {
    console.error("Monthly Attendance Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch monthly attendance",
    });
  }
};
