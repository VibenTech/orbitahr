import type { PrismaClient, Attendance, AttendanceStatus } from '@prisma/tenant-client'
import { AttendanceRulesService } from './attendanceRulesService'

/** Optional payload for check-in; keeps `db` as the final required argument (repo convention). */
export type EnhancedAttendanceCheckInOptions = {
  location?: string
  latitude?: number
  longitude?: number
  notes?: string
  locationValidation?: {
    isValid: boolean
    isWithinRadius: boolean
    distance: number
    reason: string
    requiresApproval: boolean
  }
}

export type EnhancedAttendanceCheckOutOptions = {
  location?: string
  latitude?: number
  longitude?: number
  notes?: string
}

export class EnhancedAttendanceService {
  private rulesService: AttendanceRulesService

  constructor() {
    this.rulesService = new AttendanceRulesService()
  }

  // Check in with rules validation
  async checkIn(
    userId: string,

    checkInTime: Date,
    opts: EnhancedAttendanceCheckInOptions = {},
    db: PrismaClient
  ): Promise<{
    success: boolean
    attendance?: Attendance
    validation?: any
    message: string
  }> {
    const { location, latitude, longitude, notes } = opts
    try {
      // Get attendance rules, auto-creating defaults if none exist yet
      let rules = await this.rulesService.getAttendanceRules(db)
      if (!rules) {
        rules = await this.rulesService.upsertAttendanceRules({}, db)
      }

      // Check if already checked in today
      const today = new Date()
      today.setHours(0, 0, 0, 0)
      const tomorrow = new Date(today)
      tomorrow.setDate(tomorrow.getDate() + 1)

      const existingAttendance = await db.attendance.findFirst({
        where: {
          userId,
          date: {
            gte: today,
            lt: tomorrow
          }
        }
      })

      if (existingAttendance && existingAttendance.checkIn) {
        return {
          success: false,
          message: 'Already checked in today'
        }
      }

      // Validate check-in time against rules
      const checkInValidation = this.rulesService.validateCheckInTime(checkInTime, rules)

      // Validate location if required
      let locationValidation = { isValid: true, distance: 0, reason: 'Location validation not required', requiresApproval: false }
      if (rules.requireLocationCheckIn && latitude && longitude) {
        locationValidation = this.rulesService.validateLocation(latitude, longitude, rules)
      }

      // Check if it's a holiday
      const isHoliday = await this.isHoliday(checkInTime, db)

      // Validate working days - prevent check-in on non-working days
      const dayOfWeek = checkInTime.getDay()
      const workingDays = rules.workingDays as number[]
      const isWeekend = !workingDays.includes(dayOfWeek)

      if (isWeekend && !rules.weekendWorking) {
        return {
          success: false,
          message: `Check-in not allowed on ${this.getDayName(dayOfWeek)}. Working days are: ${this.getWorkingDaysNames(workingDays)}`
        }
      }

      // Check if it's a holiday and holiday working is not allowed
      if (isHoliday && !rules.holidayWorking) {
        return {
          success: false,
          message: 'Check-in not allowed on holidays. Please contact your administrator if you need to work on holidays.'
        }
      }

      // Get attendance status
      const statusResult = this.rulesService.getAttendanceStatus(
        checkInTime,
        null,
        rules,
        isHoliday
      )

      const needsLateApproval = checkInValidation.isLate
      const needsLocationApproval =
        rules.requireLocationCheckIn &&
        latitude != null &&
        longitude != null &&
        locationValidation.requiresApproval
      const requiresApproval = needsLateApproval || needsLocationApproval

      // Create or update attendance record
      const attendanceData = {
        userId,
        date: checkInTime,
        checkIn: checkInTime,
        status: statusResult.status as AttendanceStatus,
        notes: notes || statusResult.reason,
        isLate: checkInValidation.isLate,
        isEarly: checkInValidation.isEarly,
        isWeekend: checkInValidation.isWeekend,
        isHoliday,
        isRemote: !locationValidation.isValid && rules.remoteWorkAllowed,
        lateMinutes: checkInValidation.lateMinutes,
        earlyMinutes: checkInValidation.earlyMinutes,
        checkInLocation: location,
        checkInLatitude: latitude,
        checkInLongitude: longitude,
        requiresApproval,
        ...(requiresApproval
          ? {
              approvalStatus: 'PENDING' as const,
              approvedBy: null,
              approvedAt: null,
              approvalNotes: null,
            }
          : {}),
        rulesApplied: {
          checkInValidation,
          locationValidation,
          statusResult
        },
        validationNotes: [
          ...checkInValidation.validationNotes,
          locationValidation.reason
        ].join('; ')
      }

      const attendance = await db.attendance.upsert({
        where: {
          userId_date: {
            userId,
            date: checkInTime
          }
        },
        update: attendanceData,
        create: attendanceData
      })

      return {
        success: true,
        attendance,
        validation: {
          checkInValidation,
          locationValidation,
          statusResult
        },
        message: `Checked in successfully. ${statusResult.reason}`
      }

    } catch (error) {
      console.error('Error checking in:', error)
      return {
        success: false,
        message: 'Failed to check in'
      }
    }
  }

