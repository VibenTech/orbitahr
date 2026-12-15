/**
 * Shared entity types for OrbitaHR
 * ALIGNED WITH PRODUCTION SCHEMA (prisma/schema-production.prisma)
 * All entities extend BaseEntity with soft-delete support
 * Field names match production schema (userId, not employeeId; Payroll, not PayrollRun)
 */

export type BaseEntity = {
  id: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
};

// ─── Enums (matching production schema) ───

export type EmploymentType = "FULL_TIME" | "PART_TIME" | "CONTRACTOR" | "INTERN";
export type JobType = "ONSITE" | "REMOTE" | "HYBRID";
export type AttendanceStatus = "PRESENT" | "LATE" | "ABSENT" | "HALF_DAY" | "ON_LEAVE";
export type AttendanceSource = "WEB" | "BIOMETRIC" | "MOBILE" | "MANUAL";
export type ApprovalStatus = "PENDING" | "APPROVED" | "REJECTED";
export type LeaveStatus = "pending" | "pending_manager" | "pending_hr" | "approved" | "rejected" | "cancelled";
export type ExpenseStatus = "DRAFT" | "SUBMITTED" | "APPROVED" | "REJECTED" | "PAID";
export type AssetStatus = "ASSIGNED" | "AVAILABLE" | "IN_REPAIR" | "RETIRED";
export type AssetCondition = "NEW" | "EXCELLENT" | "GOOD" | "FAIR" | "POOR";
export type JobStatus = "open" | "on-hold" | "filled" | "closed";
export type JobTypeEnum = "FULL_TIME" | "PART_TIME" | "CONTRACT" | "INTERN";
export type ApplicationStatus = "APPLIED" | "SCREENING" | "INTERVIEW" | "OFFER" | "HIRED" | "REJECTED";
export type InterviewType = "SCREENING" | "TECHNICAL" | "SYSTEM_DESIGN" | "CULTURAL" | "PANEL";
export type InterviewStatus = "SCHEDULED" | "COMPLETED" | "CANCELLED" | "NO_SHOW";
export type InterviewRecommendation = "STRONG_HIRE" | "HIRE" | "NO_HIRE" | "STRONG_NO_HIRE";
export type ProjectStatus = "ON_TRACK" | "AT_RISK" | "DELAYED" | "DONE";
export type TaskStatus = "TODO" | "IN_PROGRESS" | "IN_REVIEW" | "COMPLETED" | "CANCELLED";
export type TaskPriority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";
export type PayrollStatus = "PENDING" | "PROCESSED" | "PAID";
export type AnnouncementCategory = "news" | "policy" | "event" | "benefit" | "alert";
export type PerformanceCycleStatus = "DRAFT" | "ACTIVE" | "CLOSED";
export type PerformanceCycleType = "QUARTERLY" | "ANNUAL" | "MID_YEAR" | "CUSTOM";
export type ReviewType = "SELF" | "MANAGER" | "PEER" | "THREE_SIXTY";
export type ReviewStatus = "NOT_STARTED" | "IN_PROGRESS" | "SUBMITTED" | "COMPLETED";
export type PerformanceConfidence = "LOW" | "MEDIUM" | "HIGH";
export type PerformanceObjectiveStatus = "ON_TRACK" | "AT_RISK" | "OFF_TRACK" | "COMPLETED";
export type PerformanceBoxRating = "LOW" | "CORE" | "HIGH";
export type DisciplinaryType = "VERBAL_WARNING" | "WRITTEN_WARNING" | "FINAL_WARNING" | "SUSPENSION" | "PIP" | "TERMINATION";
export type DisciplinaryStatus = "ACTIVE" | "RESOLVED" | "APPEALED" | "WITHDRAWN";
export type OnboardingStatus = "PENDING" | "IN_PROGRESS" | "COMPLETED";
export type OffboardingStatus = "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
export type OffboardingReason = "RESIGNATION" | "TERMINATION" | "CONTRACT_END" | "RETIREMENT";
export type DeviceStatus = "ONLINE" | "OFFLINE" | "MAINTENANCE";
export type CommandStatus = "PENDING" | "SENT" | "ACKNOWLEDGED" | "FAILED";
export type BadgeType = "ABOVE_AND_BEYOND" | "GREAT_IDEA" | "TEAM_PLAYER" | "GOAL_CRUSHER" | "HELPING_HAND";
export type SuccessionReadiness = "READY_NOW" | "READY_WITHIN_1_YEAR" | "READY_WITHIN_2_YEARS" | "DEVELOPING";

// ─── Core Models (aligned with production schema) ───

export type User = BaseEntity & {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  name: string; // computed: firstName + lastName
  roleId?: string;
  avatar?: string;
  avatarUrl?: string;
  phone?: string;
  address?: string;
  city?: string;
  country?: string;
  dateOfBirth?: string;
  hireDate: string;
  probationEndDate?: string;
  contractEndDate?: string;
  isActive: boolean;
  isOnboarded: boolean;
  departmentId?: string;
  managerId?: string;
  positionId?: string;
  employmentType: EmploymentType;
  jobType?: JobType;
  workingHours?: number;
  currency: string;
  currencyId?: string;
  basicSalary?: number;
  salary?: number;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  emergencyContactRelation?: string;
  bankAccountNumber?: string;
  bankName?: string;
  bankBranchCode?: string;
  biometricId?: string;
  legalEntityId?: string;
  department?: string; // denormalized
  role?: string; // denormalized
  status?: string; // denormalized for frontend compat
  location?: string;
  startDate?: string; // alias for hireDate
  birthday?: string;
  bio?: string;
  linkedinUrl?: string;
  githubUrl?: string;
  websiteUrl?: string;
};

export type Department = BaseEntity & {
  name: string;
  description?: string | null;
  headEmployeeId?: string | null;
  head?: string | null;
  parentId?: string | null;
  parent?: string | null;
  employeeCount?: number;
};

export type Position = BaseEntity & {
  name: string;
  description?: string | null;
  employeeCount?: number;
};

export type Role = BaseEntity & {
  name: string;
  label: string;
  isSystem: boolean;
  isSuperAdmin: boolean;
  version: number;
};

export type LegalEntity = BaseEntity & {
  name: string;
  country: string;
  currency: string;
  taxId: string;
  registrationNumber: string;
  address?: string;
};

export type Currency = BaseEntity & {
  code: string;
  name: string;
  symbol: string;
  exchangeRate: number;
  isBase: boolean;
  isEnabled: boolean;
};

