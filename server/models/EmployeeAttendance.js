
import mongoose from "mongoose";

const employeeAttendanceSchema = new mongoose.Schema(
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

    // Always store date as YYYY-MM-DD.
    date: {
      type: String,
      required: true,
    },

    status: {
      type: String,
      enum: ["Present", "Absent"],
      default: "Present",
      required: true,
    },

    note: {
      type: String,
      trim: true,
      default: "",
      maxlength: 500,
    },

    markedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

// One employee can have only one attendance record per date.
employeeAttendanceSchema.index(
  {
    tenantId: 1,
    serviceId: 1,
    employeeId: 1,
    date: 1,
  },
  {
    unique: true,
  }
);

const EmployeeAttendance =
  mongoose.models.EmployeeAttendance ||
  mongoose.model(
    "EmployeeAttendance",
    employeeAttendanceSchema
  );

export default EmployeeAttendance;
