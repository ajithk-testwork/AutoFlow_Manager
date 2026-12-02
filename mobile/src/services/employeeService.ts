import { api } from "@/api/client";

export type Employee = {
  _id: string;
  name: string;
  phone?: string;
  monthlySalary: number;
  joiningDate: string;
  weeklyOffDays: string[];
  isActive: boolean;
  serviceId: string;
};

export type EmployeePayload = {
  serviceId: string;
  name: string;
  phone: string;
  monthlySalary: number;
  joiningDate: string;
  weeklyOffDays: string[];
};

export type DailyAttendanceItem = {
  employee: Employee;
  attendance: {
    _id?: string;
    status: "Present" | "Absent" | "Weekly Off";
    note: string;
    markedAt?: string;
    isMarked: boolean;
  };
  isWeeklyOff: boolean;
};

export type DailyAttendanceResponse = {
  success: boolean;
  date: string;
  weekday: string;
  count: number;
  attendance: DailyAttendanceItem[];
};

export const fetchEmployees = async (serviceId: string) => {
  const response = await api.get("/employees", {
    params: { serviceId, status: "active" },
  });

  return response.data.employees as Employee[];
};

export const createEmployee = async (payload: EmployeePayload) => {
  const response = await api.post("/employees", payload);
  return response.data;
};

export const updateEmployee = async (
  employeeId: string,
  payload: Partial<Omit<EmployeePayload, "serviceId">>,
) => {
  if (!employeeId) {
    throw new Error("Employee ID is required");
  }

  const response = await api.put(`/employees/${employeeId}`, payload);

  return response.data;
};

export const deactivateEmployee = async (employeeId: string) => {
  const response = await api.patch(`/employees/${employeeId}/deactivate`);

  return response.data;
};

// GET daily attendance
export const fetchDailyAttendance = async (serviceId: string, date: string) => {
  const response = await api.get("/employee-attendance/daily", {
    params: { serviceId, date },
  });

  return response.data as DailyAttendanceResponse;
};

// POST mark attendance
export const markEmployeeAttendance = async (payload: {
  serviceId: string;
  employeeId: string;
  date: string;
  status: "Present" | "Absent";
  note?: string;
}) => {
  const response = await api.post("/employee-attendance/mark", payload);

  return response.data;
};

export type MonthlyAttendanceResponse = {
  success: boolean;
  month: string;
  summary: {
    present: number;
    absent: number;
  };
  attendance: {
    _id: string;
    date: string;
    status: "Present" | "Absent";
    note: string;
    employeeId: {
      _id: string;
      name: string;
      phone?: string;
    };
  }[];
};

export const fetchMonthlyAttendance = async (
  serviceId: string,
  month: string,
) => {
  const response = await api.get("/employee-attendance/monthly", {
    params: { serviceId, month },
  });

  return response.data as MonthlyAttendanceResponse;
};

export type EmployeePayrollItem = {
  employee: {
    _id: string;
    name: string;
    phone?: string;
  };
  payroll: {
    _id?: string;
    monthlySalarySnapshot: number;
    daysInMonth: number;
    dailySalary: number;
    presentDays: number;
    absentDays: number;
    weeklyOffDays: number;
    totalDeduction: number;
    finalSalary: number;
    status?: "Pending" | "Paid";
    paidAt?: string | null;
    absentDetails?: {
      date: string;
      reason: string;
    }[];
  };
  isGenerated: boolean;
  absentDetails?: {
    date: string;
    reason: string;
  }[];
};

export type MonthlyPayrollResponse = {
  success: boolean;
  month: string;
  count: number;
  payrolls: EmployeePayrollItem[];
};

// GET monthly payroll preview
export const fetchMonthlyPayroll = async (serviceId: string, month: string) => {
  const response = await api.get("/employee-payroll/monthly", {
    params: { serviceId, month },
  });

  return response.data as MonthlyPayrollResponse;
};

// POST generate / regenerate pending payroll
export const generateMonthlyPayroll = async (
  serviceId: string,
  month: string,
) => {
  const response = await api.post("/employee-payroll/generate", {
    serviceId,
    month,
  });

  return response.data;
};

// PATCH mark payroll paid
export const markEmployeePayrollPaid = async (payrollId: string) => {
  const response = await api.patch(`/employee-payroll/${payrollId}/mark-paid`);

  return response.data;
};
