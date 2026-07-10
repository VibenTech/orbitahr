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
export type AttendanceStatus = "PRESENT" | "ABSENT" | "LATE" | "HALF_DAY" | "SICK_LEAVE" | "VACATION";
export type AttendanceSource = "MANUAL" | "BIOMETRIC" | "SYSTEM" | "IMPORT";
export type ApprovalStatus = "PENDING" | "APPROVED" | "REJECTED";
export type LeaveStatus = "PENDING" | "MANAGER_APPROVED" | "HR_APPROVED" | "APPROVED" | "REJECTED" | "CANCELLED";
export type ExpenseStatus = "DRAFT" | "SUBMITTED" | "APPROVED" | "REJECTED" | "PAID";
export type AssetStatus = "ASSIGNED" | "AVAILABLE" | "IN_REPAIR" | "RETIRED";
export type AssetCondition = "NEW" | "EXCELLENT" | "GOOD" | "FAIR" | "POOR";
export type JobStatus = "DRAFT" | "PUBLISHED" | "CLOSED" | "CANCELLED";
export type JobTypeEnum = "FULL_TIME" | "PART_TIME" | "CONTRACT" | "INTERNSHIP" | "FREELANCE";
export type ApplicationStatus = "APPLIED" | "REVIEWED" | "SHORTLISTED" | "INTERVIEWED" | "OFFERED" | "HIRED" | "REJECTED";
export type InterviewType = "SCREENING" | "TECHNICAL" | "BEHAVIORAL" | "FINAL";
export type InterviewStatus = "SCHEDULED" | "COMPLETED" | "CANCELLED" | "NO_SHOW";
export type InterviewRecommendation = "STRONG_HIRE" | "HIRE" | "NO_HIRE" | "STRONG_NO_HIRE";
export type ProjectStatus = "PLANNING" | "ACTIVE" | "ON_HOLD" | "COMPLETED" | "CANCELLED";
export type TaskStatus = "TODO" | "IN_PROGRESS" | "REVIEW" | "COMPLETED" | "CANCELLED";
export type TaskPriority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";
export type PayrollStatus = "PENDING" | "PROCESSED" | "PAID";
export type AnnouncementCategory = "news" | "policy" | "event" | "benefit" | "alert";
export type PerformanceCycleStatus = "DRAFT" | "ACTIVE" | "CLOSED";
export type ReviewAssignmentStatus = "PENDING" | "IN_PROGRESS" | "SUBMITTED";
export type ReviewerRelationship = "SELF" | "MANAGER" | "PEER" | "DIRECT_REPORT";
export type DisciplinaryType = "VERBAL_WARNING" | "WRITTEN_WARNING" | "FINAL_WARNING" | "SUSPENSION" | "PIP" | "TERMINATION";
export type DisciplinaryStatus = "ACTIVE" | "RESOLVED" | "APPEALED" | "WITHDRAWN";
export type OnboardingStatus = "PENDING" | "IN_PROGRESS" | "COMPLETED";
export type OffboardingStatus = "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
export type OffboardingReason = "RESIGNATION" | "TERMINATION" | "CONTRACT_END" | "RETIREMENT";
export type DeviceStatus = "ONLINE" | "OFFLINE" | "SYNCING";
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
};

// ─── Attendance ───

export type Attendance = BaseEntity & {
  userId: string;
  date: string;
  checkIn?: string;
  checkOut?: string;
  status: AttendanceStatus;
  notes?: string;
  isLate: boolean;
  isEarly: boolean;
  isHalfDay: boolean;
  isOvertime: boolean;
  isWeekend: boolean;
  isHoliday: boolean;
  isRemote: boolean;
  requiresApproval: boolean;
  approvalStatus: ApprovalStatus;
  approvedBy?: string;
  approvedAt?: string;
  approvalNotes?: string;
  totalHours?: number;
  regularHours?: number;
  overtimeHours?: number;
  breakDuration?: number;
  lateMinutes?: number;
  earlyMinutes?: number;
  checkInLocation?: string;
  checkOutLocation?: string;
  checkInLatitude?: number;
  checkInLongitude?: number;
  checkOutLatitude?: number;
  checkOutLongitude?: number;
  rulesApplied?: any;
  validationNotes?: string;
  source: AttendanceSource;
};

export type AttendanceRules = BaseEntity & {
  name: string;
  graceMinutes: number;
  lateThreshold: number;
  earlyLeaveThreshold: number;
  overtimeThreshold: number;
  autoApprove: boolean;
  rules?: any;
};

