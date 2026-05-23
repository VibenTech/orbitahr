import type { PrismaClient, AttendanceRules } from '@prisma/tenant-client';

export class AttendanceRulesService {
  async getAttendanceRules(db: PrismaClient): Promise<AttendanceRules | null> {
    return db.attendanceRules.findFirst();
  }

  /** Returns persisted rules, creating defaults when none exist (all GET surfaces behave the same). */
  async ensureAttendanceRules(db: PrismaClient): Promise<AttendanceRules> {
    const existing = await this.getAttendanceRules(db);
    if (existing) return existing;
    return this.upsertAttendanceRules({}, db);
  }

  async upsertAttendanceRules(rulesData: Partial<AttendanceRules>, db: PrismaClient): Promise<AttendanceRules> {
    const existing = await db.attendanceRules.findFirst();

    // Filter out undefined values
    const filtered = Object.fromEntries(Object.entries(rulesData).filter(([, v]) => v !== undefined));

    if (existing) {
      return db.attendanceRules.update({ where: { id: existing.id }, data: filtered as any });
    }

    const defaults = this.getDefaultRules();
    return db.attendanceRules.create({ data: { ...defaults, ...filtered } as any });
  }

  async updateAttendanceRules(rulesData: Partial<AttendanceRules>, db: PrismaClient): Promise<AttendanceRules> {
    return this.upsertAttendanceRules(rulesData, db);
  }

  async resetAttendanceRules(db: PrismaClient): Promise<AttendanceRules> {
    return this.upsertAttendanceRules(this.getDefaultRules(), db);
  }

  getDefaultRules(): Partial<AttendanceRules> {
    return {
      standardCheckInTime: '09:00',
      standardCheckOutTime: '18:00',
      lateThreshold: '15',
      halfDayThreshold: '4.0',
      workingHoursPerDay: 8.0,
      breakDurationMinutes: 60,
      gracePeriodMinutes: 5,
      weekendWorking: false,
      holidayWorking: false,
      flexibleTimings: false,
      remoteWorkAllowed: false,
      maxLateArrivalsPerMonth: 3,
      autoMarkAbsentAfterHours: 2.0,
      overtimeThreshold: 8.0,
      overtimeMultiplier: 1.5,
      workingDays: [1, 2, 3, 4, 5],
      workingHoursStart: '08:00',
      workingHoursEnd: '20:00',
      requireLocationCheckIn: false,
      sendLateNotifications: true,
      sendOvertimeNotifications: true,
      requireManagerLeaveApproval: true,
      requireHrLeaveApproval: true,
      requireAdminLeaveApproval: false,
      autoCheckOutEnabled: false,
      autoCheckOutTime: '19:00',
    };
  }

  validateCheckInTime(checkInTime: Date, rules: AttendanceRules) {
    const validationNotes: string[] = [];
    const [standardHour, standardMinute] = (rules.standardCheckInTime || '09:00').split(':').map(Number);
    const standardCheckInTime = new Date(checkInTime);
    standardCheckInTime.setHours(standardHour || 9, standardMinute || 0, 0, 0);

    const dayOfWeek = checkInTime.getDay();
    const workingDays = (rules.workingDays as number[]) || [1, 2, 3, 4, 5];
    const isWeekend = !workingDays.includes(dayOfWeek);
    const isHoliday = false;

    const timeDiff = checkInTime.getTime() - standardCheckInTime.getTime();
    const minutesDiff = Math.floor(timeDiff / (1000 * 60));
    const gracePeriod = rules.gracePeriodMinutes || 5;

    let isLate = false, lateMinutes = 0, isEarly = false, earlyMinutes = 0;
    if (minutesDiff > gracePeriod) {
      isLate = true; lateMinutes = minutesDiff;
      validationNotes.push(`Late by ${lateMinutes} minutes`);
    } else if (minutesDiff < -gracePeriod) {
      isEarly = true; earlyMinutes = Math.abs(minutesDiff);
      validationNotes.push(`Early by ${earlyMinutes} minutes`);
    }
    if (isWeekend && !rules.weekendWorking) validationNotes.push('Working on weekend (not allowed by policy)');
    if (isHoliday && !rules.holidayWorking) validationNotes.push('Working on holiday (not allowed by policy)');
    if (!rules.flexibleTimings && (isLate || isEarly)) validationNotes.push('Flexible timings not allowed');

    const isValid = (!isWeekend || rules.weekendWorking) && (!isHoliday || rules.holidayWorking) &&
      (rules.flexibleTimings || (!isLate && !isEarly));

    return { isValid, isLate, lateMinutes, isEarly, earlyMinutes, isWeekend, isHoliday, validationNotes };
  }