export type Country = BaseEntity & {
  code: string;
  name: string;
  phoneCode: string;
};

export type City = BaseEntity & {
  name: string;
  countryId: string;
  countryCode: string;
};

// ─── Attendance ───

export type Attendance = BaseEntity & {
  /** Aliased to employeeId by the API row mapper. */
  userId: string;
  employeeId: string;
  employeeName: string;
  department: string;
  date: string;
  checkIn?: string | null;
  checkOut?: string | null;
  breakMinutes: number;
  status: AttendanceStatus;
  notes?: string | null;
  isLate: boolean;
  isEarly: boolean;
  isHalfDay: boolean;
  isOvertime: boolean;
  isWeekend: boolean;
  isHoliday: boolean;
  isRemote: boolean;
  approvalStatus: ApprovalStatus;
  totalHours?: number;
  regularHours?: number;
  overtimeHours?: number;
  lateMinutes?: number;
  earlyMinutes?: number;
  source: AttendanceSource;
};

/** The workspace clock-in rules — mirrors AttendancePolicyRow from tenant-api's attendanceService. */
export type AttendancePolicy = {
  id: string;
  workspaceId: string | null;
  name: string;
  description: string | null;
  standardCheckIn: string;
  standardCheckOut: string;
  flexibleTimings: boolean;
  graceLateMinutes: number;
  graceEarlyLeaveMinutes: number;
  fullDayHours: number;
  halfDayUnderHours: number;
  autoCheckoutAfterHours: number | null;
  accessWindowStart: string | null;
  accessWindowEnd: string | null;
  autoAbsentHours: number | null;
  workingDays: string;
  allowWeekendWork: boolean;
  allowHolidayWork: boolean;
  remoteWorkAllowed: boolean;
  standardBreakMinutes: number;
  overtimeTriggerHours: number;
  overtimeMultiplier: number;
  allowedSources: AttendanceSource[];
  requireGeofence: boolean;
  geofenceRadiusM: number | null;
  officeLatitude: number | null;
  officeLongitude: number | null;
  weekendDays: string;
  lateNotifications: boolean;
  overtimeAlerts: boolean;
  autoCheckoutEnabled: boolean;
  autoCheckoutTime: string | null;
  isActive: boolean;
  updatedAt: string;
};

export type AttendanceRules = BaseEntity & {
  name: string;
  graceMinutes: number;
  lateThreshold: number;
  earlyLeaveThreshold: number;
  overtimeThreshold: number;
  autoApprove: boolean;
  rules?: unknown;
};

export type ScheduleAssignment = BaseEntity & {
  scheduleId: string;
  scheduleName: string;
  startTime: string;
  endTime: string;
  color: string;
  employeeId: string;
  employeeName: string;
  startDate: string;
  endDate?: string | null;
};

export type PublicHoliday = BaseEntity & {
  name: string;
  date: string;
  region?: string;
  type: string;
};

// ─── Biometric ───

export type BiometricDevice = BaseEntity & {
  name: string;
  serialNumber: string;
  model: string | null;
  type: string;
  status: DeviceStatus;
  ipAddress: string | null;
  officeId: string | null;
  officeName: string | null;
  lastSyncAt: string | null;
  enrolledCount: number;
};

export type BiometricRawAttendance = BaseEntity & {
  attendanceId?: string;
  userId?: string;
  biometricDeviceId?: string;
  punchType: string;
  punchTime: string;
  verifyMode: string;
  rawLogId?: string;
  punchState: string;
  syncedAt: string;
};

export type BiometricEnrolledUser = BaseEntity & {
  biometricDeviceId: string;
  biometricUserId: string;
  userId?: string;
};

export type DeviceCommand = BaseEntity & {
  biometricDeviceId: string;
  command: string;
  payload?: unknown;
  status: CommandStatus;
  response?: unknown;
  sentAt?: string;
  acknowledgedAt?: string;
};

// ─── Leave ───

export type LeaveTypePolicySummary = {
  name: string;
  accrualBasis: string;
  accrualRate: number | null;
  carryOverLimit: number | null;
  waitingPeriodMonths: number;
  requiresApproval: boolean;
  paidPercent: number;
};

export type LeaveType = BaseEntity & {
  name: string;
  code: string;
  color: string;
  icon?: string | null;
  isPaid: boolean;
  isEncashable: boolean;
  isActive: boolean;
  sortOrder: number;
  policy: LeaveTypePolicySummary | null;
};

export type AccrualBasis = "MONTHLY" | "UPFRONT" | "ON_REQUEST" | "PER_EVENT";

export type LeavePolicy = BaseEntity & {
  workspaceId: string | null;
  /** "tenant" = applies tenant-wide; "workspace" = scoped to the caller's workspace. */
  scope: "tenant" | "workspace";
  leaveTypeId: string;
  leaveTypeName: string;
  leaveTypeCode: string;
  leaveTypeColor: string;
  name: string;
  description?: string | null;
  accrualBasis: AccrualBasis;
  accrualRate: number | null;
  maxBalance: number | null;
  carryOverLimit: number | null;
  carryOverExpiryMonths: number | null;
  paidPercent: number;
  waitingPeriodMonths: number;
  requiresApproval: boolean;
  advanceNoticeDays: number | null;
  documentRequiredAfterDays: number | null;
  maxDaysPerRequest: number | null;
  maxConcurrentOnLeave: number | null;
  appliesToAll: boolean;
  employmentTypes: string[];
  minTenureMonths: number;
  departmentIds: string[];
  isActive: boolean;
  effectiveFrom: string;
  effectiveTo?: string | null;
};

export type LeaveRequest = BaseEntity & {
  employeeId: string;
  employeeName: string;
  leaveTypeId: string;
  /** Leave type display name (denormalized). */
  type: string;
  color: string;
  isPaid: boolean;
  startDate: string;
  endDate: string;
  days: number;
  halfDay: boolean;
  reason?: string | null;
  /** Supporting document (doctor's note etc.) — required by policies that set documentRequiredAfterDays. */
  documentUrl?: string | null;
  status: LeaveStatus;
  appliedDate: string;
};

export type EmployeeLeaveBalance = BaseEntity & {
  employeeId: string;
  employeeName: string;
  department: string;
  leaveTypeId: string;
  leaveTypeName: string;
  color: string;
  year: number;
  allocated: number;
  used: number;
  carryOver: number;
  remaining: number;
};

