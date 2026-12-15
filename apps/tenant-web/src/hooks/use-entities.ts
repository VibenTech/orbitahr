"use client";

import type { OnboardingTodayTask, UpcomingStart, OnboardingTemplate, ExitInterviewRow, RetentionRiskRow, OnboardingTask, OffboardingTask } from "@/types";
/**
 * Pre-configured TanStack Query hooks for every entity.
 * Import these in module components: `const { items, create, update, remove } = useEmployees();`
 */
import { useCrud, type CrudHooks } from "./use-crud";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/api/client";
import { employeesApi } from "@/lib/api/employees";
import { attendanceApi } from "@/lib/api/attendance";
import { useActiveWorkspaceId } from "@/lib/stores/auth-store";
import {
  employeeService, leaveService, expenseService, assetService,
  jobService, jobTemplateService, announcementService, payrollService, documentService,
  documentFolderService, documentTemplateService,
  projectService, interviewService, interviewPanelService, interviewTemplateService, overtimeService, benefitService,
  perkService, type PerkRecord, disciplinaryPolicyService, type DisciplinaryPolicyRecord,
  wellnessService, complianceService, performanceService, biometricService,
  scheduleService, shiftTemplateService, rosterService, disciplinaryService, notificationService, auditLogService,
  successionService, workforceService, recognitionService, leaveEncashmentService,
  channelService, awardService, rewardItemService, rewardRedemptionService,
  userService, departmentService, positionService, roleService, legalEntityService, currencyService,
  countryService, cityService,
  attendanceService, attendanceRulesService, scheduleAssignmentService, publicHolidayService,
  biometricRawAttendanceService, biometricEnrolledUserService, deviceCommandService,
  leaveTypeService, leavePolicyService, employeeLeaveBalanceService,
  salaryRevisionService, salaryAllowanceService,
  expenseItemService, expensePolicyService,
  assetHistoryService,
  jobApplicationService, offerService,
  performanceCycleService, performanceObjectiveService, performanceTemplateService,
  taskService, spaceService, timeEntryService,
  wellnessChallengeService, wellnessGoalService,
  complianceRuleService, gdprRequestService, activityLogService,
  complianceDocumentService, complianceTrainingService, employeeCertificationService,
  auditFindingService, complianceReportService,
  onboardingProcessService, onboardingTaskService, offboardingProcessService, offboardingTaskService, exitInterviewService, employeeDocumentService,
  groupService, groupMemberService, messageService, inAppNotificationService,
  successionCandidateService, talentProfileService, developmentPlanService,
  headcountRequestService,
  pulseSurveyService, pulseSurveyResponseService,
  settingService, sessionService, dashboardPanelConfigService, fieldPermissionService,
  travelTripService, corporateCardService,
  skillService, employeeSkillService,
  benefitEnrollmentService, payrollComponentService, salaryStructureService,
  employeeCompensationService, taxSchemeService,
  oneOnOneService,
} from "@/services/crud";
import type {
  Employee, LeaveRequest, Expense, Asset, Job, Announcement,
  PayrollRun, Document, DocumentFolder, DocumentTemplate, Project, Interview, InterviewPanel, InterviewTemplate, Overtime, BenefitPlan,
  WellnessProgram, CompliancePolicy, PerformanceReview, BiometricDevice,
  ComplianceDocument, ComplianceTraining, EmployeeCertification, AuditFinding, ComplianceReport,
  Schedule, ShiftTemplate, Roster, JobTemplate, DisciplinaryCase, Notification, AuditLog, SuccessionPlan,
  WorkforceScenario, Recognition, LeaveEncashment, Channel,
  BenefitEnrollment, PayrollComponent, SalaryStructure, EmployeeCompensation, TaxScheme,
  OneOnOne, LeavePolicy,
  Country, City,
  Award, RewardItem, RewardRedemption,
} from "@/types";

