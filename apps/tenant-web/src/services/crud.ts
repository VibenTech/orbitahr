import type { ExpenseCategory } from "@/types";
/**
 * Generic CRUD service factory.
 *
 * Each service is a thin, entity-agnostic REST client over the BFF proxy
 * (`/api/<entity>`), returning unwrapped entity data. The generic hook layer
 * (`use-crud` / `use-entities`) and the imperative dispatcher build on top of it,
 * so swapping an entity to a bespoke endpoint later means changing only this file.
 *
 * Endpoints are derived from the entity key by kebab-casing (e.g. `leaveTypes` →
 * `/api/leave-types`). Backend routes are provisional and will be finalized when
 * the tenant-api surface for these modules lands.
 */
import { apiRequest } from "@/lib/api/client";
import type { BaseEntity } from "@/types";
import type {
  Employee, LeaveRequest, Expense, Asset, Job, Announcement,
  PayrollRun, Document, DocumentFolder, DocumentTemplate, Project, Interview, InterviewPanel, InterviewTemplate, Overtime, BenefitPlan,
  WellnessProgram, CompliancePolicy, PerformanceReview, BiometricDevice,
  Schedule, ShiftTemplate, Roster, DisciplinaryCase, Notification, AuditLog, SuccessionPlan,
  WorkforceScenario, Recognition, LeaveEncashment, Channel,
  User, Department, Position, Role, LegalEntity, Currency, Country, City,
  Attendance, AttendanceRules, ScheduleAssignment, PublicHoliday,
  BiometricRawAttendance, BiometricEnrolledUser, DeviceCommand,
  LeaveType, LeavePolicy, EmployeeLeaveBalance,
  SalaryRevision, SalaryAllowance,
  ExpenseItem, ExpensePolicy,
  AssetHistory,
  JobApplication, JobTemplate, Offer,
  PerformanceCycle, PerformanceObjective, PerformanceObjectiveInput, PerformanceReviewTemplate,
  Task, Space, TimeEntry,
  WellnessChallenge, WellnessGoal,
  ComplianceRule, GdprRequest, ActivityLog,
  ComplianceDocument, ComplianceTraining, EmployeeCertification, AuditFinding, ComplianceReport,
  OnboardingProcess, OnboardingTask, OffboardingProcess, OffboardingTask, ExitInterview, EmployeeDocument,
  Group, GroupMember, Message, InAppNotification,
  SuccessionCandidate, TalentProfile, DevelopmentPlan,
  HeadcountRequest,
  PulseSurvey, PulseSurveyResponse,
  Setting, Session, DashboardPanelConfig, FieldPermission,
  TravelTrip, CorporateCard,
  Skill, EmployeeSkill,
  BenefitEnrollment, PayrollComponent, SalaryStructure, EmployeeCompensation, TaxScheme,
  OneOnOne,
  Award, RewardItem, RewardRedemption,
} from "@/types";

export type CrudService<T extends BaseEntity, TInput extends object = Partial<T>> = {
  list: (filters?: Record<string, unknown>) => Promise<T[]>;
  getById: (id: string) => Promise<T | null>;
  create: (data: TInput) => Promise<T>;
  update: (id: string, patch: TInput) => Promise<T>;
  remove: (id: string) => Promise<{ id: string }>; // soft delete
  archive: (id: string) => Promise<T>;
  restore: (id: string) => Promise<T>;
  duplicate: (id: string) => Promise<T>;
  bulkAction: (ids: string[], action: "delete" | "archive" | "restore" | "enable" | "disable") => Promise<{ count: number }>;
};

/** camelCase / already-kebab entity key → kebab-case REST path segment. */
function toEndpoint(entityKey: string): string {
  return entityKey.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();
}

/** Serialize list filters to a query string; scalars only, arrays joined by comma. */
function buildQuery(filters?: Record<string, unknown>): string {
  if (!filters) return "";
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value === undefined || value === null || value === "") continue;
    if (Array.isArray(value)) {
      if (value.length) search.set(key, value.join(","));
    } else if (typeof value === "object") {
      continue;
    } else {
      search.set(key, String(value));
    }
  }
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}

