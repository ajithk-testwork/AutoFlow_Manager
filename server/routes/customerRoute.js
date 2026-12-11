import express from "express";

import {
  getCustomers,
  addCustomer,
  deleteCustomer,
  togglePayment,
  startNewMonth,
  getPaymentsByMonth,
  getCustomerHistory,
  updateDailyStatus,
  getSinglePayment,
  getGlobalHistory,
  updateCustomer,
  getDashboardSummary,
  markWelcomeSent,
} from "../controllers/customerController.js";

import {
  login,
  logout,
  register,
  getAllClients,
} from "../controllers/authController.js";

import {
  getServices,
  createService,
  deleteService,
  updateService,
} from "../controllers/serviceController.js";

import { protect } from "../middleware/authMiddleware.js";
import {
  getTemplate,
  saveTemplate,
} from "../controllers/whatsappTemplateController.js";
import upload from "../middleware/uploadMiddleware.js";

import {
  createEmployee,
  getEmployees,
  getEmployeeById,
  updateEmployee,
  deactivateEmployee,
} from "../controllers/employeeController.js";

import {
  getDailyAttendance,
  markAttendance,
  getMonthlyAttendance,
} from "../controllers/employeeAttendanceController.js";

import {
  getMonthlyPayroll,
  generateMonthlyPayroll,
  markPayrollPaid,
} from "../controllers/employeePayrollController.js";

import { saveMonthlyOtherExpenses, getMonthlyBusinessReport } from "../controllers/businessReportController.js";

const cusRouter = express.Router();

// AUTH ROUTES

cusRouter.post("/register", register);
cusRouter.post("/login", login);
cusRouter.get("/dashboard-summary", protect, getDashboardSummary);
cusRouter.post("/logout", protect, logout);
cusRouter.get("/clients", getAllClients);

// CUSTOMER ROUTES

// GLOBAL HISTORY
cusRouter.get("/global/history", protect, getGlobalHistory);
cusRouter.get("/getcustomer", protect, getCustomers);
cusRouter.post("/", protect, addCustomer);
cusRouter.put("/:id", protect, updateCustomer);
cusRouter.delete("/:id", protect, deleteCustomer);
cusRouter.get("/:id/history", protect, getCustomerHistory);

//PAYMENT ROUTES

cusRouter.get("/payments", protect, getPaymentsByMonth);
cusRouter.get("/payment/:id", protect, getSinglePayment);

// TOGGLE PAYMENT
cusRouter.patch("/payment/:id/toggle", protect, togglePayment);
cusRouter.post("/start-month", protect, startNewMonth);
cusRouter.post("/daily-status", protect, updateDailyStatus);

// SERVICE ROUTES

cusRouter.get("/services", protect, getServices);
cusRouter.post("/services", protect, createService);
cusRouter.delete("/services/:id", protect, deleteService);
cusRouter.put("/services/:id", protect, updateService);

// Whatsapp Template
cusRouter.post("/whatsapp-template/save", protect, saveTemplate);
cusRouter.patch("/:id/welcome-sent", protect, markWelcomeSent);
cusRouter.get("/whatsapp-template/:serviceId", protect, getTemplate);

/* ───────────────── EMPLOYEE ROUTES ───────────────── */

cusRouter.post("/employees", protect, createEmployee);
cusRouter.get("/employees", protect, getEmployees);
cusRouter.get("/employees/:id", protect, getEmployeeById);
cusRouter.put("/employees/:id", protect, updateEmployee);
cusRouter.patch("/employees/:id/deactivate", protect, deactivateEmployee);

/* ───────────── EMPLOYEE ATTENDANCE ROUTES ───────────── */

cusRouter.get("/employee-attendance/daily", protect, getDailyAttendance);

cusRouter.post("/employee-attendance/mark", protect, markAttendance);

cusRouter.get("/employee-attendance/monthly", protect, getMonthlyAttendance);

/* ───────────────── EMPLOYEE PAYROLL ROUTES ───────────── */

cusRouter.get("/employee-payroll/monthly", protect, getMonthlyPayroll);

cusRouter.post("/employee-payroll/generate", protect, generateMonthlyPayroll);

cusRouter.patch("/employee-payroll/:id/mark-paid", protect, markPayrollPaid);

/* ───────────────── BUSSINESS OVERVIE ROUTES ───────────── */

cusRouter.get("/business-report/monthly", protect, getMonthlyBusinessReport);
cusRouter.put("/business-report/expenses", protect, saveMonthlyOtherExpenses);

// IMAGE UPLOAD

cusRouter.post("/upload", upload.single("image"), async (req, res) => {
  try {
    res.status(200).json({
      imageUrl: req.file.path,
    });
    
  } catch (error) {
    console.log(error);

    res.status(500).json({
      message: "Image upload failed",
    });
  }
});

export default cusRouter;