  // Check out with rules validation and overtime calculation
  async checkOut(
    userId: string,

    checkOutTime: Date,
    opts: EnhancedAttendanceCheckOutOptions = {},
    db: PrismaClient
  ): Promise<{
    success: boolean
    attendance?: Attendance
    validation?: any
    overtimeCalculation?: any
    message: string
  }> {
    const { location, latitude, longitude, notes } = opts
    try {
      // Get attendance rules, auto-creating defaults if none exist yet
      let rules = await this.rulesService.getAttendanceRules(db)
      if (!rules) {
        rules = await this.rulesService.upsertAttendanceRules({}, db)
      }

      // Find today's attendance record
      const today = new Date()
      today.setHours(0, 0, 0, 0)
      const tomorrow = new Date(today)
      tomorrow.setDate(tomorrow.getDate() + 1)

      const existingAttendance = await db.attendance.findFirst({
        where: {
          userId,
          date: {
            gte: today,
            lt: tomorrow
          }
        }
      })

      if (!existingAttendance || !existingAttendance.checkIn) {
        return {
          success: false,
          message: 'No check-in record found for today'
        }
      }

      if (existingAttendance.checkOut) {
        return {
          success: false,
          message: 'Already checked out today'
        }
      }

      // Validate check-out time against rules
      const checkOutValidation = this.rulesService.validateCheckOutTime(
        checkOutTime,
        existingAttendance.checkIn,
        rules
      )

      // Validate location if required
      let locationValidation = {
        isValid: true,
        distance: 0,
        reason: 'Location validation not required',
        requiresApproval: false,
      }
      if (rules.requireLocationCheckIn && latitude && longitude) {
        locationValidation = this.rulesService.validateLocation(latitude, longitude, rules)
      }

      // Check if it's a holiday
      const isHoliday = await this.isHoliday(checkOutTime, db)

      // Validate working days - prevent check-out on non-working days
      const dayOfWeek = checkOutTime.getDay()
      const workingDays = rules.workingDays as number[]
      const isWeekend = !workingDays.includes(dayOfWeek)

      if (isWeekend && !rules.weekendWorking) {
        return {
          success: false,
          message: `Check-out not allowed on ${this.getDayName(dayOfWeek)}. Working days are: ${this.getWorkingDaysNames(workingDays)}`
        }
      }

      // Check if it's a holiday and holiday working is not allowed
      if (isHoliday && !rules.holidayWorking) {
        return {
          success: false,
          message: 'Check-out not allowed on holidays. Please contact your administrator if you need to work on holidays.'
        }
      }

      // Get final attendance status
      const statusResult = this.rulesService.getAttendanceStatus(
        existingAttendance.checkIn,
        checkOutTime,
        rules,
        isHoliday
      )

      // Calculate overtime
      const overtimeCalculation = {
        totalHours: checkOutValidation.totalHours,
        regularHours: checkOutValidation.regularHours,
        overtimeHours: checkOutValidation.overtimeHours,
        isOvertime: checkOutValidation.isOvertime,
        isHalfDay: checkOutValidation.isHalfDay
      }

      const existingRulesApplied = (existingAttendance.rulesApplied as Record<string, any> | null) ?? {}
      const totalBreakMs = typeof existingRulesApplied['totalBreakMs'] === 'number' ? existingRulesApplied['totalBreakMs'] : 0
      const breakStartTime = existingRulesApplied['breakStartTime']
      const activeBreakMs =
        typeof breakStartTime === 'string'
          ? Math.max(0, checkOutTime.getTime() - new Date(breakStartTime).getTime())
          : 0
      const finalTotalBreakMs = totalBreakMs + activeBreakMs

      const needsOvertimeApproval = checkOutValidation.isOvertime
      const needsCheckoutLocationApproval =
        rules.requireLocationCheckIn &&
        latitude != null &&
        longitude != null &&
        locationValidation.requiresApproval
      const needsApproval =
        needsOvertimeApproval ||
        needsCheckoutLocationApproval ||
        existingAttendance.requiresApproval

      // Update attendance record
      const updatedAttendance = await db.attendance.update({
        where: { id: existingAttendance.id },
        data: {
          checkOut: checkOutTime,
          status: statusResult.status as AttendanceStatus,
          notes: notes || statusResult.reason,
          isOvertime: checkOutValidation.isOvertime,
          isHalfDay: checkOutValidation.isHalfDay,
          totalHours: checkOutValidation.totalHours,
          regularHours: checkOutValidation.regularHours,
          overtimeHours: checkOutValidation.overtimeHours,
          ...(needsApproval
            ? {
                requiresApproval: true,
                approvalStatus: 'PENDING' as const,
                approvedBy: null,
                approvedAt: null,
                approvalNotes: null,
              }
            : checkOutValidation.isOvertime === false && existingAttendance.isOvertime
              ? {
                  isOvertime: false,
                  overtimeHours: 0,
                  requiresApproval: existingAttendance.requiresApproval,
                }
              : needsApproval === false && !existingAttendance.requiresApproval
                ? { requiresApproval: false }
                : {}),
          breakDuration: Math.floor(finalTotalBreakMs / (1000 * 60)),
          checkOutLocation: location,
          checkOutLatitude: latitude,
          checkOutLongitude: longitude,
          rulesApplied: {
            ...existingRulesApplied,
            checkOutValidation,
            locationValidation,
            statusResult,
            breakActive: false,
            breakStartTime: null,
            totalBreakMs: finalTotalBreakMs
          },
          validationNotes: [
            existingAttendance.validationNotes,
            ...checkOutValidation.validationNotes,
            locationValidation.reason
          ].filter(Boolean).join('; ')
        }
      })

      return {
        success: true,
        attendance: updatedAttendance,
        validation: {
          checkOutValidation,
          locationValidation,
          statusResult
        },
        overtimeCalculation,
        message: `Checked out successfully. ${statusResult.reason}`
      }

    } catch (error) {
      console.error('Error checking out:', error)
      return {
        success: false,
        message: 'Failed to check out'
      }
    }
  }