export type LeaveEncashment = BaseEntity & {
  employeeId: string;
  employeeName: string;
  departmentId: string | null;
  leaveTypeId: string;
  leaveType: string;
  leaveTypeColor: string;
  days: number;
  /** Major currency units (e.g. dollars). */
  ratePerDay: number;
  /** Major currency units (e.g. dollars). */
  amount: number;
  /** The employee's pay currency; null = the workspace's base currency. */
  currencySymbol: string | null;
  notes?: string | null;
  rejectionReason?: string | null;
  status: "pending" | "approved" | "rejected";
  requestedDate: string;
};

// ─── Payroll ───

export type Payroll = BaseEntity & {
  userId: string;
  month: number;
  year: number;
  baseSalary: number;
  allowances: number;
  deductions: number;
  netSalary: number;
  status: PayrollStatus;
  currency: string;
  payDate?: string;
  processedAt?: string;
  payslipUrl?: string;
  // Frontend compat
  period?: string;
  type?: string;
  employees?: number;
  gross?: number;
  net?: number;
  runDate?: string;
};

export type SalaryRevision = BaseEntity & {
  employeeId: string;
  employeeName: string;
  /** Major currency units (e.g. dollars). */
  salary: number;
  currency: string | null;
  currencySymbol?: string | null;
  effectiveDate: string;
  reason?: string | null;
  changePercent?: number | null;
  status: string;
  notes?: string | null;
};

export type SalaryAllowance = BaseEntity & {
  userId: string;
  name: string;
  amount: number;
  type: string;
  isTaxable: boolean;
  isRecurring: boolean;
};

// ─── Expenses ───

export type ExpenseClaim = BaseEntity & {
  userId: string;
  title: string;
  description?: string;
  totalAmount: number;
  currency: string;
  status: ExpenseStatus;
  submittedAt?: string;
  reviewedById?: string;
  reviewedAt?: string;
  reviewNotes?: string;
  paidAt?: string;
  travelTripId?: string;
  // Frontend compat
  employeeName?: string;
  category?: string;
  amount?: number;
  date?: string;
  merchant?: string;
  hasReceipt?: boolean;
  approver?: string;
  project?: string;
};

export type ExpenseItem = BaseEntity & {
  claimId: string;
  description: string;
  amount: number;
  date: string;
  category: string;
  receiptUrl?: string;
  notes?: string;
};

export type ExpensePolicy = BaseEntity & {
  name: string;
  category: string;
  limit: number;
  currency: string;
  requiresReceipt: boolean;
  approvalRequired: boolean;
};

// ─── Assets ───

export type Asset = BaseEntity & {
  assetTag: string;
  name: string;
  description?: string;
  category: string;
  serialNumber?: string;
  purchaseDate?: string;
  purchasePrice?: number;
  currentValue?: number;
  condition: AssetCondition;
  status: AssetStatus;
  location?: string;
  notes?: string;
  assignedToId?: string;
  assignedAt?: string;
  assignedById?: string;
  expectedReturnDate?: string;
  // Frontend compat
  tag?: string;
  serial?: string;
  assignedTo?: string | null;
  value?: number;
  purchaseCost?: number;
  purchaseDateStr?: string;
  vendor?: string;
};

export type AssetHistory = BaseEntity & {
  assetId: string;
  assignedToId?: string;
  assignedById?: string;
  assignedAt: string;
  returnedAt?: string;
  condition?: string;
  notes?: string;
};

// ─── Jobs & Recruitment ───

export type Job = BaseEntity & {
  title: string;
  description?: string | null;
  departmentId?: string | null;
  department?: string | null;
  location?: string;
  type: JobTypeEnum;
  level?: string;
  experienceLevel?: string;
  salaryMin?: number;
  salaryMax?: number;
  status: JobStatus;
  postedDate?: string;
  deadline?: string | null;
  isRemote: boolean;
  hiringManagerId?: string | null;
  createdById?: string;
  openings?: number;
  skills?: string[];
  hiringManager?: string | null;
  applicants?: number;
};

export type JobApplication = BaseEntity & {
  jobId: string;
  jobTitle?: string;
  candidateName: string;
  candidateEmail?: string;
  candidatePhone?: string;
  source?: string | null;
  resumeUrl?: string;
  coverLetter?: string;
  stage: ApplicationStatus;
  score?: number | null;
  rating?: number;
  notes?: string;
  rejectionReason?: string;
  appliedDate: string;
  hiredAt?: string | null;
  rejectedAt?: string | null;
};

export type JobTemplate = BaseEntity & {
  title: string;
  departmentId?: string | null;
  department?: string | null;
  employmentType: JobTypeEnum;
  level: string;
  seniority: string;
  location?: string | null;
  salaryMin?: number | null;
  salaryMax?: number | null;
  skills: string[];
  description?: string | null;
  isRemote: boolean;
  usageCount: number;
};

export type OneOnOneStatus = "SCHEDULED" | "COMPLETED" | "CANCELLED";

export type OneOnOne = BaseEntity & {
  organizerId: string;
  organizerName: string;
  organizerRole?: string | null;
  attendeeId: string;
  attendeeName: string;
  attendeeRole: string | null;
  attendeeAvatarUrl: string | null;
  scheduledAt: string;
  durationMinutes: number;
  location: string | null;
  meetingLink: string | null;
  agenda: string | null;
  notes: string | null;
  status: OneOnOneStatus;
};

export type Interview = BaseEntity & {
  applicationId?: string;
  jobId?: string;
  candidateName: string;
  role: string;
  type: InterviewType;
  scheduledAt: string;
  duration?: number;
  location?: string;
  meetingUrl?: string;
  status: InterviewStatus;
  rating?: number;
  feedback?: string;
  recommendation?: InterviewRecommendation;
  interviewerId?: string;
  // Frontend compat
  candidate?: string;
  date?: string;
  time?: string;
  interviewers?: string[];
  notes?: string;
};

export type InterviewPanel = BaseEntity & {
  name: string;
  stage: string;
  members: string[];
  rubric?: string;
  tone: "primary" | "info" | "success" | "warning" | "destructive";
  scheduledCount?: number;
};

export type InterviewTemplate = BaseEntity & {
  name: string;
  type: string;
  stages: number;
  criteria: string[];
  tone: "primary" | "info" | "success" | "warning" | "destructive";
  usesCount?: number;
  lastUsedAt?: string;
};

export type Offer = BaseEntity & {
  applicationId: string;
  jobId: string;
  candidateName: string;
  proposedSalary: number;
  currency: string;
  startDate: string;
  status: string;
  sentAt?: string;
  respondedAt?: string;
  response?: string;
};

// ─── Performance ───