  validateCheckOutTime(checkOutTime: Date, checkInTime: Date, rules: AttendanceRules) {
    const validationNotes: string[] = [];
    const timeDiff = checkOutTime.getTime() - checkInTime.getTime();
    const totalHours = Math.floor(timeDiff / (1000 * 60)) / 60;
    const workingHoursPerDay = rules.workingHoursPerDay || 8.0;
    const overtimeBaseline =
      rules.overtimeThreshold != null && rules.overtimeThreshold > 0
        ? rules.overtimeThreshold
        : workingHoursPerDay;
    const regularHours = Math.min(totalHours, overtimeBaseline);
    const overtimeHours = Math.max(0, totalHours - overtimeBaseline);
    const isOvertime = overtimeHours > 0;
    const halfDayThreshold = parseFloat(rules.halfDayThreshold);
    const isHalfDay = totalHours < halfDayThreshold;

    if (isOvertime) validationNotes.push(`Overtime: ${overtimeHours.toFixed(2)} hours`);
    if (isHalfDay) validationNotes.push(`Half day: ${totalHours.toFixed(2)} hours (threshold: ${halfDayThreshold} hours)`);
    if (totalHours > 12) validationNotes.push('Very long working day (>12 hours)');

    return { isValid: totalHours >= 0 && totalHours <= 24, totalHours, regularHours, overtimeHours, isOvertime, isHalfDay, validationNotes };
  }

  calculateOvertimePay(regularHours: number, overtimeHours: number, hourlyRate: number, rules: AttendanceRules) {
    const regularPay = regularHours * hourlyRate;
    const overtimePay = overtimeHours * hourlyRate * rules.overtimeMultiplier;
    return { regularPay, overtimePay, totalPay: regularPay + overtimePay };
  }

  getAttendanceStatus(checkInTime: Date | null, checkOutTime: Date | null, rules: AttendanceRules, isHoliday = false) {
    if (!checkInTime) return { status: 'ABSENT' as const, reason: 'No check-in recorded' };
    if (isHoliday && !rules.holidayWorking) return { status: 'ABSENT' as const, reason: 'Holiday - working not allowed' };

    const dayOfWeek = checkInTime.getDay();
    const workingDays = rules.workingDays as number[];
    const isWeekend = !workingDays.includes(dayOfWeek);
    if (isWeekend && !rules.weekendWorking) return { status: 'ABSENT' as const, reason: 'Weekend - working not allowed' };

    const checkInValidation = this.validateCheckInTime(checkInTime, rules);

    if (!checkOutTime) {
      const hoursSinceCheckIn = (Date.now() - checkInTime.getTime()) / 3600000;
      if (hoursSinceCheckIn > rules.autoMarkAbsentAfterHours) return { status: 'ABSENT' as const, reason: 'No check-out recorded within allowed time' };
      if (checkInValidation.isLate) return { status: 'LATE' as const, reason: `Late by ${checkInValidation.lateMinutes} minutes` };
      return { status: 'PRESENT' as const, reason: 'Checked in, no check-out yet' };
    }

    const checkOutValidation = this.validateCheckOutTime(checkOutTime, checkInTime, rules);
    if (!checkOutValidation.isValid) return { status: 'ABSENT' as const, reason: 'Invalid check-out time' };
    if (checkInValidation.isLate) return { status: 'LATE' as const, reason: `Late by ${checkInValidation.lateMinutes} minutes` };
    if (checkOutValidation.isHalfDay) return { status: 'HALF_DAY' as const, reason: `Half day: ${checkOutValidation.totalHours.toFixed(2)} hours` };
    return { status: 'PRESENT' as const, reason: 'Full day present' };
  }

  validateLocation(checkInLatitude: number, checkInLongitude: number, rules: AttendanceRules) {
    if (!rules.requireLocationCheckIn || !rules.officeLatitude || !rules.officeLongitude) {
      return { isValid: true, distance: 0, reason: 'Location validation not required', requiresApproval: false };
    }

    const R = 6371e3;
    const φ1 = (rules.officeLatitude * Math.PI) / 180;
    const φ2 = (checkInLatitude * Math.PI) / 180;
    const Δφ = ((checkInLatitude - rules.officeLatitude) * Math.PI) / 180;
    const Δλ = ((checkInLongitude - rules.officeLongitude) * Math.PI) / 180;
    const a = Math.sin(Δφ / 2) ** 2 + Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) ** 2;
    const distance = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const allowedRadius = rules.allowedCheckInRadius || 100;
    const isValid = distance <= allowedRadius;

    return {
      isValid,
      distance,
      reason: isValid
        ? `Location valid (${distance.toFixed(0)}m from office)`
        : `Location invalid (${distance.toFixed(0)}m from office, max allowed: ${allowedRadius}m)`,
      requiresApproval: !isValid,
    };
  }
}
