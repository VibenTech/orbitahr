import type { PrismaClient } from '@prisma/tenant-client';
import { pushService } from './pushService';

// Supported notification types and categories matching the frontend UI.
export type NotifType = 'info' | 'success' | 'warning' | 'error';
export type NotifCategory =
  | 'attendance'
  | 'leave'
  | 'payroll'
  | 'interview'
  | 'task'
  | 'project'
  | 'asset'
  | 'disciplinary'
  | 'offboarding'
  | 'onboarding'
  | 'recognition'
  | 'communication'
  | 'announcement'
  | 'performance'
  | 'system'
  | 'general';

export interface CreateNotifOptions {
  type?: NotifType;
  category?: NotifCategory;
  actionUrl?: string;
}

export class NotificationService {
  // ── Core ────────────────────────────────────────────────────────────────────

  async create(
    userId: string,
    title: string,
    message: string,
    db: PrismaClient,
    opts: CreateNotifOptions = {},
  ) {
    const notification = await db.notification.create({
      data: {
        userId,
        title,
        message,
        type: opts.type ?? 'info',
        category: opts.category ?? 'general',
        ...(opts.actionUrl ? { actionUrl: opts.actionUrl } : {}),
      },
    });
    // Fire-and-forget browser push — failures are logged inside pushService.
    pushService.sendToUser(userId, { title, body: message, url: opts.actionUrl }, db).catch(() => {});
    return notification;
  }

  async listForUser(
    userId: string,
    page = 1,
    limit = 20,
    db: PrismaClient,
  ): Promise<{ items: unknown[]; total: number; unreadCount: number; page: number; limit: number; totalPages: number }> {
    const skip = (page - 1) * limit;
    let items: unknown[], total: number, unreadCount: number;
    try {
      [items, total, unreadCount] = await Promise.all([
        db.notification.findMany({
          where: { userId, deletedAt: null },
          orderBy: { createdAt: 'desc' },
          skip,
          take: limit,
        }),
        db.notification.count({ where: { userId, deletedAt: null } }),
        db.notification.count({ where: { userId, isRead: false, deletedAt: null, archivedAt: null } }),
      ]);
    } catch (err) {
      console.error('[NotificationService] listForUser failed:', err);
      return { items: [], total: 0, unreadCount: 0, page, limit, totalPages: 0 };
    }
    return { items, total, unreadCount, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async unreadCount(userId: string, db: PrismaClient): Promise<number> {
    try {
      return await db.notification.count({ where: { userId, isRead: false, deletedAt: null, archivedAt: null } });
    } catch {
      return 0;
    }
  }

  /** Aggregate counts for the notifications dashboard KPIs. */
  async stats(userId: string, db: PrismaClient) {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfWeek = new Date(startOfToday);
    startOfWeek.setDate(startOfWeek.getDate() - 6);
    try {
      const [unread, today, week, archived] = await Promise.all([
        db.notification.count({ where: { userId, isRead: false, deletedAt: null, archivedAt: null } }),
        db.notification.count({ where: { userId, deletedAt: null, createdAt: { gte: startOfToday } } }),
        db.notification.count({ where: { userId, deletedAt: null, createdAt: { gte: startOfWeek } } }),
        db.notification.count({ where: { userId, deletedAt: null, archivedAt: { not: null } } }),
      ]);
      return { unread, today, week, archived };
    } catch {
      return { unread: 0, today: 0, week: 0, archived: 0 };
    }
  }

  async setArchived(userId: string, id: string, archived: boolean, db: PrismaClient): Promise<void> {
    const result = await db.notification.updateMany({
      where: { id, userId },
      data: { archivedAt: archived ? new Date() : null },
    });
    if (result.count === 0) throw new Error('Notification not found');
  }

  async archiveAllRead(userId: string, db: PrismaClient): Promise<number> {
    const result = await db.notification.updateMany({
      where: { userId, isRead: true, archivedAt: null, deletedAt: null },
      data: { archivedAt: new Date() },
    });
    return result.count;
  }

  async markAsRead(userId: string, id: string, db: PrismaClient): Promise<void> {
    const result = await db.notification.updateMany({
      where: { id, userId },
      data: { isRead: true },
    });
    if (result.count === 0) {
      throw new Error('Notification not found');
    }
  }

  markAllRead(userId: string, db: PrismaClient) {
    return db.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });
  }