  async startBreak(
    userId: string,
    db: PrismaClient
  ): Promise<{ success: boolean; attendance?: Attendance; message: string }> {
    try {
      const today = new Date()
      today.setHours(0, 0, 0, 0)
      const tomorrow = new Date(today)
      tomorrow.setDate(tomorrow.getDate() + 1)

      const attendance = await db.attendance.findFirst({
        where: {
          userId,
          date: {
            gte: today,
            lt: tomorrow
          }
        }
      })

      if (!attendance || !attendance.checkIn) {
        return { success: false, message: 'You must check in before starting a break' }
      }

      if (attendance.checkOut) {
        return { success: false, message: 'Cannot start break after check-out' }
      }

      const rulesApplied = (attendance.rulesApplied as Record<string, any> | null) ?? {}
      if (rulesApplied['breakActive']) {
        return { success: false, message: 'Break already started' }
      }

      const updatedAttendance = await db.attendance.update({
        where: { id: attendance.id },
        data: {
          rulesApplied: {
            ...rulesApplied,
            breakActive: true,
            breakStartTime: new Date().toISOString()
          }
        }
      })

      return { success: true, attendance: updatedAttendance, message: 'Break started successfully' }
    } catch (error) {
      console.error('Error starting break:', error)
      return { success: false, message: 'Failed to start break' }
    }
  }