export type WorkShift = BaseEntity & {
  userId: string;
  workDate: string;
  label?: string;
  startTime: string;
  endTime: string;
};

export type ScheduleAssignment = BaseEntity & {
  workShiftId: string;
  userId: string;
  startDate: string;
  endDate?: string;
  isRecurring: boolean;
  recurrencePattern?: string;
  notes?: string;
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
  model: string;
  location?: string;
  commKeyHash: string;
  ipAddress?: string;
  firmware?: string;
  pushVersion?: string;
  timezone: number;
  lastSeen?: string;
  status: DeviceStatus;
  isActive: boolean;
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
  payload?: any;
  status: CommandStatus;
  response?: any;
  sentAt?: string;
  acknowledgedAt?: string;
};

// ─── Leave ───

export type LeaveType = BaseEntity & {
  name: string;
  code: string;
  color: string;
  isPaid: boolean;
  isCarryForward: boolean;
  carryForwardLimit?: number;
  defaultAllocation?: number;
  requiresApproval: boolean;
  requiresAttachment: boolean;
};

export type LeaveRequest = BaseEntity & {
  userId: string;
  startDate: string;
  endDate: string;
  leaveTypeId: string;
  reason: string;
  status: LeaveStatus;
  daysRequested: number;
  isHalfDay: boolean;
  halfDayType?: string;
  unit: string;
  dayPortion?: number;
  hours?: number;
  attachmentUrl?: string;
  attachmentName?: string;
  cancelledAt?: string;
  managerApprovedBy?: string;
  managerApprovedAt?: string;
  managerComments?: string;
  hrApprovedBy?: string;
  hrApprovedAt?: string;
  hrComments?: string;
  adminApprovedBy?: string;
  adminApprovedAt?: string;
  adminComments?: string;
  rejectedBy?: string;
  rejectedAt?: string;
  rejectionReason?: string;
  // Frontend compat fields (denormalized)
  employeeName?: string;
  type?: string;
  days?: number;
  approver?: string;
  appliedDate?: string;
};

export type EmployeeLeaveBalance = BaseEntity & {
  userId: string;
  leaveTypeId: string;
  year: number;
  allocated: number;
  used: number;
  carryForward: number;
  remaining: number;
};

export type LeaveApprovalDelegation = BaseEntity & {
  managerId: string;
  delegateId: string;
  startDate: string;
  endDate: string;
  isActive: boolean;
};

export type LeaveEncashment = BaseEntity & {
  userId: string;
  leaveType: string;
  days: number;
  ratePerDay: number;
  amount: number;
  status: string;
  approverId?: string;
  requestedDate: string;
  employeeName?: string; // denormalized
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
  userId: string;
  previousSalary: number;
  newSalary: number;
  effectiveDate: string;
  reason?: string;
  revisedById?: string;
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
  description: string;
  department: string;
  location?: string;
  type: JobTypeEnum;
  salaryMin?: number;
  salaryMax?: number;
  salaryRange?: string;
  status: JobStatus;
  postedDate?: string;
  deadline?: string;
  requirements?: string;
  benefits?: string;
  experienceLevel?: string;
  isRemote: boolean;
  isActive: boolean;
  createdById: string;
  // Frontend compat
  openings?: number;
  level?: string;
  skills?: string[];
  hiringManager?: string;
  applicants?: number;
};

export type JobApplication = BaseEntity & {
  jobId: string;
  candidateName: string;
  candidateEmail: string;
  candidatePhone?: string;
  resume?: string;
  resumeUrl?: string;
  coverLetter?: string;
  experience?: string;
  status: ApplicationStatus;
  rating?: number;
  notes?: string;
  appliedDate: string;
  reviewedAt?: string;
  reviewedBy?: string;
  shortlistedAt?: string;
  shortlistedBy?: string;
  rejectedAt?: string;
  rejectedBy?: string;
  rejectionReason?: string;
  hiredUserId?: string;
  hiredAt?: string;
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
  description?: string;
  startsAt: string;
  endsAt: string;
  status: PerformanceCycleStatus;
  ratingScaleId?: string;
  allowPeerReview: boolean;
};

export type PerformanceReviewAssignment = BaseEntity & {
  cycleId: string;
  subjectUserId: string;
  reviewerUserId: string;
  relationship: ReviewerRelationship;
  status: ReviewAssignmentStatus;
  // Frontend compat
  employeeName?: string;
  reviewer?: string;
  cycle?: string;
  type?: string;
  score?: number;
  dueDate?: string;
};

