/**
 * CRUD Dispatcher — bridges the action registry/modal system to the service layer.
 * Called by ModalHost when an action has `crudEntity` set.
 * Performs the CRUD operation and invalidates the TanStack Query cache so all
 * components using `useEmployees()` etc. refetch and show the new data instantly.
 */
import { type QueryClient } from "@tanstack/react-query";
import {
  employeeService, leaveService, expenseService, assetService,
  jobService, jobTemplateService, announcementService, payrollService, documentService,
  documentFolderService, documentTemplateService,
  projectService, interviewService, interviewPanelService, interviewTemplateService, overtimeService, benefitService, benefitEnrollmentService, perkService, disciplinaryPolicyService,
  wellnessService, complianceService, performanceService, biometricService,
  scheduleService, shiftTemplateService, rosterService, disciplinaryService, notificationService,
  successionService, workforceService, recognitionService, leaveEncashmentService,
  channelService, awardService, rewardItemService, rewardRedemptionService,
  userService, departmentService, positionService, roleService, legalEntityService, currencyService,
  countryService, cityService,
  attendanceService, scheduleAssignmentService, publicHolidayService,
  leaveTypeService, leavePolicyService, employeeLeaveBalanceService,
  salaryRevisionService, salaryAllowanceService,
  payrollComponentService, salaryStructureService, employeeCompensationService, taxSchemeService,
  expenseItemService, expensePolicyService, expenseCategoryService,
  assetHistoryService,
  jobApplicationService, offerService,
  performanceCycleService, performanceObjectiveService, performanceTemplateService,
  taskService, spaceService, timeEntryService,
  wellnessChallengeService, wellnessGoalService,
  complianceRuleService, gdprRequestService, activityLogService,
  complianceDocumentService, complianceTrainingService, employeeCertificationService,
  auditFindingService, complianceReportService,
  onboardingProcessService, onboardingTaskService, offboardingProcessService, offboardingTaskService, exitInterviewService, employeeDocumentService,
  groupService, messageService, inAppNotificationService,
  successionCandidateService,
  pulseSurveyService, pulseSurveyResponseService,
  settingService, sessionService, dashboardPanelConfigService, fieldPermissionService,
  travelTripService, corporateCardService,
  skillService, employeeSkillService,
  headcountRequestService,
  oneOnOneService,
} from "./crud";
import type { BaseEntity } from "@/types";
import type { CrudService } from "./crud";

