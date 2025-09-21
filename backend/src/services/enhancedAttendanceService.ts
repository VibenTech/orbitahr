import { PrismaClient } from '@prisma/client'
import type { Attendance, AttendanceRules, AttendanceStatus } from '@prisma/client'
import { AttendanceRulesService } from './attendanceRulesService'

export class EnhancedAttendanceService {
  private rulesService: AttendanceRulesService

  constructor(private prisma: PrismaClient) {
    this.rulesService = new AttendanceRulesService()
  }

  // Check in with rules validation
  async checkIn(
    userId: string,
    companyId: string,
    checkInTime: Date,
    location?: string,
    latitude?: number,
    longitude?: number,
    notes?: string,
    locationValidation?: {
      isValid: boolean
      isWithinRadius: boolean
      distance: number
      reason: string
      requiresApproval: boolean
    }
  ): Promise<{
    success: boolean
    attendance?: Attendance
    validation?: any
    message: string
  }> {
    try {
      // Get attendance rules
      const rules = await this.rulesService.getAttendanceRules(companyId)
      if (!rules) {
        return {
          success: false,
          message: 'Attendance rules not configured for this company'
        }
      }

      // Check if already checked in today
      const today = new Date()
      today.setHours(0, 0, 0, 0)
      const tomorrow = new Date(today)
      tomorrow.setDate(tomorrow.getDate() + 1)

      const existingAttendance = await this.prisma.attendance.findFirst({
        where: {
          userId,
          companyId,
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
      let computedLocationValidation = { isValid: true, distance: 0, reason: 'Location validation not required', requiresApproval: false }
      if (rules.requireLocationCheckIn && latitude && longitude) {
        computedLocationValidation = this.rulesService.validateLocation(latitude, longitude, rules)
      }
      
      // Use frontend locationValidation if provided, otherwise use computed validation
      // Note: requiresApproval is always set to false for now
      const finalLocationValidation = locationValidation ? 
        { ...computedLocationValidation, ...locationValidation, requiresApproval: false } : 
        computedLocationValidation

      // Check if it's a holiday
      const isHoliday = await this.isHoliday(checkInTime, companyId)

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

      // Create or update attendance record
      const attendanceData = {
        userId,
        companyId,
        date: checkInTime,
        checkIn: checkInTime,
        status: statusResult.status as AttendanceStatus,
        notes: notes || statusResult.reason,
        isLate: checkInValidation.isLate,
        isEarly: checkInValidation.isEarly,
        isWeekend: checkInValidation.isWeekend,
        isHoliday,
        isRemote: !finalLocationValidation.isValid && rules.remoteWorkAllowed,
        lateMinutes: checkInValidation.lateMinutes,
        earlyMinutes: checkInValidation.earlyMinutes,
        checkInLocation: location,
        checkInLatitude: latitude,
        checkInLongitude: longitude,
        requiresApproval: false,
        rulesApplied: {
          checkInValidation,
          locationValidation: finalLocationValidation,
          statusResult
        },
        validationNotes: [
          ...checkInValidation.validationNotes,
          finalLocationValidation.reason
        ].join('; ')
      }

      const attendance = await this.prisma.attendance.upsert({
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
          locationValidation: finalLocationValidation,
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
    companyId: string,
    checkOutTime: Date,
    location?: string,
    latitude?: number,
    longitude?: number,
    notes?: string
  ): Promise<{
    success: boolean
    attendance?: Attendance
    validation?: any
    overtimeCalculation?: any
    message: string
  }> {
    try {
      // Get attendance rules
      const rules = await this.rulesService.getAttendanceRules(companyId)
      if (!rules) {
        return {
          success: false,
          message: 'Attendance rules not configured for this company'
        }
      }

      // Find today's attendance record
      const today = new Date()
      today.setHours(0, 0, 0, 0)
      const tomorrow = new Date(today)
      tomorrow.setDate(tomorrow.getDate() + 1)

      const existingAttendance = await this.prisma.attendance.findFirst({
        where: {
          userId,
          companyId,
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
      let locationValidation = { isValid: true, distance: 0, reason: 'Location validation not required' }
      if (rules.requireLocationCheckIn && latitude && longitude) {
        locationValidation = this.rulesService.validateLocation(latitude, longitude, rules)
      }

      // Check if it's a holiday
      const isHoliday = await this.isHoliday(checkOutTime, companyId)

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

      // Update attendance record
      const updatedAttendance = await this.prisma.attendance.update({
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
          breakDuration: rules.breakDurationMinutes,
          checkOutLocation: location,
          checkOutLatitude: latitude,
          checkOutLongitude: longitude,
          rulesApplied: {
            ...(existingAttendance.rulesApplied as any),
            checkOutValidation,
            locationValidation,
            statusResult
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

  // Get attendance summary with rules validation
  async getAttendanceSummary(
    userId: string,
    companyId: string,
    startDate: Date,
    endDate: Date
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
    const attendances = await this.prisma.attendance.findMany({
      where: {
        userId,
        companyId,
        date: {
          gte: startDate,
          lte: endDate
        }
      },
      orderBy: { date: 'asc' }
    })

    const rules = await this.rulesService.getAttendanceRules(companyId)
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
  private async isHoliday(date: Date, companyId: string): Promise<boolean> {
    const holiday = await this.prisma.publicHoliday.findFirst({
      where: {
        companyId,
        date: {
          gte: new Date(date.getFullYear(), date.getMonth(), date.getDate()),
          lt: new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1)
        }
      }
    })

    return !!holiday
  }

  // Get overtime calculation for payroll
  async getOvertimeCalculation(
    userId: string,
    companyId: string,
    startDate: Date,
    endDate: Date,
    hourlyRate: number
  ): Promise<{
    regularHours: number
    overtimeHours: number
    regularPay: number
    overtimePay: number
    totalPay: number
    breakdown: any[]
  }> {
    const rules = await this.rulesService.getAttendanceRules(companyId)
    if (!rules) {
      throw new Error('Attendance rules not configured')
    }

    const attendances = await this.prisma.attendance.findMany({
      where: {
        userId,
        companyId,
        date: {
          gte: startDate,
          lte: endDate
        },
        checkOut: { not: null }
      }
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
        date: attendance.date,
        regularHours,
        overtimeHours,
        regularPay: calculation.regularPay,
        overtimePay: calculation.overtimePay,
        totalPay: calculation.totalPay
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