/**
 * Build a REST-backed CRUD service for an entity.
 * `idPrefix` is accepted for call-site compatibility but unused (ids come from the API).
 */
export function createCrudService<T extends BaseEntity, TInput extends object = Partial<T>>(
  entityKey: string,
  _idPrefix?: string,
): CrudService<T, TInput> {
  const base = `/api/${toEndpoint(entityKey)}`;

  return {
    async list(filters) {
      const res = await apiRequest<T[]>(`${base}${buildQuery(filters)}`);
      const first = res.data ?? [];

      // If the caller asked for a specific page, or the endpoint isn't paginated,
      // return as-is. Otherwise the backend capped us at one page (e.g. 500 rows)
      // and dropped the rest — the table's client-side search/sort would then
      // operate on a silently truncated set (H-4). Follow the remaining pages.
      const askedForPage = !!filters && filters.page !== undefined;
      const pg = res.pagination;
      if (askedForPage || !pg || pg.totalPages <= 1) return first;

      const MAX_PAGES = 20; // safety cap — see the warning below if ever hit
      const lastPage = Math.min(pg.totalPages, MAX_PAGES);
      const all = [...first];
      for (let page = (pg.page ?? 1) + 1; page <= lastPage; page++) {
        const pageRes = await apiRequest<T[]>(`${base}${buildQuery({ ...filters, page, limit: pg.limit })}`);
        if (pageRes.data?.length) all.push(...pageRes.data);
      }
      if (pg.totalPages > MAX_PAGES) {
        console.warn(
          `[crud:${entityKey}] list truncated at ${MAX_PAGES} pages (${all.length} of ${pg.total} rows). ` +
            `This entity needs server-side pagination in its table.`,
        );
      }
      return all;
    },

    async getById(id) {
      const res = await apiRequest<T>(`${base}/${id}`);
      return res.data ?? null;
    },

    async create(data) {
      const res = await apiRequest<T>(base, {
        method: "POST",
        body: JSON.stringify(data),
      });
      return res.data as T;
    },

    async update(id, patch) {
      const res = await apiRequest<T>(`${base}/${id}`, {
        method: "PATCH",
        body: JSON.stringify(patch),
      });
      return res.data as T;
    },

    async remove(id) {
      await apiRequest<unknown>(`${base}/${id}`, { method: "DELETE" });
      return { id };
    },

    async archive(id) {
      const res = await apiRequest<T>(`${base}/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ archivedAt: new Date().toISOString() }),
      });
      return res.data as T;
    },

    async restore(id) {
      const res = await apiRequest<T>(`${base}/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ archivedAt: null, deletedAt: null }),
      });
      return res.data as T;
    },

    async duplicate(id) {
      const res = await apiRequest<T>(`${base}/${id}/duplicate`, { method: "POST" });
      return res.data as T;
    },

    async bulkAction(ids, action) {
      const res = await apiRequest<{ count: number }>(`${base}/bulk`, {
        method: "POST",
        body: JSON.stringify({ ids, action }),
      });
      return res.data ?? { count: ids.length };
    },
  };
}

/* ------------------------------------------------------------------ */
/* Pre-built service instances for every entity                        */
/* ------------------------------------------------------------------ */