export function useEmployees(filters?: Record<string, unknown>, options?: { enabled?: boolean }): CrudHooks<Employee> {
  return useCrud("employees", employeeService, { filters, enabled: options?.enabled });
}
export function useLeave(filters?: Record<string, unknown>): CrudHooks<LeaveRequest> {
  return useCrud("leave", leaveService, { filters });
}
export function useExpenses(filters?: Record<string, unknown>): CrudHooks<Expense> {
  return useCrud("expenses", expenseService, { filters });
}
export function useAssets(filters?: Record<string, unknown>, options?: { enabled?: boolean }): CrudHooks<Asset> {
  return useCrud("assets", assetService, { filters, enabled: options?.enabled });
}
export function useJobs(filters?: Record<string, unknown>): CrudHooks<Job> {
  return useCrud("jobs", jobService, { filters });
}
export function useJobTemplates(filters?: Record<string, unknown>): CrudHooks<JobTemplate> {
  return useCrud("jobTemplates", jobTemplateService, { filters });
}
export function useAnnouncements(filters?: Record<string, unknown>): CrudHooks<Announcement> {
  return useCrud("announcements", announcementService, { filters });
}
export function usePayroll(filters?: Record<string, unknown>): CrudHooks<PayrollRun> {
  return useCrud("payroll", payrollService, { filters });
}
export function useDocuments(filters?: Record<string, unknown>): CrudHooks<Document> {
  return useCrud("documents", documentService, { filters });
}
export function useDocumentFolders(filters?: Record<string, unknown>): CrudHooks<DocumentFolder> {
  return useCrud("documentFolders", documentFolderService, { filters });
}
export function useDocumentTemplates(filters?: Record<string, unknown>): CrudHooks<DocumentTemplate> {
  return useCrud("documentTemplates", documentTemplateService, { filters });
}
export function useProjects(filters?: Record<string, unknown>): CrudHooks<Project> {
  return useCrud("projects", projectService, { filters });
}
export function useInterviews(filters?: Record<string, unknown>): CrudHooks<Interview> {
  return useCrud("interviews", interviewService, { filters });
}
export function useInterviewPanels(filters?: Record<string, unknown>): CrudHooks<InterviewPanel> {
  return useCrud("interviewPanels", interviewPanelService, { filters });
}
export function useInterviewTemplates(filters?: Record<string, unknown>): CrudHooks<InterviewTemplate> {
  return useCrud("interviewTemplates", interviewTemplateService, { filters });
}
export function useOneOnOnes(filters?: Record<string, unknown>, options?: { enabled?: boolean }): CrudHooks<OneOnOne> {
  return useCrud("oneOnOnes", oneOnOneService, { filters, enabled: options?.enabled });
}
export function useOvertime(filters?: Record<string, unknown>): CrudHooks<Overtime> {
  return useCrud("overtime", overtimeService, { filters });
}
export function useBenefits(filters?: Record<string, unknown>): CrudHooks<BenefitPlan> {
  return useCrud("benefits", benefitService, { filters });
}
export function usePerks(filters?: Record<string, unknown>): CrudHooks<PerkRecord> {
  return useCrud("perks", perkService, { filters });
}
export function useDisciplinaryPolicies(filters?: Record<string, unknown>): CrudHooks<DisciplinaryPolicyRecord> {
  return useCrud("disciplinaryPolicies", disciplinaryPolicyService, { filters });
}
export function useWellness(filters?: Record<string, unknown>): CrudHooks<WellnessProgram> {
  return useCrud("wellness", wellnessService, { filters });
}
export function useCompliance(filters?: Record<string, unknown>): CrudHooks<CompliancePolicy> {
  return useCrud("compliance", complianceService, { filters });
}
export function useComplianceDocuments(filters?: Record<string, unknown>): CrudHooks<ComplianceDocument> {
  return useCrud("complianceDocuments", complianceDocumentService, { filters });
}
export function useComplianceTrainings(filters?: Record<string, unknown>): CrudHooks<ComplianceTraining> {
  return useCrud("complianceTrainings", complianceTrainingService, { filters });
}
export function useEmployeeCertifications(filters?: Record<string, unknown>): CrudHooks<EmployeeCertification> {
  return useCrud("employeeCertifications", employeeCertificationService, { filters });
}
export function useAuditFindings(filters?: Record<string, unknown>): CrudHooks<AuditFinding> {
  return useCrud("auditFindings", auditFindingService, { filters });
}
export function useComplianceReports(filters?: Record<string, unknown>): CrudHooks<ComplianceReport> {
  return useCrud("complianceReports", complianceReportService, { filters });
}
export function usePerformance(filters?: Record<string, unknown>): CrudHooks<PerformanceReview> {
  const qc = useQueryClient();
  return useCrud("performanceReviews", performanceService, {
    filters,
    // Cycle completion and the 9-box averages are worked out from the reviews.
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["performanceCycles"] });
      qc.invalidateQueries({ queryKey: ["performanceCalibration"] });
    },
  });
}
export function useBiometric(filters?: Record<string, unknown>, options?: { enabled?: boolean }): CrudHooks<BiometricDevice> {
  return useCrud("biometric", biometricService, { filters, enabled: options?.enabled });
}
export function useSchedules(filters?: Record<string, unknown>): CrudHooks<Schedule> {
  return useCrud("schedules", scheduleService, { filters });
}
export function useShiftTemplates(filters?: Record<string, unknown>): CrudHooks<ShiftTemplate> {
  return useCrud("shiftTemplates", shiftTemplateService, { filters });
}
export function useRosters(filters?: Record<string, unknown>): CrudHooks<Roster> {
  return useCrud("rosters", rosterService, { filters });
}
export function useDisciplinary(filters?: Record<string, unknown>): CrudHooks<DisciplinaryCase> {
  return useCrud("disciplinary", disciplinaryService, { filters });
}
export function useNotifications(filters?: Record<string, unknown>): CrudHooks<Notification> {
  return useCrud("notifications", notificationService, { filters });
}
export function useAuditLogs(filters?: Record<string, unknown>): CrudHooks<AuditLog> {
  return useCrud("audit-logs", auditLogService, { filters });
}
export function useSuccession(filters?: Record<string, unknown>): CrudHooks<SuccessionPlan> {
  return useCrud("succession", successionService, { filters });
}
export function useWorkforce(filters?: Record<string, unknown>): CrudHooks<WorkforceScenario> {
  return useCrud("workforce", workforceService, { filters });
}
export function useRecognition(filters?: Record<string, unknown>): CrudHooks<Recognition> {
  return useCrud("recognition", recognitionService, { filters });
}
export function useAwards(filters?: Record<string, unknown>): CrudHooks<Award> {
  return useCrud("awards", awardService, { filters });
}
export function useRewardItems(filters?: Record<string, unknown>): CrudHooks<RewardItem> {
  return useCrud("rewards/items", rewardItemService, { filters });
}
export function useRewardRedemptions(filters?: Record<string, unknown>): CrudHooks<RewardRedemption> {
  return useCrud("rewards/redemptions", rewardRedemptionService, { filters });
}
export function useLeaveEncashment(filters?: Record<string, unknown>): CrudHooks<LeaveEncashment> {
  return useCrud("leave-encashment", leaveEncashmentService, { filters });
}