export type PerformanceReviewResponse = BaseEntity & {
  assignmentId: string;
  criterionScores?: any;
  overallRating?: number;
  strengths?: string;
  improvements?: string;
  submittedAt?: string;
};

export type PerformanceGoal = BaseEntity & {
  cycleId?: string;
  userId: string;
  title: string;
  description?: string;
  target?: string;
  status: string;
};

// ─── Projects & Tasks ───

export type Project = BaseEntity & {
  name: string;
  description?: string;
  status: ProjectStatus;
  startDate?: string;
  endDate?: string;
  budget?: number;
  spaceId?: string;
  departmentId?: string;
  createdById: string;
  kanbanColumns?: any;
  taskPriorities?: any;
  // Frontend compat
  client?: string;
  owner?: string;
  progress?: number;
  dueDate?: string;
  priority?: string;
  members?: string[];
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
  customFields?: Record<string, any>;
};

export type TaskComment = BaseEntity & {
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

export type WellnessProgram = BaseEntity & {
  title: string;
  description?: string;
  category: string;
  startDate?: string;
  endDate?: string;
  isActive: boolean;
  resources?: any;
  // Frontend compat
  name?: string;
  type?: string;
  participants?: number;
  score?: number;
  duration?: number;
};

export type WellnessChallenge = BaseEntity & {
  programId: string;
  title: string;
  description?: string;
  startDate: string;
  endDate: string;
  goalType: string;
  goalValue: number;
  isActive: boolean;
};

export type WellnessGoal = BaseEntity & {
  userId: string;
  type: string;
  target: number;
  current: number;
  deadline?: string;
  status: string;
};

// ─── Recognition ───

export type Recognition = BaseEntity & {
  fromUserId: string;
  toUserId: string;
  badge: BadgeType;
  message: string;
  isPublic: boolean;
  // Frontend compat
  giver?: string;
  recipient?: string;
  points?: number;
  date?: string;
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
  response?: any;
  userId?: string;
};

export type AuditLog = BaseEntity & {
  userId?: string;
  action: string;
  entity: string;
  entityId?: string;
  oldValues?: any;
  newValues?: any;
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
  changes?: any;
  ipAddress?: string;
  userAgent?: string;
  timestamp: string;
};

// ─── Onboarding / Offboarding ───

export type OnboardingProcess = BaseEntity & {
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
  userId: string;
  title: string;
  type?: string;
  fileUrl?: string;
  fileSize?: number;
  uploadedById?: string;
  expiryDate?: string;
  isVerified: boolean;
  // Frontend compat
  name?: string;
  folder?: string;
  owner?: string;
  visibility?: string;
  tags?: string[];
  uploadedDate?: string;
  size?: string;
  fileType?: string;
  requireSignature?: boolean;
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
  publishDate?: string;
  views?: number;
  reactions?: number;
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

// ─── Succession & Talent ───

export type SuccessionCandidate = BaseEntity & {
  positionId: string;
  userId: string;
  readiness: SuccessionReadiness;
  notes?: string;
  // Frontend compat
  role?: string;
  holder?: string;
  successor?: string;
  risk?: string;
  department?: string;
  lastReviewed?: string;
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
  config?: any;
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
export type Employee = BaseEntity & { [key: string]: any }; // ~ User
export type Expense = BaseEntity & { [key: string]: any }; // ~ ExpenseClaim
export type PayrollRun = BaseEntity & { [key: string]: any }; // ~ Payroll
export type CompliancePolicy = BaseEntity & { [key: string]: any }; // ~ ComplianceRule
export type PerformanceReview = BaseEntity & { [key: string]: any }; // ~ PerformanceReviewAssignment
export type DisciplinaryCase = BaseEntity & { [key: string]: any }; // ~ DisciplinaryAction
export type Notification = BaseEntity & { [key: string]: any }; // ~ InAppNotification
export type Document = BaseEntity & { [key: string]: any }; // ~ EmployeeDocument
export type Overtime = BaseEntity & { [key: string]: any };
export type BenefitPlan = BaseEntity & { [key: string]: any };
export type Channel = BaseEntity & { [key: string]: any };
export type Schedule = BaseEntity & { [key: string]: any };
export type SuccessionPlan = BaseEntity & { [key: string]: any };

export type AssetCategory = string;
export type EmployeeStatus = string;
export type ExpenseCategory = string;