  async endBreak(
    userId: string,
    db: PrismaClient
  ): Promise<{ success: boolean; attendance?: Attendance; message: string }> {
    try {
      const today = new Date()
      today.setHours(0, 0, 0, 0)
      const tomorrow = new Date(today)
      tomorrow.setDate(tomorrow.getDate() + 1)

      const attendance = await db.attendance.findFirst({
        where: {
          userId,
          date: {
            gte: today,
            lt: tomorrow
          }
        }
      })

      if (!attendance || !attendance.checkIn || attendance.checkOut) {
        return { success: false, message: 'No active attendance session found' }
      }

      const rulesApplied = (attendance.rulesApplied as Record<string, any> | null) ?? {}
      if (!rulesApplied['breakActive'] || !rulesApplied['breakStartTime']) {
        return { success: false, message: 'No active break to end' }
      }

      const breakStart = new Date(rulesApplied['breakStartTime'])
      const currentBreakMs = Math.max(0, Date.now() - breakStart.getTime())
      const totalBreakMs = typeof rulesApplied['totalBreakMs'] === 'number' ? rulesApplied['totalBreakMs'] : 0
      const nextTotalBreakMs = totalBreakMs + currentBreakMs

      const updatedAttendance = await db.attendance.update({
        where: { id: attendance.id },
        data: {
          breakDuration: Math.floor(nextTotalBreakMs / (1000 * 60)),
          rulesApplied: {
            ...rulesApplied,
            breakActive: false,
            breakStartTime: null,
            totalBreakMs: nextTotalBreakMs
          }
        }
      })

      return { success: true, attendance: updatedAttendance, message: 'Break ended successfully' }
    } catch (error) {
      console.error('Error ending break:', error)
      return { success: false, message: 'Failed to end break' }
    }
  }

  // Get attendance summary with rules validation
  async getAttendanceSummary(
    userId: string,

    startDate: Date,
    endDate: Date,
    db: PrismaClient
  ): Promise<{
    totalDays: number
    presentDays: number
    lateDays: number
    halfDays: number
    absentDays: number
    totalHours: number
    regularHours: number
    overtimeHours: number
    averageHoursPerDay: number
    lateCount: number
    rulesViolations: any[]
  }> {
    const attendances = await db.attendance.findMany({
      where: {
        userId,
        date: {
          gte: startDate,
          lte: endDate
        }
      },
      orderBy: { date: 'asc' }
    })

    const rules = await this.rulesService.getAttendanceRules(db)
    const rulesViolations: any[] = []

    let totalDays = 0
    let presentDays = 0
    let lateDays = 0
    let halfDays = 0
    let absentDays = 0
    let totalHours = 0
    let regularHours = 0
    let overtimeHours = 0
    let lateCount = 0

    // Process each attendance record
    for (const attendance of attendances) {
      totalDays++

      switch (attendance.status) {
        case 'PRESENT':
          presentDays++
          break
        case 'LATE':
          lateDays++
          lateCount++
          break
        case 'HALF_DAY':
          halfDays++
          break
        case 'ABSENT':
          absentDays++
          break
      }

      if (attendance.totalHours) {
        totalHours += attendance.totalHours
        regularHours += attendance.regularHours || 0
        overtimeHours += attendance.overtimeHours || 0
      }

      // Check for rules violations
      if (attendance.isLate && rules) {
        const lateThreshold = parseInt(rules.lateThreshold)
        if (attendance.lateMinutes && attendance.lateMinutes > lateThreshold) {
          rulesViolations.push({
            date: attendance.date,
            type: 'LATE_ARRIVAL',
            severity: attendance.lateMinutes > lateThreshold * 2 ? 'HIGH' : 'MEDIUM',
            description: `Late by ${attendance.lateMinutes} minutes (threshold: ${lateThreshold} minutes)`
          })
        }
      }

      if (attendance.isOvertime && rules) {
        const overtimeThreshold = rules.overtimeThreshold
        if (attendance.overtimeHours && attendance.overtimeHours > overtimeThreshold) {
          rulesViolations.push({
            date: attendance.date,
            type: 'EXCESSIVE_OVERTIME',
            severity: 'HIGH',
            description: `Overtime: ${attendance.overtimeHours.toFixed(2)} hours (threshold: ${overtimeThreshold} hours)`
          })
        }
      }
    }

    const averageHoursPerDay = totalDays > 0 ? totalHours / totalDays : 0

    return {
      totalDays,
      presentDays,
      lateDays,
      halfDays,
      absentDays,
      totalHours,
      regularHours,
      overtimeHours,
      averageHoursPerDay,
      lateCount,
      rulesViolations
    }
  }