  async deleteForUser(userId: string, id: string, db: PrismaClient): Promise<void> {
    const result = await db.notification.updateMany({
      where: { id, userId, deletedAt: null },
      data: { deletedAt: new Date() },
    });
    if (result.count === 0) {
      throw new Error('Notification not found');
    }
  }

  // ── Communication ──────────────────────────────────────────────────────────

  createCommunicationAlert(userId: string, title: string, message: string, actionUrl: string, db: PrismaClient) {
    return this.create(userId, title, message, db, {
      type: 'info',
      category: 'communication',
      actionUrl,
    });
  }

  // ── Interview ──────────────────────────────────────────────────────────────

  /** Notify the assigned interviewer when a new interview is scheduled. */
  interviewAssigned(
    interviewerId: string,
    candidateName: string,
    jobTitle: string,
    scheduledDate: string,
    scheduledTime: string,
    interviewId: string,
    db: PrismaClient,
  ) {
    return this.create(
      interviewerId,
      'Interview assigned to you',
      `You are scheduled to interview ${candidateName} for "${jobTitle}" on ${scheduledDate} at ${scheduledTime}.`,
      db,
      { type: 'info', category: 'interview', actionUrl: '/my-interviews' },
    ).catch(() => {});
  }

  /** Notify HR/Admin when an interviewer submits feedback. */
  interviewFeedbackSubmitted(
    notifyUserId: string,
    interviewerName: string,
    candidateName: string,
    jobTitle: string,
    jobId: string,
    db: PrismaClient,
  ) {
    return this.create(
      notifyUserId,
      'Interview feedback submitted',
      `${interviewerName} submitted feedback for ${candidateName} (${jobTitle}).`,
      db,
      { type: 'success', category: 'interview', actionUrl: `/jobs/${jobId}` },
    ).catch(() => {});
  }

  /** Notify interviewer when their assigned interview status changes (e.g. cancelled). */
  interviewStatusChanged(
    interviewerId: string,
    candidateName: string,
    newStatus: string,
    db: PrismaClient,
  ) {
    const isNegative = newStatus === 'CANCELLED' || newStatus === 'NO_SHOW';
    return this.create(
      interviewerId,
      'Interview status updated',
      `Your interview with ${candidateName} is now ${newStatus.replace(/_/g, ' ').toLowerCase()}.`,
      db,
      { type: isNegative ? 'warning' : 'info', category: 'interview', actionUrl: '/my-interviews' },
    ).catch(() => {});
  }

  // ── Leave ──────────────────────────────────────────────────────────────────

  leaveApproved(userId: string, leaveTypeName: string, startDate: string, endDate: string, db: PrismaClient) {
    return this.create(
      userId,
      'Leave request approved',
      `Your ${leaveTypeName} leave (${startDate} – ${endDate}) has been approved.`,
      db,
      { type: 'success', category: 'leave', actionUrl: '/leave' },
    ).catch(() => {});
  }

  leaveRejected(userId: string, leaveTypeName: string, reason: string, db: PrismaClient) {
    return this.create(
      userId,
      'Leave request rejected',
      `Your ${leaveTypeName} leave request was rejected. Reason: ${reason || 'Not specified'}.`,
      db,
      { type: 'error', category: 'leave', actionUrl: '/leave' },
    ).catch(() => {});
  }

  leavePendingManagerApproval(managerId: string, employeeName: string, leaveTypeName: string, days: number, db: PrismaClient) {
    return this.create(
      managerId,
      'Leave request pending your approval',
      `${employeeName} has requested ${days} day(s) of ${leaveTypeName} leave.`,
      db,
      { type: 'warning', category: 'leave', actionUrl: '/leave' },
    ).catch(() => {});
  }

  // ── Payroll ────────────────────────────────────────────────────────────────

  payslipReady(userId: string, month: number, year: number, db: PrismaClient) {
    const monthName = new Date(year, month - 1).toLocaleString('default', { month: 'long' });
    return this.create(
      userId,
      'Your payslip is ready',
      `Your payslip for ${monthName} ${year} has been processed and is available to view.`,
      db,
      { type: 'success', category: 'payroll', actionUrl: '/payroll' },
    ).catch(() => {});
  }

  // ── Attendance ─────────────────────────────────────────────────────────────