export const employeeService = createCrudService<Employee>("employees", "e");
export const leaveService = createCrudService<LeaveRequest>("leave", "l");
export const expenseService = createCrudService<Expense>("expenses", "x");
export const assetService = createCrudService<Asset>("assets", "a");
export const jobService = createCrudService<Job>("jobs", "j");
export const jobTemplateService = createCrudService<JobTemplate>("jobTemplates", "jt");
export const announcementService = createCrudService<Announcement>("announcements", "an");
export const payrollService = createCrudService<PayrollRun>("payroll", "p");
export const documentService = createCrudService<Document>("documents", "d");
export const documentFolderService = createCrudService<DocumentFolder>("documentFolders", "df");
export const documentTemplateService = createCrudService<DocumentTemplate>("documentTemplates", "dt");
export const projectService = createCrudService<Project>("projects", "pr");
export const interviewService = createCrudService<Interview>("interviews", "iv");
export const interviewPanelService = createCrudService<InterviewPanel>("interviews/panels", "ip");
export const interviewTemplateService = createCrudService<InterviewTemplate>("interviews/templates", "it");
export const overtimeService = createCrudService<Overtime>("overtime", "ot");
export const benefitService = createCrudService<BenefitPlan>("benefits", "b");
export const wellnessService = createCrudService<WellnessProgram>("wellness", "w");
export const complianceService = createCrudService<CompliancePolicy>("compliance", "c");
export const complianceDocumentService = createCrudService<ComplianceDocument>("complianceDocuments", "cd");
export const complianceTrainingService = createCrudService<ComplianceTraining>("complianceTrainings", "ct");
export const employeeCertificationService = createCrudService<EmployeeCertification>("employeeCertifications", "ec");
export const auditFindingService = createCrudService<AuditFinding>("auditFindings", "af");
export const complianceReportService = createCrudService<ComplianceReport>("complianceReports", "cr");
export const performanceService = createCrudService<PerformanceReview>("performanceReviews", "pf");
export const biometricService = createCrudService<BiometricDevice>("biometric", "bd");
export const scheduleService = createCrudService<Schedule>("schedules", "sc");
export const shiftTemplateService = createCrudService<ShiftTemplate>("shiftTemplates", "stpl");
export const rosterService = createCrudService<Roster>("rosters", "ro");
export const disciplinaryService = createCrudService<DisciplinaryCase>("disciplinary", "dc");

export interface PerkRecord extends BaseEntity {
  name: string;
  value: string | null;
  description: string | null;
  tone: string;
  icon: string | null;
  isActive: boolean;
}
export const perkService = createCrudService<PerkRecord>("perks", "prk");

export interface DisciplinaryPolicyRecord extends BaseEntity {
  name: string;
  category: string | null;
  version: string | null;
  summary: string | null;
  steps: string[];
  lastUpdated?: string;
}
export const disciplinaryPolicyService = createCrudService<DisciplinaryPolicyRecord>("disciplinaryPolicies", "dp");
export const notificationService = createCrudService<Notification>("notifications", "n");
export const auditLogService = createCrudService<AuditLog>("auditLogs", "al");
export const successionService = createCrudService<SuccessionPlan>("succession", "sp");
export const workforceService = createCrudService<WorkforceScenario>("workforce", "wf");
export const recognitionService = createCrudService<Recognition>("recognition", "rc");
export const awardService = createCrudService<Award>("awards", "aw");
export const rewardItemService = createCrudService<RewardItem>("rewards/items", "ri");
export const rewardRedemptionService = createCrudService<RewardRedemption>("rewards/redemptions", "rr");
export const leaveEncashmentService = createCrudService<LeaveEncashment>("leaveEncashment", "le");
export const channelService = createCrudService<Channel>("channels", "ch");


// ─── Production-aligned services ───