  // Check if a date is a holiday
  private async isHoliday(date: Date, db: PrismaClient): Promise<boolean> {
    const dayStart = new Date(date.getFullYear(), date.getMonth(), date.getDate())
    const dayEnd = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1)
    const holiday = await (db as any).publicHoliday.findFirst({
      where: {
        startDate: { lt: dayEnd },
        endDate: { gte: dayStart },
      }
    })

    return !!holiday
  }

  // Get overtime calculation for payroll
  async getOvertimeCalculation(
    userId: string,

    startDate: Date,
    endDate: Date,
    hourlyRate: number,
    db: PrismaClient
  ): Promise<{
    regularHours: number
    overtimeHours: number
    regularPay: number
    overtimePay: number
    totalPay: number
    breakdown: any[]
  }> {
    const rules = await this.rulesService.getAttendanceRules(db)
    if (!rules) {
      throw new Error('Attendance rules not configured')
    }

    const attendances = await db.attendance.findMany({
      where: {
        userId,
        date: {
          gte: startDate,
          lte: endDate
        },
        checkOut: { not: null },
        isOvertime: true,
        approvalStatus: 'APPROVED',
        overtimeHours: { gt: 0 },
      }
    })

    const manualApproved = await db.overtimeRequest.findMany({
      where: {
        userId,
        status: 'APPROVED',
        workDate: { gte: startDate, lte: endDate },
        overtimeHours: { gt: 0 },
      },
    })

    let totalRegularHours = 0
    let totalOvertimeHours = 0
    const breakdown: any[] = []

    for (const attendance of attendances) {
      const regularHours = attendance.regularHours || 0
      const overtimeHours = attendance.overtimeHours || 0

      totalRegularHours += regularHours
      totalOvertimeHours += overtimeHours

      const calculation = this.rulesService.calculateOvertimePay(
        regularHours,
        overtimeHours,
        hourlyRate,
        rules
      )

      breakdown.push({
        source: 'ATTENDANCE',
        date: attendance.date,
        regularHours,
        overtimeHours,
        regularPay: calculation.regularPay,
        overtimePay: calculation.overtimePay,
        totalPay: calculation.totalPay
      })
    }

    for (const manual of manualApproved) {
      totalOvertimeHours += manual.overtimeHours
      const calculation = this.rulesService.calculateOvertimePay(
        0,
        manual.overtimeHours,
        hourlyRate,
        rules
      )
      breakdown.push({
        source: 'MANUAL',
        date: manual.workDate,
        regularHours: 0,
        overtimeHours: manual.overtimeHours,
        regularPay: 0,
        overtimePay: calculation.overtimePay,
        totalPay: calculation.overtimePay,
        reason: manual.reason,
      })
    }

    const totalCalculation = this.rulesService.calculateOvertimePay(
      totalRegularHours,
      totalOvertimeHours,
      hourlyRate,
      rules
    )

    return {
      regularHours: totalRegularHours,
      overtimeHours: totalOvertimeHours,
      regularPay: totalCalculation.regularPay,
      overtimePay: totalCalculation.overtimePay,
      totalPay: totalCalculation.totalPay,
      breakdown
    }
  }

  // Helper method to get day name from day number
  private getDayName(dayOfWeek: number): string {
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
    return days[dayOfWeek] || 'Unknown'
  }

  // Helper method to get working days names
  private getWorkingDaysNames(workingDays: number[]): string {
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
    return workingDays.map(day => dayNames[day] || 'Unknown').join(', ')
  }
}