  attendanceApproved(userId: string, date: string, db: PrismaClient) {
    return this.create(
      userId,
      'Attendance approved',
      `Your attendance record for ${date} has been approved.`,
      db,
      { type: 'success', category: 'attendance', actionUrl: '/attendance' },
    ).catch(() => {});
  }

  attendanceRejected(userId: string, date: string, db: PrismaClient) {
    return this.create(
      userId,
      'Attendance rejected',
      `Your attendance record for ${date} was not approved.`,
      db,
      { type: 'error', category: 'attendance', actionUrl: '/attendance' },
    ).catch(() => {});
  }

  // ── Tasks ──────────────────────────────────────────────────────────────────

  taskAssigned(userId: string, taskTitle: string, projectName: string, db: PrismaClient) {
    return this.create(
      userId,
      'Task assigned',
      `You have been assigned: "${taskTitle}" in project "${projectName}".`,
      db,
      { type: 'info', category: 'task', actionUrl: '/projects' },
    ).catch(() => {});
  }

  taskDueSoon(userId: string, taskTitle: string, dueDate: string, db: PrismaClient) {
    return this.create(
      userId,
      'Task due soon',
      `"${taskTitle}" is due on ${dueDate}. Please complete it on time.`,
      db,
      { type: 'warning', category: 'task', actionUrl: '/projects' },
    ).catch(() => {});
  }

  // ── Assets ─────────────────────────────────────────────────────────────────

  assetAssigned(userId: string, assetName: string, assetId: string, db: PrismaClient) {
    return this.create(
      userId,
      'Asset assigned to you',
      `The asset "${assetName}" has been assigned to you. Please acknowledge receipt.`,
      db,
      { type: 'info', category: 'asset', actionUrl: '/assets' },
    ).catch(() => {});
  }

  assetUnassigned(userId: string, assetName: string, db: PrismaClient) {
    return this.create(
      userId,
      'Asset unassigned',
      `The asset "${assetName}" has been unassigned from you.`,
      db,
      { type: 'warning', category: 'asset', actionUrl: '/assets' },
    ).catch(() => {});
  }

  // ── Disciplinary ──────────────────────────────────────────────────────────

  disciplinaryActionIssued(userId: string, type: string, db: PrismaClient) {
    const label = type.replace(/_/g, ' ').toLowerCase();
    return this.create(
      userId,
      'Disciplinary action issued',
      `A ${label} has been issued against you. Please check your profile for details.`,
      db,
      { type: 'error', category: 'disciplinary', actionUrl: '/profile' },
    ).catch(() => {});
  }

  // ── Offboarding ───────────────────────────────────────────────────────────

  offboardingStarted(userId: string, db: PrismaClient) {
    return this.create(
      userId,
      'Offboarding process started',
      'Your offboarding process has been initiated. Please complete all assigned tasks.',
      db,
      { type: 'warning', category: 'offboarding', actionUrl: '/offboarding' },
    ).catch(() => {});
  }

  offboardingTaskAssigned(userId: string, taskTitle: string, db: PrismaClient) {
    return this.create(
      userId,
      'Offboarding task assigned',
      `You have been assigned an offboarding task: "${taskTitle}".`,
      db,
      { type: 'info', category: 'offboarding', actionUrl: '/offboarding' },
    ).catch(() => {});
  }

  // ── Announcements ─────────────────────────────────────────────────────────

  /** Notify multiple users about a new announcement (fire-and-forget fan-out). */
  async announcementPublished(
    userIds: string[],
    title: string,
    db: PrismaClient,
  ) {
    if (userIds.length === 0) return;
    const message = `"${title}" — click to read.`;
    const data = userIds.map((userId) => ({
      userId,
      title: 'New announcement',
      message,
      type: 'info' as NotifType,
      category: 'announcement' as NotifCategory,
      actionUrl: '/announcements',
      isRead: false,
      createdAt: new Date(),
    }));
    await db.notification.createMany({ data, skipDuplicates: true }).catch(() => {});
    pushService
      .sendToMany(userIds, { title: 'New announcement', body: message, url: '/announcements' }, db)
      .catch(() => {});
  }

  // ── Performance ───────────────────────────────────────────────────────────

  performanceReviewAssigned(userId: string, cycleName: string, db: PrismaClient) {
    return this.create(
      userId,
      'Performance review assigned',
      `You have a new review to complete in the "${cycleName}" cycle.`,
      db,
      { type: 'info', category: 'performance', actionUrl: '/performance-reviews' },
    ).catch(() => {});
  }
}