const ENTITY_SERVICES: Record<string, { service: Omit<CrudService<BaseEntity>, "create" | "update"> & { create(data: Record<string, unknown>): Promise<BaseEntity>; update(id: string, data: Record<string, unknown>): Promise<BaseEntity> }; queryKey: string }> = {
  employees: { service: employeeService, queryKey: "employees" },
  leave: { service: leaveService, queryKey: "leave" },
  expenses: { service: expenseService, queryKey: "expenses" },
  assets: { service: assetService, queryKey: "assets" },
  jobs: { service: jobService, queryKey: "jobs" },
  jobTemplates: { service: jobTemplateService, queryKey: "jobTemplates" },
  announcements: { service: announcementService, queryKey: "announcements" },
  payroll: { service: payrollService, queryKey: "payroll" },
  payrollComponents: { service: payrollComponentService, queryKey: "payrollComponents" },
  salaryStructures: { service: salaryStructureService, queryKey: "salaryStructures" },
  employeeCompensation: { service: employeeCompensationService, queryKey: "employeeCompensation" },
  taxSchemes: { service: taxSchemeService, queryKey: "taxSchemes" },
  documents: { service: documentService, queryKey: "documents" },
  documentFolders: { service: documentFolderService, queryKey: "documentFolders" },
  documentTemplates: { service: documentTemplateService, queryKey: "documentTemplates" },
  projects: { service: projectService, queryKey: "projects" },
  interviews: { service: interviewService, queryKey: "interviews" },
  interviewPanels: { service: interviewPanelService, queryKey: "interviewPanels" },
  interviewTemplates: { service: interviewTemplateService, queryKey: "interviewTemplates" },
  overtime: { service: overtimeService, queryKey: "overtime" },
  benefits: { service: benefitService, queryKey: "benefits" },
  benefitEnrollments: { service: benefitEnrollmentService, queryKey: "benefitEnrollments" },
  wellness: { service: wellnessService, queryKey: "wellness" },
  compliance: { service: complianceService, queryKey: "compliance" },
  complianceDocuments: { service: complianceDocumentService, queryKey: "complianceDocuments" },
  complianceTrainings: { service: complianceTrainingService, queryKey: "complianceTrainings" },
  employeeCertifications: { service: employeeCertificationService, queryKey: "employeeCertifications" },
  auditFindings: { service: auditFindingService, queryKey: "auditFindings" },
  complianceReports: { service: complianceReportService, queryKey: "complianceReports" },
  performanceReviews: { service: performanceService, queryKey: "performanceReviews" },
  biometric: { service: biometricService, queryKey: "biometric" },
  schedules: { service: scheduleService, queryKey: "schedules" },
  shiftTemplates: { service: shiftTemplateService, queryKey: "shiftTemplates" },
  rosters: { service: rosterService, queryKey: "rosters" },
  disciplinary: { service: disciplinaryService, queryKey: "disciplinary" },
  perks: { service: perkService, queryKey: "perks" },
  disciplinaryPolicies: { service: disciplinaryPolicyService, queryKey: "disciplinaryPolicies" },
  notifications: { service: notificationService, queryKey: "notifications" },
  succession: { service: successionService, queryKey: "succession" },
  workforce: { service: workforceService, queryKey: "workforce" },
  recognition: { service: recognitionService, queryKey: "recognition" },
  "leave-encashment": { service: leaveEncashmentService, queryKey: "leave-encashment" },
  channels: { service: channelService, queryKey: "channels" },
  awards: { service: awardService, queryKey: "awards" },
  "rewards/items": { service: rewardItemService, queryKey: "rewards/items" },
  "rewards/redemptions": { service: rewardRedemptionService, queryKey: "rewards/redemptions" },
  // Production-aligned entities
  users: { service: userService, queryKey: "users" },
  departments: { service: departmentService, queryKey: "departments" },
  positions: { service: positionService, queryKey: "positions" },
  roles: { service: roleService, queryKey: "roles" },
  legalEntities: { service: legalEntityService, queryKey: "legalEntities" },
  currencies: { service: currencyService, queryKey: "currencies" },
  countries: { service: countryService, queryKey: "countries" },
  cities: { service: cityService, queryKey: "cities" },
  attendance: { service: attendanceService, queryKey: "attendance" },
  scheduleAssignments: { service: scheduleAssignmentService, queryKey: "scheduleAssignments" },
  publicHolidays: { service: publicHolidayService, queryKey: "publicHolidays" },
  leaveTypes: { service: leaveTypeService, queryKey: "leaveTypes" },
  leavePolicies: { service: leavePolicyService, queryKey: "leavePolicies" },
  employeeLeaveBalances: { service: employeeLeaveBalanceService, queryKey: "employeeLeaveBalances" },
  salaryRevisions: { service: salaryRevisionService, queryKey: "salaryRevisions" },
  salaryAllowances: { service: salaryAllowanceService, queryKey: "salaryAllowances" },
  expenseItems: { service: expenseItemService, queryKey: "expenseItems" },
  expenseCategories: { service: expenseCategoryService, queryKey: "expense-categories" },
  expensePolicies: { service: expensePolicyService, queryKey: "expensePolicies" },
  assetHistories: { service: assetHistoryService, queryKey: "assetHistories" },
  jobApplications: { service: jobApplicationService, queryKey: "jobApplications" },
  offers: { service: offerService, queryKey: "offers" },
  performanceCycles: { service: performanceCycleService, queryKey: "performanceCycles" },
  performanceObjectives: { service: performanceObjectiveService, queryKey: "performanceObjectives" },
  performanceTemplates: { service: performanceTemplateService, queryKey: "performanceTemplates" },
  tasks: { service: taskService, queryKey: "tasks" },
  spaces: { service: spaceService, queryKey: "spaces" },
  timeEntries: { service: timeEntryService, queryKey: "timeEntries" },
  wellnessChallenges: { service: wellnessChallengeService, queryKey: "wellnessChallenges" },
  wellnessGoals: { service: wellnessGoalService, queryKey: "wellnessGoals" },
  complianceRules: { service: complianceRuleService, queryKey: "complianceRules" },
  gdprRequests: { service: gdprRequestService, queryKey: "gdprRequests" },
  activityLogs: { service: activityLogService, queryKey: "activityLogs" },
  onboardingProcesses: { service: onboardingProcessService, queryKey: "onboardingProcesses" },
  onboardingTasks: { service: onboardingTaskService, queryKey: "onboardingTasks" },
  offboardingProcesses: { service: offboardingProcessService, queryKey: "offboardingProcesses" },
  offboardingTasks: { service: offboardingTaskService, queryKey: "offboardingTasks" },
  exitInterviews: { service: exitInterviewService, queryKey: "exitInterviews" },
  employeeDocuments: { service: employeeDocumentService, queryKey: "employeeDocuments" },
  groups: { service: groupService, queryKey: "groups" },
  messages: { service: messageService, queryKey: "messages" },
  inAppNotifications: { service: inAppNotificationService, queryKey: "inAppNotifications" },
  successionCandidates: { service: successionCandidateService, queryKey: "successionCandidates" },
  pulseSurveys: { service: pulseSurveyService, queryKey: "pulseSurveys" },
  pulseSurveyResponses: { service: pulseSurveyResponseService, queryKey: "pulseSurveyResponses" },
  settings: { service: settingService, queryKey: "settings" },
  sessions: { service: sessionService, queryKey: "sessions" },
  dashboardPanelConfigs: { service: dashboardPanelConfigService, queryKey: "dashboardPanelConfigs" },
  fieldPermissions: { service: fieldPermissionService, queryKey: "fieldPermissions" },
  travelTrips: { service: travelTripService, queryKey: "travelTrips" },
  corporateCards: { service: corporateCardService, queryKey: "corporateCards" },
  skills: { service: skillService, queryKey: "skills" },
  employeeSkills: { service: employeeSkillService, queryKey: "employeeSkills" },
  headcountRequests: { service: headcountRequestService, queryKey: "headcountRequests" },
  oneOnOnes: { service: oneOnOneService, queryKey: "oneOnOnes" },
};