export type PerformanceCycle = BaseEntity & {
  name: string;
  type: PerformanceCycleType;
  status: PerformanceCycleStatus;
  startDate: string;
  endDate: string;
  reviewCount: number;
  completedCount: number;
  completion: number;
};

export type PerformanceReviewTemplateQuestion = {
  id: string;
  label: string;
  kind: "rating" | "text";
};

export type PerformanceReviewTemplate = BaseEntity & {
  name: string;
  description?: string | null;
  type: ReviewType;
  questions: PerformanceReviewTemplateQuestion[];
  isDefault: boolean;
  reviewCount: number;
};

export type PerformanceKeyResult = {
  id: string;
  title: string;
  targetValue: number;
  currentValue: number;
  unit?: string | null;
  progress: number;
};

export type PerformanceObjective = BaseEntity & {
  ownerId: string;
  ownerName: string;
  team: string;
  cycleId?: string | null;
  cycleName?: string | null;
  title: string;
  confidence: PerformanceConfidence;
  status: PerformanceObjectiveStatus;
  progress: number;
  keyResults: PerformanceKeyResult[];
};

export type PerformanceCalibrationEntry = {
  employeeId: string;
  employeeName: string;
  department: string;
  avgScore: number | null;
  performanceRating: PerformanceBoxRating;
  potentialRating: PerformanceBoxRating;
  notes?: string | null;
  rated: boolean;
};

export type PerformanceCalibrationBoard = {
  cycleId: string;
  entries: PerformanceCalibrationEntry[];
  departmentAverages: { department: string; avgScore: number }[];
};

// ─── Projects & Tasks ───

export type Project = BaseEntity & {
  /** Whether the signed-in user may change this project and its tasks. */
  canEdit?: boolean;
  name: string;
  description?: string;
  status: ProjectStatus;
  startDate?: string;
  endDate?: string;
  budget?: number;
  spaceId?: string;
  departmentId?: string;
  createdById: string;
  kanbanColumns?: { id: string; label: string; color: string }[];
  taskPriorities?: { id: string; label: string; color: string }[];
  // Frontend compat
  client?: string;
  owner?: string;
  progress?: number;
  dueDate?: string;
  priority?: TaskPriority;
  memberIds?: string[];
  members?: { employeeId: string; name?: string; jobTitle?: string; roleInProject: string; avatarUrl?: string }[];
};

export type Task = BaseEntity & {
  projectId: string;
  title: string;
  description?: string;
  status: TaskStatus;
  priority: TaskPriority;
  columnId?: string;
  position?: number;
  dueDate?: string;
  dueTime?: string;
  createdById: string;
  // ClickUp-style extensions
  assigneeIds?: string[];
  tags?: string[];
  storyPoints?: number;
  timeEstimate?: number; // minutes
  timeSpent?: number; // minutes
  startDate?: string;
  parentTaskId?: string; // subtask support
  taskNumber?: string; // e.g., "AP-12"
  statusColor?: string;
  isComplete?: boolean;
  completedAt?: string;
  attachments?: { name: string; url: string; size: string }[];
  subtasks?: Task[];
  comments?: TaskComment[];
  customFields?: Record<string, unknown>;
};

export type TaskComment = BaseEntity & {
  authorName?: string; authorAvatar?: string;
  taskId: string;
  userId: string;
  content: string;
  createdAt: string;
};

export type Space = BaseEntity & {
  name: string;
  description?: string;
  icon?: string;
  color?: string;
};

export type TimeEntry = BaseEntity & {
  userId: string;
  projectId?: string;
  taskId?: string;
  hours: number;
  description?: string;
  date: string;
  isBillable: boolean;
};

// ─── Wellness ───

/** Legacy — retained for compatibility with generic CRUD services. */
export type WellnessChallenge = BaseEntity & { [key: string]: unknown };
/** Legacy — retained for compatibility with generic CRUD services. */
export type WellnessGoal = BaseEntity & { [key: string]: unknown };

export type WellnessProgram = BaseEntity & {
  /** Primary name field from DB */
  name: string;
  /** Alias for name — use either */
  title: string;
  /** Category / type of program */
  type: string;
  /** Alias for type */
  category: string;
  description?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  durationWeeks?: number;
  isActive: boolean;
  /** Lowercase status: active | paused | ended */
  status: string;
  participants?: number;
  score?: number;
  deletedAt?: string | null;
};

export type WellnessParticipationRow = {
  id: string;
  wellnessProgramId: string;
  programName?: string | null;
  programType?: string | null;
  employeeId: string;
  employeeName?: string | null;
  department?: string | null;
  employee?: { id: string; firstName: string; lastName: string; avatarUrl?: string | null; department?: { name: string } | null } | null;
  score: number;
  streak: number;
  participationStatus: "ENROLLED" | "COMPLETED" | "DROPPED" | "WAITLIST";
  lastActivity?: string | null;
  joinedAt?: string | null;
  updatedAt?: string | null;
};

export type WellnessStats = {
  activePrograms: number;
  totalParticipants: number;
  avgScore: number;
  topStreak: number;
  topStreakDept?: string | null;
};

export type WellnessLeaderboardEntry = {
  rank: number;
  employeeId: string;
  name: string;
  avatarUrl?: string | null;
  score: number;
  streak: number;
  participationStatus: string;
};

// ─── Recognition ───

export type RecognitionEmployeeSnapshot = {
  id: string;
  firstName: string;
  lastName: string;
  avatarUrl?: string | null;
  department?: { name: string } | null;
  position?: { title: string } | null;
};

export type Recognition = BaseEntity & {
  fromUserId: string;
  toUserId: string;
  badge: BadgeType;
  message: string;
  isPublic: boolean;
  points?: number;
  date?: string;
  giver?: string | null;
  recipient?: string | null;
  giverEmployee?: RecognitionEmployeeSnapshot | null;
  recipientEmployee?: RecognitionEmployeeSnapshot | null;
};

export type RecognitionStats = {
  kudosThisMonth: number;
  kudosLastMonth: number;
  monthChange: number;
  pointsThisMonth: number;
  participationPct: number;
  allEmployeesCount: number;
  activeGiversCount: number;
};

export type LeaderboardEntry = {
  rank: number;
  employee: RecognitionEmployeeSnapshot | null;
  name: string;
  dept: string;
  kudos: number;
  badges: number;
  points: number;
};

export type DeptLeaderboardEntry = {
  name: string;
  count: number;
};

export type Award = BaseEntity & {
  workspaceId: string;
  name: string;
  description: string;
  criteria?: string | null;
  iconName?: string | null;
  tone: string;
  isActive: boolean;
  recipients?: number;
  nominations?: AwardNomination[];
};

