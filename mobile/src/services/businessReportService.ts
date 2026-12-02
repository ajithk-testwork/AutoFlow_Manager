import { api } from "@/api/client";

export type MonthlyBusinessReport = {
  success: boolean;
  service: { id: string; name: string };
  month: string;
  paymentMonth: string;
  customer: { collected: number; pending: number };
  salary: { paid: number; pending: number };
  otherExpenses: { amount: number; note: string };
  netProfit: number;
};

export const fetchMonthlyBusinessReport = async (
  serviceId: string,
  month: string,
) => {
  const response = await api.get("/business-report/monthly", {
    params: { serviceId, month },
  });
  return response.data as MonthlyBusinessReport;
};

export const saveMonthlyOtherExpenses = async (payload: {
  serviceId: string;
  month: string;
  amount: number;
  note: string;
}) => {
  const response = await api.put("/business-report/expenses", payload);
  return response.data;
};