export const userService = createCrudService<User>("employees", "e");
export const departmentService = createCrudService<Department>("departments", "d");
export const positionService = createCrudService<Position>("positions", "p");
export const roleService = createCrudService<Role>("roles", "r");
export const legalEntityService = createCrudService<LegalEntity>("legalEntities", "le");
export const currencyService = createCrudService<Currency>("currencies", "c");
export const countryService = createCrudService<Country>("countries", "co");
export const cityService = createCrudService<City>("cities", "ci");
export const attendanceService = createCrudService<Attendance>("attendance", "att");
export const attendanceRulesService = createCrudService<AttendanceRules>("attendanceRules", "ar");
export const scheduleAssignmentService = createCrudService<ScheduleAssignment>("scheduleAssignments", "sa");
export const publicHolidayService = createCrudService<PublicHoliday>("publicHolidays", "ph");
export const biometricRawAttendanceService = createCrudService<BiometricRawAttendance>("biometricRawAttendance", "bra");
export const biometricEnrolledUserService = createCrudService<BiometricEnrolledUser>("biometricEnrolledUsers", "beu");
export const deviceCommandService = createCrudService<DeviceCommand>("deviceCommands", "dc");
export const leaveTypeService = createCrudService<LeaveType>("leaveTypes", "lt");
export const leavePolicyService = createCrudService<LeavePolicy>("leavePolicies", "lp");
export const employeeLeaveBalanceService = createCrudService<EmployeeLeaveBalance>("employeeLeaveBalances", "elb");
export const salaryRevisionService = createCrudService<SalaryRevision>("salaryRevisions", "sr");
export const salaryAllowanceService = createCrudService<SalaryAllowance>("salaryAllowances", "sa");
export const expenseItemService = createCrudService<ExpenseItem>("expenseItems", "ei");
export const expensePolicyService = createCrudService<ExpensePolicy>("expensePolicies", "ep");
export const assetHistoryService = createCrudService<AssetHistory>("assetHistories", "ah");
export const jobApplicationService = createCrudService<JobApplication>("jobApplications", "ja");
export const offerService = createCrudService<Offer>("offers", "of");
export const performanceCycleService = createCrudService<PerformanceCycle>("performanceCycles", "pc");
export const performanceObjectiveService = createCrudService<PerformanceObjective, PerformanceObjectiveInput>("performanceObjectives", "po");
export const performanceTemplateService = createCrudService<PerformanceReviewTemplate>("performanceTemplates", "pt");
export const taskService = createCrudService<Task>("tasks", "t");
export const spaceService = createCrudService<Space>("spaces", "sp");
export const timeEntryService = createCrudService<TimeEntry>("timeEntries", "te");
export const wellnessChallengeService = createCrudService<WellnessChallenge>("wellnessChallenges", "wc");
export const wellnessGoalService = createCrudService<WellnessGoal>("wellnessGoals", "wg");
export const complianceRuleService = createCrudService<ComplianceRule>("complianceRules", "cr");
export const gdprRequestService = createCrudService<GdprRequest>("gdprRequests", "gr");
export const activityLogService = createCrudService<ActivityLog>("activityLogs", "al");
export const onboardingProcessService = createCrudService<OnboardingProcess>("onboardingProcesses", "op");
export const onboardingTaskService = createCrudService<OnboardingTask>("onboardingTasks", "ot");
export const offboardingProcessService = createCrudService<OffboardingProcess>("offboardingProcesses", "ofp");
export const offboardingTaskService = createCrudService<OffboardingTask>("offboardingTasks", "oft");
export const exitInterviewService = createCrudService<ExitInterview>("exitInterviews", "ei");
export const employeeDocumentService = createCrudService<EmployeeDocument>("employeeDocuments", "ed");
export const groupService = createCrudService<Group>("groups", "g");
export const groupMemberService = createCrudService<GroupMember>("groupMembers", "gm");
export const messageService = createCrudService<Message>("messages", "msg");
export const inAppNotificationService = createCrudService<InAppNotification>("inAppNotifications", "ian");
export const successionCandidateService = createCrudService<SuccessionCandidate>("successionCandidates", "sc");
export const talentProfileService = createCrudService<TalentProfile>("talentProfiles", "tp");
export const developmentPlanService = createCrudService<DevelopmentPlan>("developmentPlans", "dp");
export const headcountRequestService = createCrudService<HeadcountRequest>("headcountRequests", "hr");
export const pulseSurveyService = createCrudService<PulseSurvey>("pulseSurveys", "ps");
export const pulseSurveyResponseService = createCrudService<PulseSurveyResponse>("pulseSurveyResponses", "psr");
export const settingService = createCrudService<Setting>("settings", "set");
export const sessionService = createCrudService<Session>("sessions", "sess");
export const dashboardPanelConfigService = createCrudService<DashboardPanelConfig>("dashboardPanelConfigs", "dpc");
export const fieldPermissionService = createCrudService<FieldPermission>("fieldPermissions", "fp");
export const travelTripService = createCrudService<TravelTrip>("travelTrips", "tt");
export const corporateCardService = createCrudService<CorporateCard>("corporateCards", "cc");
export const skillService = createCrudService<Skill>("skills", "sk");
export const employeeSkillService = createCrudService<EmployeeSkill>("employeeSkills", "es");
export const benefitEnrollmentService = createCrudService<BenefitEnrollment>("benefitEnrollments", "be");
export const payrollComponentService = createCrudService<PayrollComponent>("payrollComponents", "pc");
export const salaryStructureService = createCrudService<SalaryStructure>("salaryStructures", "ss");
export const employeeCompensationService = createCrudService<EmployeeCompensation>("employeeCompensation", "ec");
export const taxSchemeService = createCrudService<TaxScheme>("taxSchemes", "ts");
export const oneOnOneService = createCrudService<OneOnOne>("oneOnOnes", "oo");
export const expenseCategoryService: CrudService<ExpenseCategory> = {
  list: async (filters) => {
    const res = await apiRequest<ExpenseCategory[]>(`/api/expenses/categories${buildQuery(filters)}`);
    return res.data ?? [];
  },
  getById: async (id) => {
    const res = await apiRequest<ExpenseCategory>(`/api/expenses/categories/${id}`);
    return res.data ?? null;
  },
  create: async (data) => {
    const res = await apiRequest<ExpenseCategory>("/api/expenses/categories", { method: "POST", body: JSON.stringify(data) });
    return res.data!;
  },
  update: async (id, patch) => {
    const res = await apiRequest<ExpenseCategory>(`/api/expenses/categories/${id}`, { method: "PATCH", body: JSON.stringify(patch) });
    return res.data!;
  },
  remove: async (id) => {
    const res = await apiRequest<ExpenseCategory>(`/api/expenses/categories/${id}`, { method: "DELETE" });
    return res.data ?? { id };
  },
  archive: async (id) => {
    const res = await apiRequest<ExpenseCategory>(`/api/expenses/categories/${id}`, { method: "DELETE" });
    return res.data!;
  },
  restore: async (id) => {
    const res = await apiRequest<ExpenseCategory>(`/api/expenses/categories/${id}`, { method: "PATCH", body: JSON.stringify({ deletedAt: null }) });
    return res.data!;
  },
  duplicate: async () => { throw new Error("Not implemented"); },
  bulkAction: async () => ({ count: 0 }),
};