// ─── Production-aligned hooks ───

export function useUsers(filters?: Record<string, unknown>) { return useCrud("users", userService, { filters }); }
export function useDepartments(filters?: Record<string, unknown>) { return useCrud("departments", departmentService, { filters }); }
export function usePositions(filters?: Record<string, unknown>) { return useCrud("positions", positionService, { filters }); }
export function useRoles(filters?: Record<string, unknown>) { return useCrud("roles", roleService, { filters }); }
export function useLegalEntities(filters?: Record<string, unknown>) { return useCrud("legalEntities", legalEntityService, { filters }); }
export function useCurrencies(filters?: Record<string, unknown>) { return useCrud("currencies", currencyService, { filters }); }
export function useCountries(filters?: Record<string, unknown>): CrudHooks<Country> { return useCrud("countries", countryService, { filters }); }
export function useCities(filters?: Record<string, unknown>): CrudHooks<City> { return useCrud("cities", cityService, { filters }); }
export function useAttendance(filters?: Record<string, unknown>) { return useCrud("attendance", attendanceService, { filters }); }
export function useScheduleAssignments(filters?: Record<string, unknown>) { return useCrud("scheduleAssignments", scheduleAssignmentService, { filters }); }
export function usePublicHolidays(filters?: Record<string, unknown>) { return useCrud("publicHolidays", publicHolidayService, { filters }); }
export function useLeaveTypes(filters?: Record<string, unknown>) { return useCrud("leaveTypes", leaveTypeService, { filters }); }
export function useLeavePolicies(filters?: Record<string, unknown>): CrudHooks<LeavePolicy> { return useCrud("leavePolicies", leavePolicyService, { filters }); }
export function useEmployeeLeaveBalances(filters?: Record<string, unknown>) { return useCrud("employeeLeaveBalances", employeeLeaveBalanceService, { filters }); }
export function useSalaryRevisions(filters?: Record<string, unknown>) { return useCrud("salaryRevisions", salaryRevisionService, { filters }); }
export function useBenefitEnrollments(filters?: Record<string, unknown>): CrudHooks<BenefitEnrollment> { return useCrud("benefitEnrollments", benefitEnrollmentService, { filters }); }
export function usePayrollComponents(filters?: Record<string, unknown>): CrudHooks<PayrollComponent> { return useCrud("payrollComponents", payrollComponentService, { filters }); }
export function useSalaryStructures(filters?: Record<string, unknown>): CrudHooks<SalaryStructure> { return useCrud("salaryStructures", salaryStructureService, { filters }); }
export function useEmployeeCompensation(filters?: Record<string, unknown>): CrudHooks<EmployeeCompensation> { return useCrud("employeeCompensation", employeeCompensationService, { filters }); }
export function useTaxSchemes(filters?: Record<string, unknown>): CrudHooks<TaxScheme> { return useCrud("taxSchemes", taxSchemeService, { filters }); }
export function useJobApplications(filters?: Record<string, unknown>) { return useCrud("jobApplications", jobApplicationService, { filters }); }
export function usePerformanceCycles(filters?: Record<string, unknown>) { return useCrud("performanceCycles", performanceCycleService, { filters }); }
export function usePerformanceObjectives(filters?: Record<string, unknown>) { return useCrud("performanceObjectives", performanceObjectiveService, { filters }); }
export function usePerformanceTemplates(filters?: Record<string, unknown>) { return useCrud("performanceTemplates", performanceTemplateService, { filters }); }
export function useTasks(filters?: Record<string, unknown>) { return useCrud("tasks", taskService, { filters }); }
export function useSpaces(filters?: Record<string, unknown>) { return useCrud("spaces", spaceService, { filters }); }
export function useOnboardingProcesses(filters?: Record<string, unknown>, options?: { enabled?: boolean }) { return useCrud("onboardingProcesses", onboardingProcessService, { filters, enabled: options?.enabled }); }
export function useOnboardingTasks(filters?: Record<string, unknown>) { return useCrud("onboardingTasks", onboardingTaskService, { filters }); }
export function useOffboardingProcesses(filters?: Record<string, unknown>, options?: { enabled?: boolean }) { return useCrud("offboardingProcesses", offboardingProcessService, { filters, enabled: options?.enabled }); }
export function useOffboardingTasks(filters?: Record<string, unknown>) { return useCrud("offboardingTasks", offboardingTaskService, { filters }); }
export function useEmployeeDocuments(filters?: Record<string, unknown>, options?: { enabled?: boolean }) {
  return useCrud("employeeDocuments", employeeDocumentService, { filters, enabled: options?.enabled });
}