export type AwardNomination = BaseEntity & {
  awardId: string;
  nomineeId: string;
  nominatedById: string;
  note?: string | null;
  status: "PENDING" | "APPROVED" | "REJECTED";
  award?: { id: string; name: string } | null;
  nominee?: RecognitionEmployeeSnapshot | null;
  nominatedBy?: RecognitionEmployeeSnapshot | null;
};

export type RewardItem = BaseEntity & {
  workspaceId: string;
  name: string;
  description?: string | null;
  pointsCost: number;
  isActive: boolean;
};

export type RewardRedemption = BaseEntity & {
  workspaceId: string;
  employeeId: string;
  rewardItemId: string;
  pointsSpent: number;
  status: "PENDING" | "APPROVED" | "REDEEMED" | "REJECTED";
  note?: string | null;
  processedAt?: string | null;
  processedById?: string | null;
  employee?: string;
  employeeData?: RecognitionEmployeeSnapshot | null;
  department?: string;
  reward?: string;
  rewardItem?: RewardItem | null;
  points?: number;
  date?: string;
  processedBy?: string | null;
};

// ─── Compliance & Audit ───

export type ComplianceRule = BaseEntity & {
  name: string;
  category: string;
  description?: string;
  requirements?: string;
  frequency?: string;
  lastChecked?: string;
  status: string;
};

export type GdprRequest = BaseEntity & {
  type: string;
  status: string;
  requestedAt: string;
  completedAt?: string;
  response?: unknown;
  userId?: string;
};

export type AuditLog = BaseEntity & {
  userId?: string;
  action: string;
  entity: string;
  entityId?: string;
  oldValues?: unknown;
  newValues?: unknown;
  ipAddress?: string;
  // Frontend compat
  timestamp?: string;
  actor?: string;
  resource?: string;
  resourceId?: string;
  severity?: string;
  summary?: string;
};

export type ActivityLog = BaseEntity & {
  userId?: string;
  actorName: string;
  action: string;
  entityType: string;
  entityId?: string;
  entityName?: string;
  changes?: unknown;
  ipAddress?: string;
  userAgent?: string;
  timestamp: string;
};

// ─── Onboarding / Offboarding ───

export type OnboardingProcess = BaseEntity & {
  tasks?: OnboardingTask[];
  employee?: { firstName: string; lastName: string; jobTitle?: string; department?: { name: string } };
  initiatedBy?: { firstName: string; lastName: string };
  userId: string;
  initiatedById: string;
  startDate: string;
  targetDate?: string;
  status: OnboardingStatus;
  notes?: string;
};

export type OnboardingTask = BaseEntity & {
  processId: string;
  title: string;
  category: string;
  assignedToId?: string;
  completedAt?: string;
  dueDate?: string;
  notes?: string;
};

export type OffboardingProcess = BaseEntity & {
  tasks?: OffboardingTask[];
  employee?: { firstName: string; lastName: string; jobTitle?: string; department?: { name: string } };
  initiatedBy?: { firstName: string; lastName: string };
  userId: string;
  initiatedById: string;
  reason: OffboardingReason;
  lastWorkingDate: string;
  status: OffboardingStatus;
  notes?: string;
};

export type OffboardingTask = BaseEntity & {
  processId: string;
  title: string;
  category: string;
  assignedToId?: string;
  completedAt?: string;
  dueDate?: string;
  notes?: string;
};

export type ExitInterview = BaseEntity & {
  processId: string;
  conductedById?: string;
  conductedAt?: string;
  reason?: string;
  feedback?: string;
  wouldRecommend?: boolean;
};

export type EmployeeDocument = BaseEntity & {
  employeeId: string;
  employeeName?: string;
  employeeAvatar?: string | null;
  department?: string;
  category: string;
  type?: string;
  title: string;
  name?: string;
  fileUrl: string;
  objectKey?: string | null;
  mimeType?: string | null;
  sizeBytes?: number;
  fileType?: string;
  expiryDate?: string | null;
  isVerified: boolean;
  uploadedById?: string;
  uploadedByName?: string;
};

// ─── Communication ───

export type Group = BaseEntity & {
  name: string;
  description?: string;
  type: string;
  projectId?: string;
  spaceId?: string;
  isDirectMessage: boolean;
};

export type GroupMember = BaseEntity & {
  groupId: string;
  userId: string;
  joinedAt: string;
  role: string;
};

export type MessageType = "text" | "image" | "file" | "system";

export type MessageReaction = {
  emoji: string;
  userId: string;
};

export type Message = BaseEntity & {
  senderId: string;
  receiverId?: string;
  groupId?: string;
  content: string;
  type: MessageType;
  attachmentUrl?: string;
  attachmentName?: string;
  attachmentType?: string; // image, pdf, doc, etc
  attachmentSize?: string; // "2.4 MB"
  replyToId?: string;
  reactions?: MessageReaction[];
  isRead: boolean;
  isEdited?: boolean;
  isDeleted?: boolean;
  senderName?: string; // denormalized
  senderAvatar?: string;
  replyTo?: { content: string; senderName: string };
};

export type Announcement = BaseEntity & {
  title: string;
  content: string;
  category: AnnouncementCategory;
  isPinned: boolean;
  targetAudience: string;
  publishedAt?: string;
  createdById?: string;
  // Frontend compat
  body?: string;
  audience?: string;
  pinToTop?: boolean;
  status?: string;
  author?: string;
  /** User id of whoever wrote it. */
  authorId?: string | null;
  publishDate?: string;
  views?: number;
  reactions?: number;
  /** Count per emoji. */
  reactionCounts?: Record<string, number>;
  /** Emojis the viewer reacted with. */
  myReactions?: string[];
};

export type InAppNotification = BaseEntity & {
  userId: string;
  title: string;
  body: string;
  category: string;
  icon?: string;
  isRead: boolean;
  actionUrl?: string;
  // Frontend compat
  time?: string;
  read?: boolean;
};

// ─── Disciplinary ───

export type DisciplinaryAction = BaseEntity & {
  userId: string;
  type: DisciplinaryType;
  description: string;
  actionDate: string;
  status: DisciplinaryStatus;
  issuedById: string;
  resolvedAt?: string;
  notes?: string;
  // Frontend compat
  caseId?: string;
  employeeName?: string;
  severity?: string;
  reportedDate?: string;
  investigator?: string;
};

