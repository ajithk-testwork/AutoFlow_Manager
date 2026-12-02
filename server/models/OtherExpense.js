import mongoose from "mongoose";

const otherExpenseSchema = new mongoose.Schema(
  {
    tenantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Client",
      required: true,
      index: true,
    },
    serviceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Service",
      required: true,
    },
    month: {
      type: String, // YYYY-MM
      required: true,
      match: /^\d{4}-(0[1-9]|1[0-2])$/,
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    note: {
      type: String,
      trim: true,
      maxlength: 250,
      default: "",
    },
  },
  { timestamps: true }
);

otherExpenseSchema.index(
  { tenantId: 1, serviceId: 1, month: 1 },
  { unique: true, name: "unique_monthly_service_expense" }
);

export default mongoose.models.OtherExpense ||
  mongoose.model("OtherExpense", otherExpenseSchema);
