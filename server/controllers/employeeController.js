import mongoose from "mongoose";

import Employee from "../models/Employee.js";
import Service from "../models/Service.js";

const isValidId = (id) => mongoose.isValidObjectId(id);

const verifyService = async (serviceId, tenantId) => {
  if (!isValidId(serviceId)) return null;

  return Service.findOne({
    _id: serviceId,
    tenantId,
    isActive: true,
  });
};

// POST /api/employees
export const createEmployee = async (req, res) => {
  try {
    const tenantId = req.user.tenantId;

    const {
      serviceId,
      name,
      phone,
      monthlySalary,
      joiningDate,
      weeklyOffDays,
    } = req.body;

    if (!serviceId || !name?.trim() || !joiningDate) {
      return res.status(400).json({
        success: false,
        message: "Service, employee name and joining date are required",
      });
    }

    const salary = Number(monthlySalary);

    if (!Number.isFinite(salary) || salary <= 0) {
      return res.status(400).json({
        success: false,
        message: "Monthly salary must be greater than zero",
      });
    }

    const service = await verifyService(serviceId, tenantId);

    if (!service) {
      return res.status(404).json({
        success: false,
        message: "Service not found",
      });
    }

    const validDays = [
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
      "Sunday",
    ];

    const offDays = weeklyOffDays ?? ["Sunday"];

    if (
      !Array.isArray(offDays) ||
      offDays.some((day) => !validDays.includes(day))
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid weekly off days",
      });
    }

    const employee = await Employee.create({
      tenantId,
      serviceId,
      name: name.trim(),
      phone: phone?.trim() || "",
      monthlySalary: salary,
      joiningDate,
      weeklyOffDays: [...new Set(offDays)],
    });

    return res.status(201).json({
      success: true,
      message: "Employee added successfully",
      employee,
    });
  } catch (error) {
    console.error("Create Employee Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to add employee",
    });
  }
};

// GET /api/employees?serviceId=...
export const getEmployees = async (req, res) => {
  try {
    const tenantId = req.user.tenantId;
    const { serviceId, status = "active" } = req.query;

    if (!serviceId) {
      return res.status(400).json({
        success: false,
        message: "Service ID is required",
      });
    }

    const service = await verifyService(serviceId, tenantId);

    if (!service) {
      return res.status(404).json({
        success: false,
        message: "Service not found",
      });
    }

    const filter = { tenantId, serviceId };

    if (status === "active") {
      filter.isActive = true;
    } else if (status === "inactive") {
      filter.isActive = false;
    } else if (status !== "all") {
      return res.status(400).json({
        success: false,
        message: "Invalid employee status",
      });
    }

    const employees = await Employee.find(filter)
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      count: employees.length,
      employees,
    });
  } catch (error) {
    console.error("Get Employees Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch employees",
    });
  }
};

// GET /api/employees/:id
export const getEmployeeById = async (req, res) => {
  try {
    const employee = await Employee.findOne({
      _id: req.params.id,
      tenantId: req.user.tenantId,
    }).lean();

    if (!employee) {
      return res.status(404).json({
        success: false,
        message: "Employee not found",
      });
    }

    return res.json({
      success: true,
      employee,
    });
  } catch (error) {
    console.error("Get Employee Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch employee",
    });
  }
};

// PUT /api/employees/:id
export const updateEmployee = async (req, res) => {
  try {
    const tenantId = req.user.tenantId;

    const employee = await Employee.findOne({
      _id: req.params.id,
      tenantId,
    });

    if (!employee) {
      return res.status(404).json({
        success: false,
        message: "Employee not found",
      });
    }

    const allowedFields = [
      "name",
      "phone",
      "monthlySalary",
      "joiningDate",
      "weeklyOffDays",
    ];

    for (const field of allowedFields) {
      if (req.body[field] === undefined) continue;

      if (field === "name") {
        if (!req.body.name.trim()) {
          return res.status(400).json({
            success: false,
            message: "Employee name is required",
          });
        }

        employee.name = req.body.name.trim();
      } else if (field === "monthlySalary") {
        const salary = Number(req.body.monthlySalary);

        if (!Number.isFinite(salary) || salary <= 0) {
          return res.status(400).json({
            success: false,
            message: "Invalid monthly salary",
          });
        }

        employee.monthlySalary = salary;
      } else if (field === "weeklyOffDays") {
        const validDays = [
          "Monday",
          "Tuesday",
          "Wednesday",
          "Thursday",
          "Friday",
          "Saturday",
          "Sunday",
        ];

        if (
          !Array.isArray(req.body.weeklyOffDays) ||
          req.body.weeklyOffDays.some((day) => !validDays.includes(day))
        ) {
          return res.status(400).json({
            success: false,
            message: "Invalid weekly off days",
          });
        }

        employee.weeklyOffDays = [...new Set(req.body.weeklyOffDays)];
      } else {
        employee[field] = req.body[field];
      }
    }

    if (req.body.serviceId !== undefined) {
      return res.status(400).json({
        success: false,
        message: "Employee service cannot be changed here",
      });
    }

    await employee.save();

    return res.json({
      success: true,
      message: "Employee updated successfully",
      employee,
    });
  } catch (error) {
    console.error("Update Employee Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update employee",
    });
  }
};

// PATCH /api/employees/:id/deactivate
export const deactivateEmployee = async (req, res) => {
  try {
    const employee = await Employee.findOneAndUpdate(
      {
        _id: req.params.id,
        tenantId: req.user.tenantId,
      },
      {
        $set: { isActive: false },
      },
      { new: true },
    );

    if (!employee) {
      return res.status(404).json({
        success: false,
        message: "Employee not found",
      });
    }

    return res.json({
      success: true,
      message:
        "Employee deactivated. Attendance and payroll history preserved.",
      employee,
    });
  } catch (error) {
    console.error("Deactivate Employee Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to deactivate employee",
    });
  }
};