/**
 * Attendance feed for the Attendance page, keeping the server's pagination
 * metadata so the UI can say when it's showing a partial set rather than
 * quietly dropping the oldest records off the end of the table.
 *
 * Keyed under ["attendance", …] so punch mutations and useCrud("attendance")
 * writes both invalidate it.
 */
export function useAttendanceFeed(filters?: Record<string, string>) {
  const workspaceId = useActiveWorkspaceId();
  const query = useQuery({
    queryKey: ["attendance", workspaceId, "feed", filters],
    queryFn: () => attendanceApi.listPage(filters),
  });
  return {
    items: query.data?.rows ?? [],
    total: query.data?.total ?? 0,
    truncated: query.data?.truncated ?? false,
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: () => query.refetch(),
  };
}

/**
 * Full employee directory — follows the server's pagination so the table gets
 * every row (its search/sort/paging are client-side and would otherwise operate
 * on a truncated set). `truncated` is only true past the 10,000-employee safety
 * ceiling, in which case the page says so rather than lying by omission.
 *
 * Keyed under ["employees", …] so every useCrud("employees") mutation
 * invalidates it too.
 */
export function useEmployeeDirectory() {
  const workspaceId = useActiveWorkspaceId();
  const query = useQuery({
    queryKey: ["employees", workspaceId, "directory"],
    queryFn: () => employeesApi.listAll(),
  });
  return {
    items: query.data?.rows ?? [],
    total: query.data?.total ?? 0,
    truncated: query.data?.truncated ?? false,
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: () => query.refetch(),
  };
}
export function useMessages(filters?: Record<string, unknown>) { return useCrud("messages", messageService, { filters }); }
export function useInAppNotifications(filters?: Record<string, unknown>) { return useCrud("inAppNotifications", inAppNotificationService, { filters }); }
export function useSuccessionCandidates(filters?: Record<string, unknown>, options?: { enabled?: boolean }) { return useCrud("successionCandidates", successionCandidateService, { filters, enabled: options?.enabled }); }
export function usePulseSurveys(filters?: Record<string, unknown>) { return useCrud("pulseSurveys", pulseSurveyService, { filters }); }
export function usePulseSurveyResponses(filters?: Record<string, unknown>) { return useCrud("pulseSurveyResponses", pulseSurveyResponseService, { filters }); }
export function useSettings(filters?: Record<string, unknown>) { return useCrud("settings", settingService, { filters }); }
export function useDashboardPanelConfigs(filters?: Record<string, unknown>) { return useCrud("dashboardPanelConfigs", dashboardPanelConfigService, { filters }); }