export type DisciplinaryStats = {
  openCases: number;
  resolvedLast90d: number;
  avgResolutionDays: number;
  byType: { type: string; rawType: string; count: number }[];
  byMonth: { m: string; count: number }[];
};

// ─── Succession & Talent ───

export type SuccessionCandidate = BaseEntity & {
  planId: string;
  employeeId: string;
  name: string;
  department: string;
  lane: "READY_NOW" | "ONE_TO_TWO_YEARS" | "THREE_TO_FIVE_YEARS";
  readinessPct: number;
};

export type TalentProfile = BaseEntity & {
  userId: string;
  careerGoals?: string;
  skillsSummary?: string;
  readinessLevel?: string;
  lastUpdated?: string;
};

export type DevelopmentPlan = BaseEntity & {
  userId: string;
  title: string;
  description?: string;
  status: string;
  targetDate?: string;
};

// ─── Workforce ───

export type WorkforceScenario = BaseEntity & {
  name: string;
  type: string;
  targetHc?: number;
  budget?: number;
  timeframe?: string;
  notes?: string;
};

export type WorkforceOverview = {
  currentHeadcount: number;
  plannedHc: number;
  openReqs: { total: number; topDepartment: { name: string; count: number } | null };
  forecastAccuracy: number;
  headcountTrend: { month: string; actual: number }[];
  departmentBreakdown: { id: string; name: string; value: number }[];
  planAtAGlance: {
    currentHc: number;
    plannedHc: number;
    hires12mo: number;
    attritionPct: number;
    /** Left out for roles that can't see budgets. */
    totalCompBudget?: number;
    costPerHc?: number;
  };
};

export type WorkforceHeadcountRow = {
  id: string;
  dept: string;
  current: number;
  planned: number;
  open: number;
  attrition: number;
  growth: number;
};

export type WorkforceCapacity = {
  weeks: string[];
  teams: { id: string; team: string; cells: { week: string; pct: number }[] }[];
  atCapacity: { team: string; value: number; note: string }[];
  underutilized: { team: string; value: number; note: string }[];
  recommendation: string;
};

export type WorkforceForecast = {
  series: { m: string; base: number; low: number; high: number }[];
  summary: { startHc: number; endBase: number; endHigh: number; endLow: number; accuracy: number };
  risk: { departmentName: string; attritionPct: number; text: string } | null;
};

export type WorkforceBudgetRow = {
  id: string;
  dept: string;
  headcount: number;
  avgSalary: number;
  totalSalary: number;
  benefits: number;
  total: number;
};

export type WorkforceBudget = {
  rows: WorkforceBudgetRow[];
  totals: { headcount: number; totalSalary: number; benefits: number; total: number };
};

export type HeadcountRequest = BaseEntity & {
  departmentId: string;
  positionTitle: string;
  count: number;
  reason: string;
  status: string;
  requestedById: string;
  approvedById?: string;
  approvedAt?: string;
};

// ─── Pulse Surveys ───

export type PulseSurvey = BaseEntity & {
  responsesCount?: number;
  title: string;
  description?: string;
  status: string;
  startsAt: string;
  endsAt: string;
  isAnonymous: boolean;
  createdById: string;
  // Frontend compat
  name?: string;
  audience?: string;
  deadline?: string;
};

export type PulseSurveyResponse = BaseEntity & {
  surveyId: string;
  userId?: string;
  score: number;
  sentiment?: string;
  comments?: string;
};

// ─── Settings & Config (from architecture additions) ───

export type Setting = BaseEntity & {
  key: string;
  value: string;
  category: string;
  isSensitive: boolean;
  description?: string;
};

export type Session = BaseEntity & {
  userId: string;
  token: string;
  refreshToken?: string;
  ipAddress?: string;
  userAgent?: string;
  deviceName?: string;
  location?: string;
  expiresAt: string;
  revokedAt?: string;
};

export type DashboardPanelConfig = BaseEntity & {
  roleId: string;
  panelId: string;
  panelTitle: string;
  panelCategory: string;
  displayOrder: number;
  isEnabled: boolean;
  config?: unknown;
};

export type FieldPermission = BaseEntity & {
  roleId?: string;
  positionId?: string;
  userId?: string;
  module: string;
  action: string;
  scope: string;
  fieldMode: string;
  fieldList: string[];
};

// ─── Travel & Cards ───

export type TravelTrip = BaseEntity & {
  userId: string;
  destination: string;
  purpose: string;
  startDate: string;
  endDate: string;
  budget?: number;
  status: string;
};

export type CorporateCard = BaseEntity & {
  userId?: string;
  cardNumber: string;
  cardHolder: string;
  expiryMonth: number;
  expiryYear: number;
  creditLimit?: number;
  currency: string;
  isActive: boolean;
};

// ─── Skills ───

export type Skill = BaseEntity & {
  name: string;
  category: string;
  description?: string;
};

export type EmployeeSkill = BaseEntity & {
  userId: string;
  skillId: string;
  proficiencyLevel: string;
  yearsOfExperience?: number;
};

// ─── Generic CRUD result ───

export type CrudResult<T> = { success: boolean; data?: T; error?: string };

// ─── Back-compat type aliases ───
// The module layer predates the schema-merge to production entity names and was
// written against a looser prototype schema (different status enums, optional vs
// required fields, extra columns). Rather than rewrite 34 modules against a
// provisional production schema, these prototype names are aliased to a permissive
// shape that mirrors the prototype's original loose typing. When the finalized
// backend schema lands, each can be tightened to its real production type
// (production equivalents noted below). Enum-like names map to `string`.
export type Employee = BaseEntity & {
  name: string; firstName: string; lastName: string; email: string;
  employeeNumber: string; department: string; status: string;
  startDate: string; hireDate: string; currency: string; currencySymbol: string;
  employmentType: string; jobType: string | null; workingHours: number | null;
  salary: number | null; basicSalary: number | null;
  phone: string | null;
  avatarUrl: string | null;
  departmentId: string | null;
  position: string | null;
  positionId: string | null;
  role: string | null;
  jobTitle: string | null;
  location: string | null;
  city: string | null;
  country: string | null;
  manager: string | null;
  managerId: string | null;
  endDate: string | null;
  probationEndDate: string | null;
  contractEndDate: string | null;
  birthday: string | null;
  dateOfBirth: string | null;
  currencyId: string | null;
  bankAccountNumber: string | null;
  bankName: string | null;
  bankBranchCode: string | null;
  bio: string | null;
  linkedinUrl: string | null;
  githubUrl: string | null;
  websiteUrl: string | null;
  address: string | null;
  biometricId: string | null;
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  emergencyContactRelation: string | null;
  userId: string | null;
  membershipId: string | null;
  roleId: string | null;
};
export type Expense = BaseEntity & {
  id: string;
  employeeId: string;
  employeeName: string;
  departmentId: string | null;
  categoryId: string;
  category: string;
  /** Category natural key (e.g. "software") — stable for icon/color lookups; `category` is the display name. */
  categoryCode: string;
  /** Major currency units (e.g. dollars). */
  amount: number;
  currencyId: string | null;
  currency: string | null;
  currencySymbol: string | null;
  date: string;
  merchant: string | null;
  description: string | null;
  hasReceipt: boolean;
  receiptUrl: string | null;
  /** Lowercase display status ("pending" | "approved" | "rejected" | "reimbursed"). */
  status: string;
  project: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
};
export type PayrollItemComponent = {
  id: string;
  componentId: string;
  componentCode: string;
  componentName: string;
  componentType: string;
  /** Major currency units (e.g. dollars). */
  amount: number;
};