/** Specialized status-update helper (for approve/reject/etc.). */
export async function updateStatus<T extends BaseEntity>(
  service: CrudService<T>,
  id: string,
  status: string,
): Promise<T> {
  return service.update(id, { status } as unknown as Partial<T>);
}

/** "Use template" — turns a template's shift slots into real Schedule rows. */
export async function applyShiftTemplate(id: string): Promise<{ createdCount: number; reusedCount: number; scheduleIds: string[] }> {
  const res = await apiRequest<{ createdCount: number; reusedCount: number; scheduleIds: string[] }>(
    `/api/shift-templates/${id}/apply`,
    { method: "POST" },
  );
  return res.data ?? { createdCount: 0, reusedCount: 0, scheduleIds: [] };
}

/** "Apply roster" — bulk-assigns every roster member to every roster shift. */
export async function applyRoster(id: string, startDate?: string): Promise<{ createdCount: number; skippedCount: number }> {
  const res = await apiRequest<{ createdCount: number; skippedCount: number }>(`/api/rosters/${id}/apply`, {
    method: "POST",
    body: JSON.stringify({ startDate }),
  });
  return res.data ?? { createdCount: 0, skippedCount: 0 };
}

/** "Publish" — stamps publishedAt on every staffed shift. */
export async function publishSchedules(): Promise<{ count: number }> {
  const res = await apiRequest<{ count: number }>(`/api/schedules/publish`, { method: "POST" });
  return res.data ?? { count: 0 };
}

/** "Use template" — creates a real Job from a JobTemplate's fields. */
export async function applyJobTemplate(id: string): Promise<{ jobId: string }> {
  const res = await apiRequest<{ jobId: string }>(`/api/job-templates/${id}/apply`, { method: "POST" });
  return res.data ?? { jobId: "" };
}