/** Get the query client lazily — avoids hooks rules issues */
function getQueryClient() {
  // The QueryClient is set in the provider. We can access it via the window-level
  // query client that TanStack Query exposes, or via a singleton.
  // Since we're in a client component context, we use a module-level reference.
  return window.__orbitaQueryClient;
}

/** Set the query client reference (called from QueryProvider) */
export function setQueryClient(client: QueryClient) {
  window.__orbitaQueryClient = client;
}

/** Wipes the entire query cache — call after a workspace switch so every list/dashboard refetches scoped to the new workspace instead of showing stale data from the old one. */
export function clearAllQueries(): void {
  const qc = getQueryClient();
  if (qc) qc.clear();
}

/** Map form values to entity shape using optional fieldMap */
function mapValues(values: Record<string, unknown>, fieldMap?: Record<string, string>): Record<string, unknown> {
  if (!fieldMap) return values;
  const mapped: Record<string, unknown> = {};
  for (const [formKey, value] of Object.entries(values)) {
    const entityKey = fieldMap[formKey] ?? formKey;
    mapped[entityKey] = value;
  }
  return mapped;
}

/** Fetch a single entity record by ID — used to prefill edit forms */
export async function fetchEntityById(entity: string, id: string): Promise<Record<string, unknown> | null> {
  const config = ENTITY_SERVICES[entity];
  if (!config) throw new Error(`Unknown entity: ${entity}`);
  const record = await config.service.getById(id);
  return record ? { ...record } : null;
}

/** Helper to invalidate primary query key plus entity-specific dependent query keys */
function invalidateEntityQueries(qc: QueryClient | undefined, entity: string, primaryQueryKey: string) {
  if (!qc) return;
  qc.invalidateQueries({ queryKey: [primaryQueryKey] });
  qc.invalidateQueries({ queryKey: [`${primaryQueryKey}-stats`] }); // the page's summary cards, where it has them
  if (entity === "recognition") qc.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith("recognition-") });
  if (entity === "onboardingProcesses") {
    qc.invalidateQueries({ queryKey: ["onboarding"] });
    qc.invalidateQueries({ queryKey: ["employees"] });
  }
  // Starting, completing or cancelling an exit also changes the employee's status.
  if (entity === "offboardingProcesses") qc.invalidateQueries({ queryKey: ["employees"] });
  if (entity === "benefitEnrollments") qc.invalidateQueries({ queryKey: ["benefits"] }); // plans show how many are enrolled
  if (entity === "leavePolicies") qc.invalidateQueries({ queryKey: ["leaveTypes"] }); // each type card shows its active policy
  // Cycle completion and the 9-box averages are worked out from the reviews.
  if (entity === "performanceReviews") {
    qc.invalidateQueries({ queryKey: ["performanceCycles"] });
    qc.invalidateQueries({ queryKey: ["performanceCalibration"] });
  }
  if (entity === "announcements") qc.invalidateQueries({ queryKey: ["announcement-analytics"] });
  if (entity === "assets") {
    qc.invalidateQueries({ queryKey: ["asset-stats"] });
    qc.invalidateQueries({ queryKey: ["asset-assignments"] });
    qc.invalidateQueries({ queryKey: ["asset-maintenance"] });
  }
}

