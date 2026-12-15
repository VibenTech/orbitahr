/**
 * Which records the API can duplicate or archive. The row menu only offers what
 * works; tenant-web's row-action-support.test.ts checks these against the routes.
 */

/** Entities with a `POST /:id/duplicate` route. */
export const DUPLICABLE_ENTITIES: ReadonlySet<string> = new Set([
  "announcements", "assets", "auditFindings", "compliance", "complianceTrainings", "documents",
  "employeeCertifications", "employees", "leavePolicies", "performanceCycles", "performanceReviews",
  "pulseSurveys", "succession", "workforce",
]);

/** Entities whose `PATCH /:id` ignores `archivedAt`, so archiving would do nothing. */
export const NOT_ARCHIVABLE_ENTITIES: ReadonlySet<string> = new Set([
  "assets", "employeeCompensation", "offboardingProcesses", "onboardingProcesses", "payroll",
]);
