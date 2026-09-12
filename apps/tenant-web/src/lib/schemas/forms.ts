import { z } from "zod";

export const EmployeeFormSchema = z.object({
  firstName: z.string().min(1, "First name is required").max(50),
  lastName: z.string().min(1, "Last name is required").max(50),
  email: z.string().email("Please enter a valid email address"),
  phone: z.string().optional(),
  departmentId: z.string().min(1, "Department is required"),
  positionId: z.string().optional(),
  jobTitle: z.string().min(1, "Job title is required"),
  employmentType: z.enum(["FULL_TIME", "PART_TIME", "CONTRACT", "INTERN"]).default("FULL_TIME"),
  status: z.enum(["ACTIVE", "ONBOARDING", "ON_LEAVE", "NOTICE", "OFFBOARDING", "TERMINATED"]).default("ACTIVE"),
  location: z.string().min(1, "Location is required"),
  startDate: z.string().min(1, "Start date is required"),
  salary: z.number().min(0, "Salary must be a positive number").optional(),
});

export type EmployeeFormData = z.infer<typeof EmployeeFormSchema>;

export const LeaveRequestSchema = z.object({
  leaveTypeId: z.string().min(1, "Leave type is required"),
  startDate: z.string().min(1, "Start date is required"),
  endDate: z.string().min(1, "End date is required"),
  halfDay: z.boolean().default(false),
  reason: z.string().optional(),
});

export type LeaveRequestFormData = z.infer<typeof LeaveRequestSchema>;

export const ExpenseClaimSchema = z.object({
  amount: z.number().min(0.01, "Amount must be greater than zero"),
  categoryId: z.string().min(1, "Category is required"),
  date: z.string().min(1, "Date is required"),
  description: z.string().min(1, "Description is required").max(500),
  merchant: z.string().optional(),
});

export type ExpenseClaimFormData = z.infer<typeof ExpenseClaimSchema>;