/** Perform a CRUD action on an entity, then invalidate the query cache */
export async function performCrudAction(
  entity: string,
  mode: "create" | "update",
  editId: string | undefined,
  values: Record<string, unknown>,
  fieldMap?: Record<string, string>,
): Promise<BaseEntity> {
  const config = ENTITY_SERVICES[entity];
  if (!config) throw new Error(`Unknown entity: ${entity}`);

  const mapped = mapValues(values, fieldMap);
  let result: BaseEntity;

  if (mode === "update" && editId) {
    result = await config.service.update(editId, mapped);
  } else {
    // A blank optional field is "not given". Sent as "" it fails the API's
    // date/number checks. On update "" still goes through: it clears the value.
    result = await config.service.create(
      Object.fromEntries(Object.entries(mapped).filter(([, value]) => value !== "")),
    );
  }

  // Invalidate the query cache so all components refetch
  const qc = getQueryClient();
  invalidateEntityQueries(qc, entity, config.queryKey);

  return result;
}

/** Delete an entity by ID (soft delete) + invalidate cache */
export async function performDelete(entity: string, id: string): Promise<void> {
  const config = ENTITY_SERVICES[entity];
  if (!config) throw new Error(`Unknown entity: ${entity}`);
  await config.service.remove(id);
  const qc = getQueryClient();
  invalidateEntityQueries(qc, entity, config.queryKey);
}

/** Archive an entity + invalidate cache */
export async function performArchive(entity: string, id: string): Promise<void> {
  const config = ENTITY_SERVICES[entity];
  if (!config) throw new Error(`Unknown entity: ${entity}`);
  await config.service.archive(id);
  const qc = getQueryClient();
  invalidateEntityQueries(qc, entity, config.queryKey);
}

/** Restore an entity + invalidate cache */
export async function performRestore(entity: string, id: string): Promise<void> {
  const config = ENTITY_SERVICES[entity];
  if (!config) throw new Error(`Unknown entity: ${entity}`);
  await config.service.restore(id);
  const qc = getQueryClient();
  invalidateEntityQueries(qc, entity, config.queryKey);
}

/** Duplicate an entity + invalidate cache */
export async function performDuplicate(entity: string, id: string): Promise<void> {
  const config = ENTITY_SERVICES[entity];
  if (!config) throw new Error(`Unknown entity: ${entity}`);
  await config.service.duplicate(id);
  const qc = getQueryClient();
  invalidateEntityQueries(qc, entity, config.queryKey);
}

/** Update status (approve/reject/etc.) + invalidate cache */
export async function performStatusChange(entity: string, id: string, status: string): Promise<void> {
  const config = ENTITY_SERVICES[entity];
  if (!config) throw new Error(`Unknown entity: ${entity}`);
  await config.service.update(id, { status });
  const qc = getQueryClient();
  invalidateEntityQueries(qc, entity, config.queryKey);
}

/** Bulk delete + invalidate cache */
export async function performBulkDelete(entity: string, ids: string[]): Promise<void> {
  const config = ENTITY_SERVICES[entity];
  if (!config) throw new Error(`Unknown entity: ${entity}`);
  await config.service.bulkAction(ids, "delete");
  const qc = getQueryClient();
  invalidateEntityQueries(qc, entity, config.queryKey);
}

/** Get the entity name for a given action ID */
export function getEntityForAction(actionId: string): string | undefined {
  const map: Record<string, string> = {
    "create-employee": "employees",
    "create-leave": "leave",
    "create-expense": "expenses",
    "create-asset": "assets",
    "assign-asset": "assets",
    "create-job": "jobs",
    "create-announcement": "announcements",
    "create-payroll-run": "payroll",
    "create-employee-compensation": "employeeCompensation",
    "create-payroll-component": "payrollComponents",
    "create-salary-structure": "salaryStructures",
    "upload-document": "documents",
    "create-encashment": "leave-encashment",
    "create-leave-type": "leaveTypes",
    "create-leave-policy": "leavePolicies",
    "create-interview": "interviews",
    "create-interview-panel": "interviewPanels",
    "create-interview-template": "interviewTemplates",
    "create-overtime": "overtime",
    "create-project": "projects",
    "create-shift": "schedules",
    "create-wellness": "wellness",
    "create-policy": "compliance",
    "create-review": "performance",
    "create-biometric-device": "biometric",
    "create-benefit-plan": "benefits",
    "enroll-benefit": "benefitEnrollments",
    "create-succession-plan": "succession",
    "create-workforce-scenario": "workforce",
    "create-survey": "pulseSurveys",
    "create-incident": "disciplinary",
    "create-offboarding": "offboardingProcesses",
    "initiate-onboarding": "onboardingProcesses",
    "create-kudos": "recognition",
    "create-award": "awards",
  };
  return map[actionId];
}