export type PayrollItem = {
  id: string;
  employeeId: string;
  employeeName: string;
  departmentId: string | null;
  /** Major currency units (e.g. dollars). */
  grossPay: number;
  /** Major currency units (e.g. dollars). */
  deductionsTotal: number;
  /** Major currency units (e.g. dollars). */
  netPay: number;
  components: PayrollItemComponent[];
};

export type PayrollRun = BaseEntity & {
  period: string;
  type: string;
  /** Lowercase display status ("draft" | "processing" | "approved" | "paid"). */
  status: string;
  runDate: string;
  employeeCount: number;
  /** The currency this run's payslips (and therefore its totals) are in. A run
   *  is single-currency by construction. Null before payslips are generated. */
  currency: string | null;
  currencySymbol: string | null;
  /** Major currency units (e.g. dollars). */
  grossTotal: number;
  /** Major currency units (e.g. dollars). */
  netTotal: number;
  /** Major currency units (e.g. dollars). */
  deductionsTotal: number;
  items: PayrollItem[];
};
export type CompliancePolicy = BaseEntity & {
  name: string; category: string; version: string; status: string;
  effectiveDate: string | null; acknowledged: number; acknowledgedPercent: number;
  ownerId: string | null; body: string | null; requireAck: boolean;
  frequency: string | null; description: string | null; requirements: unknown;
  lastChecked: string | null; lastCheckedAt: string | null;
};
export type ComplianceDocument = BaseEntity & {
  name: string;
  type: string;
  category?: string | null;
  fileUrl?: string | null;
  size?: string;
  status: string;
  expires?: string | null;
};
export type ComplianceTraining = BaseEntity & {
  name: string;
  category?: string | null;
  mandatory: boolean;
  assigned: number;
  completed: number;
  due?: string | null;
};
export type EmployeeCertification = BaseEntity & {
  employee: string;
  certification: string;
  issuer?: string | null;
  issued?: string | null;
  expiry?: string | null;
  status: string;
};
export type AuditFinding = BaseEntity & {
  title: string;
  category?: string | null;
  severity: string;
  status: string;
  owner?: string | null;
  due?: string | null;
};
export type ComplianceReport = BaseEntity & {
  title: string;
  period?: string | null;
  findings: number;
  status: string;
  date?: string | null;
  fileUrl?: string | null;
};
export type PerformanceReview = BaseEntity & {
  employeeId: string;
  employeeName: string;
  reviewerId?: string | null;
  reviewerName?: string | null;
  cycleId: string;
  cycleName: string;
  templateId?: string | null;
  templateName?: string | null;
  type: ReviewType;
  status: ReviewStatus;
  score?: number | null;
  dueDate: string;
  submittedAt?: string | null;
  comments?: string | null;
};
export type DisciplinaryCase = BaseEntity & {
  caseId: string;
  employeeId: string;
  employeeName?: string | null;
  employee?: { id: string; firstName: string; lastName: string; avatarUrl?: string | null; department?: { name: string } | null } | null;
  type: DisciplinaryType;
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  status: DisciplinaryStatus;
  reportedDate: string;
  actionDate?: string | null;
  issuedById?: string | null;
  issuedByEmployeeId?: string | null;
  issuedBy?: { id: string; firstName: string; lastName: string; avatarUrl?: string | null } | null;
  investigatorId?: string | null;
  description?: string | null;
  notes?: string | null;
  resolution?: string | null;
  resolvedAt?: string | null;
};
export type Notification = BaseEntity & { [key: string]: unknown }; // ~ InAppNotification
export type Document = BaseEntity & {
  name: string;
  folder: string;
  ownerEmployeeId?: string | null;
  owner: string;
  uploadedByEmployeeId?: string | null;
  uploadedBy?: string | null;
  visibility: "private" | "team" | "compunknown" | "organization";
  fileType: string;
  fileSize: number;
  size: string;
  fileUrl?: string | null;
  objectKey?: string | null;
  mimeType?: string | null;
  tags: string[];
  requireSignature: boolean;
  signatureStatus: "none" | "awaiting" | "signed" | "declined" | "expired";
  signerEmployeeId?: string | null;
  signerName?: string | null;
  sentAt?: string | null;
  expiresAt?: string | null;
  signedAt?: string | null;
  uploadedDate: string;
};

export type DocumentFolder = BaseEntity & {
  name: string;
  description?: string | null;
  count: number;
};

export type DocumentTemplate = BaseEntity & {
  name: string;
  category: string;
  body: string;
  usageCount: number;
  uses: number;
  isActive: boolean;
};
export type Overtime = BaseEntity & {
  employeeId: string;
  employeeName: string;
  department: string;
  date: string;
  hours: number;
  /** Multiplier formatted for display, e.g. "1.5x". */
  rate: string;
  rateMultiplier: number;
  /** Major currency units, in the employee's pay currency. */
  amount: number;
  /** Null = the workspace's base currency. */
  currencySymbol: string | null;
  reason?: string | null;
  status: "pending" | "approved" | "rejected";
};
export type BenefitPlan = BaseEntity & {
  id: string;
  name: string;
  /** Lowercase display type (e.g. "health", "dental", "retirement_401k"). */
  type: string;
  provider: string | null;
  tier: string;
  /** Major currency units (e.g. dollars) — monthly premium. */
  premium: number;
  /** Major currency units (e.g. dollars) — total coverage amount. */
  coverage: number;
  description: string | null;
  isActive: boolean;
  enrolledCount: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
};
export type BenefitEnrollment = BaseEntity & {
  id: string;
  employeeId: string;
  employeeName: string;
  departmentId: string | null;
  benefitPlanId: string;
  planName: string;
  planType: string;
  premium: number;
  dependents: number;
  effectiveDate: string;
  endDate: string | null;
  /** Lowercase display status ("pending" | "active" | "cancelled"). */
  status: string;
  createdAt: string;
  updatedAt: string;
};
/** A master pay head (Basic, HRA, Income Tax…). Amounts are major currency units. */
export type PayrollComponent = BaseEntity & {
  code: string;
  name: string;
  /** EARNING | DEDUCTION | EMPLOYER_CONTRIBUTION | TAX */
  type: string;
  /** FIXED | PERCENT_OF_BASE | FORMULA | PROGRESSIVE */
  calcType: string;
  defaultAmount: number | null;
  defaultPercent: number | null;
  formula: string | null;
  taxSchemeId: string | null;
  taxable: boolean;
  isActive: boolean;
  sortOrder: number;
};