export function useTodayTasks() {
  return useQuery({
    queryKey: ["onboarding", "today-tasks"],
    queryFn: async () => {
      const res = await apiRequest<OnboardingTodayTask[]>("/api/onboarding/today-tasks");
      return res.data ?? [];
    },
  });
}

export function useUpcomingStarts() {
  return useQuery({
    queryKey: ["onboarding", "upcoming-starts"],
    queryFn: async () => {
      const res = await apiRequest<UpcomingStart[]>("/api/onboarding/upcoming-starts");
      return res.data ?? [];
    },
  });
}

export function useOnboardingTemplates() {
  return useQuery({
    queryKey: ["onboarding", "templates"],
    queryFn: async () => {
      const res = await apiRequest<OnboardingTemplate[]>("/api/onboarding/templates");
      return res.data ?? [];
    },
  });
}

export function useToggleOnboardingTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (taskId: string) => {
      const res = await apiRequest<OnboardingTask>(`/api/onboarding/tasks/${taskId}/toggle`, {
        method: "PATCH",
      });
      return res.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["onboardingProcesses"] });
      qc.invalidateQueries({ queryKey: ["onboarding", "today-tasks"] });
    },
  });
}

export function useExitInterviewsList() {
  return useQuery({
    queryKey: ["offboarding", "exit-interviews"],
    queryFn: async () => {
      const res = await apiRequest<ExitInterviewRow[]>("/api/offboarding/exit-interviews");
      return res.data ?? [];
    },
  });
}

export function useRecordExitInterview() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ processId, ...body }: { processId: string; rating: number; summary: string; responses: Record<string, string> }) =>
      apiRequest(`/api/offboarding/${processId}/exit-interview`, { method: "POST", body: JSON.stringify(body) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["offboarding"] }),
  });
}

export function useRetentionRisk() {
  return useQuery({
    queryKey: ["offboarding", "retention-risk"],
    queryFn: async () => {
      const res = await apiRequest<RetentionRiskRow[]>("/api/offboarding/retention-risk");
      return res.data ?? [];
    },
  });
}

export function useToggleOffboardingTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (taskId: string) => {
      const res = await apiRequest<OffboardingTask>(`/api/offboarding/tasks/${taskId}/toggle`, {
        method: "PATCH",
      });
      return res.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["offboardingProcesses"] });
    },
  });
}

