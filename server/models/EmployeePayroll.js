import mongoose from "mongoose";

const employeePayrollSchema = new mongoose.Schema(
  {
    tenantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Client",
      required: true,
    },

    serviceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Service",
      required: true,
    },

    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
    },

    month: {
      type: String,
      required: true,
    },

    monthlySalarySnapshot: {
      type: Number,
      required: true,
    },

    daysInMonth: {
      type: Number,
      required: true,
    },

    dailySalary: {
      type: Number,
      required: true,
    },

    presentDays: {
      type: Number,
      default: 0,
    },

    absentDays: {
      type: Number,
      default: 0,
    },

    absentDetails: [
      {
        date: {
          type: String,
          required: true,
        },
        reason: {
          type: String,
          default: "",
        },
      },
    ],

    weeklyOffDays: {
      type: Number,
      default: 0,
    },

    totalDeduction: {
      type: Number,
      default: 0,
    },

    finalSalary: {
      type: Number,
      required: true,
    },

    status: {
      type: String,
      enum: ["Pending", "Paid"],
      default: "Pending",
    },

    paidAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

employeePayrollSchema.index(
  {
    tenantId: 1,
    serviceId: 1,
    employeeId: 1,
    month: 1,
  },
  {
    unique: true,
  },
);

const EmployeePayroll =
  mongoose.models.EmployeePayroll ||
  mongoose.model("EmployeePayroll", employeePayrollSchema);

export default EmployeePayroll;