/** One pay head inside a structure, with the parameters overriding the head's defaults. */
export type SalaryStructureComponent = {
  id: string;
  componentId: string;
  componentCode: string;
  componentName: string;
  componentType: string;
  calcType: string | null;
  /** Major currency units. Meaningful when calcType is FIXED. */
  amount: number | null;
  percentOfBase: number | null;
  formula: string | null;
  sortOrder: number;
};

export type SalaryStructure = BaseEntity & {
  name: string;
  description: string | null;
  isActive: boolean;
  components: SalaryStructureComponent[];
};
export type EmployeeCompensation = BaseEntity & {
  employeeStatus: string;
  id: string;
  employeeId: string;
  employeeName: string;
  departmentId: string | null;
  structureId: string | null;
  structureName: string | null;
  /** Major currency units (e.g. dollars) — per payFrequency period. */
  baseSalary: number;
  payFrequency: string;
  currencyId: string | null;
  currency: string | null;
  currencySymbol: string | null;
  effectiveFrom: string;
  effectiveTo: string | null;
  reason: string | null;
  overrides: Array<{ id: string; componentId: string; componentName: string; amount: number | null; percentOfBase: number | null }>;
  createdAt: string;
  updatedAt: string;
};
export type TaxBracketRow = { id: string; lowerBound: number; upperBound: number | null; ratePercent: number; exemption: number };

export type TaxScheme = BaseEntity & {
  id: string;
  workspaceId: string | null;
  name: string;
  description: string | null;
  isActive: boolean;
  effectiveFrom: string;
  effectiveTo: string | null;
  brackets: TaxBracketRow[];
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
};
export type Channel = BaseEntity & { [key: string]: unknown };
export type Schedule = BaseEntity & {
  name: string;
  startTime: string;
  endTime: string;
  color: string;
  recurrence: string;
  assignedCount: number;
  publishedAt?: string | null;
};

export type ShiftTemplateSlot = {
  name: string;
  startTime: string;
  endTime: string;
  headcount: number;
};

export type ShiftTemplate = BaseEntity & {
  name: string;
  description?: string | null;
  icon: string;
  tone: "primary" | "success" | "warning" | "info" | "destructive" | "emerald";
  cycleWeeks: number;
  slots: ShiftTemplateSlot[];
  shiftsCount: number;
  employeesCount: number;
  isActive: boolean;
};

export type Roster = BaseEntity & {
  name: string;
  departmentId?: string | null;
  departmentName?: string | null;
  employeeIds: string[];
  scheduleIds: string[];
  employeeCount: number;
  shiftCount: number;
  coveragePct: number;
  isActive: boolean;
  lastAppliedAt?: string | null;
};

export type SuccessionPlan = BaseEntity & {
  code: string;
  role: string;
  department: string;
  departmentId: string | null;
  holder: string;
  holderEmployeeId: string | null;
  successor: string;
  readiness: string;
  risk: string;
  riskLevel: "LOW" | "MEDIUM" | "HIGH";
  riskScore: number | null;
  riskReason: string | null;
  mitigationSteps: string[];
  lastReviewed: string;
  /** Write-only on update — marks the plan as just reviewed ("Mark reviewed"). */
  lastReviewedAt?: string;
  candidateCount: number;
  notes: string | null;
};

export type AssetCategory = string;
export type EmployeeStatus = string;

export type ExpenseCategory = BaseEntity & { name: string; code: string; isActive: boolean; description?: string | null };
export type OnboardingTodayTask = { id: string; title: string; done: boolean; due: string; assignee: string; canToggle: boolean };
export type UpcomingStart = { id: string; name: string; role: string; date: string; days: number };
export type OnboardingTemplate = { id: string; name: string; stagesCount: number; duration: string; tasksCount: number; usedCount: number };
export type ExitInterviewRow = { id: string; name: string; role: string; date: string; sentiment: string; score: number | null; reason: string | null; summary: string };
export type RetentionRiskRow = { id: string; name: string; role: string; tone: string; risk: number; reason: string };

/** Every figure is measured; null means there are not enough answers to show one. */
export type PulseSummary = {
  engagementScore: number | null;
  responseCount: number;
  activeSurveys: number;
  closedSurveys: number;
  /** Points gained or lost: the last 30 days against the 30 before. */
  scoreChange: number | null;
  departments: { name: string; score: number; responses: number }[];
  sentimentTimeline: { m: string; positive: number | null; neutral: number | null; negative: number | null }[];
  topThemes: { text: string; weight: number; tone: "success" | "primary" | "warning" }[];
  comments: { id: string; author: string; dept: string; tone: "positive" | "neutral" | "negative"; text: string; time: string; survey: string }[];
  departmentTrends: { m: string; scores: Record<string, number | null> }[];
  biggestMovers: { dept: string; delta: number }[];
};
/** A survey waiting for the signed-in employee's answer. */
export type OpenSurvey = { id: string; name: string; deadline: string; isAnonymous: boolean };
export type CountryRequirement = {
  id: string; name: string; countryCode: string; category: string; description: string | null;
  isCustomByAdmin: boolean; isMandatory: boolean; isExpatOnly: boolean; requiresExpiry: boolean; expiryNoticeDays: number;
};
export type CountryComplianceOverview = {
  complianceRate: number; totalEmployees: number; pendingVerificationCount: number; expiredDocsCount: number;
};

export type PerformanceObjectiveInput = Omit<Partial<PerformanceObjective>, "keyResults"> & {
  keyResults?: (Omit<PerformanceKeyResult, "id" | "progress"> & { id?: string })[];
};
