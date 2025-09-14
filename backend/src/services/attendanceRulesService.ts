import { PrismaClient } from '@prisma/client'
import type { AttendanceRules } from '@prisma/client'

const prisma = new PrismaClient()

export class AttendanceRulesService {
  constructor() {}

  // Get attendance rules for a company
  async getAttendanceRules(companyId: string): Promise<AttendanceRules | null> {
    return await prisma.attendanceRules.findUnique({
      where: { companyId }
    })
  }

  // Create or update attendance rules
  async upsertAttendanceRules(companyId: string, rulesData: Partial<AttendanceRules>): Promise<AttendanceRules> {
    const { companyId: _, ...updateData } = rulesData
    
    // Filter out undefined values from updateData
    const filteredUpdateData = Object.fromEntries(
      Object.entries(updateData).filter(([_, value]) => value !== undefined)
    )
    
    // Get default rules and merge with provided data, filtering out undefined values
    const defaultRules = this.getDefaultRules()
    const filteredRulesData = Object.fromEntries(
      Object.entries(rulesData).filter(([_, value]) => value !== undefined)
    )
    
    const createData = {
      ...defaultRules,
      ...filteredRulesData,
      companyId
    }
    
    return await prisma.attendanceRules.upsert({
      where: { companyId },
      update: filteredUpdateData as any,
      create: createData as any
    })
  }

  // Update attendance rules
  async updateAttendanceRules(companyId: string, rulesData: Partial<AttendanceRules>): Promise<AttendanceRules> {
    return await this.upsertAttendanceRules(companyId, rulesData)
  }

  // Reset attendance rules to defaults
  async resetAttendanceRules(companyId: string): Promise<AttendanceRules> {
    const defaultRules = this.getDefaultRules()
    return await this.upsertAttendanceRules(companyId, defaultRules)
  }

  // Get default attendance rules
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
      workingDays: [1, 2, 3, 4, 5], // Monday to Friday
      workingHoursStart: '08:00',
      workingHoursEnd: '20:00',
      requireLocationCheckIn: false,
      sendLateNotifications: true,
      sendOvertimeNotifications: true
    }
  }

  // Validate check-in time against rules
  validateCheckInTime(checkInTime: Date, rules: AttendanceRules): {
    isValid: boolean
    isLate: boolean
    lateMinutes: number
    isEarly: boolean
    earlyMinutes: number
    isWeekend: boolean
    isHoliday: boolean
    validationNotes: string[]
  } {
    const validationNotes: string[] = []
    const checkInHour = checkInTime.getHours()
    const checkInMinute = checkInTime.getMinutes()
    const checkInTimeString = `${checkInHour.toString().padStart(2, '0')}:${checkInMinute.toString().padStart(2, '0')}`
    
    // Parse standard check-in time
    const [standardHour, standardMinute] = (rules.standardCheckInTime || '09:00').split(':').map(Number)
    const standardCheckInTime = new Date(checkInTime)
    standardCheckInTime.setHours(standardHour || 9, standardMinute || 0, 0, 0)
    
    // Check if it's weekend
    const dayOfWeek = checkInTime.getDay()
    const workingDays = (rules.workingDays as number[]) || [1, 2, 3, 4, 5]
    const isWeekend = !workingDays.includes(dayOfWeek)
    
    // Check if it's holiday (this would need to be checked against PublicHoliday table)
    const isHoliday = false // TODO: Implement holiday check
    
    // Calculate time differences
    const timeDiff = checkInTime.getTime() - standardCheckInTime.getTime()
    const minutesDiff = Math.floor(timeDiff / (1000 * 60))
    
    const lateThreshold = parseInt(rules.lateThreshold || '15')
    const gracePeriod = rules.gracePeriodMinutes || 5
    
    let isLate = false
    let lateMinutes = 0
    let isEarly = false
    let earlyMinutes = 0
    
    if (minutesDiff > gracePeriod) {
      isLate = true
      lateMinutes = minutesDiff
      validationNotes.push(`Late by ${lateMinutes} minutes`)
    } else if (minutesDiff < -gracePeriod) {
      isEarly = true
      earlyMinutes = Math.abs(minutesDiff)
      validationNotes.push(`Early by ${earlyMinutes} minutes`)
    }
    
    // Check weekend working policy
    if (isWeekend && !rules.weekendWorking) {
      validationNotes.push('Working on weekend (not allowed by policy)')
    }
    
    // Check holiday working policy
    if (isHoliday && !rules.holidayWorking) {
      validationNotes.push('Working on holiday (not allowed by policy)')
    }
    
    // Check flexible timings
    if (!rules.flexibleTimings && (isLate || isEarly)) {
      validationNotes.push('Flexible timings not allowed')
    }
    
    const isValid = (!isWeekend || rules.weekendWorking) && 
                   (!isHoliday || rules.holidayWorking) &&
                   (rules.flexibleTimings || (!isLate && !isEarly))
    
    return {
      isValid,
      isLate,
      lateMinutes,
      isEarly,
      earlyMinutes,
      isWeekend,
      isHoliday,
      validationNotes
    }
  }

  // Validate check-out time against rules
  validateCheckOutTime(checkOutTime: Date, checkInTime: Date, rules: AttendanceRules): {
    isValid: boolean
    totalHours: number
    regularHours: number
    overtimeHours: number
    isOvertime: boolean
    isHalfDay: boolean
    validationNotes: string[]
  } {
    const validationNotes: string[] = []
    
    // Calculate total hours worked
    const timeDiff = checkOutTime.getTime() - checkInTime.getTime()
    const totalMinutes = Math.floor(timeDiff / (1000 * 60))
    const totalHours = totalMinutes / 60
    
    // Parse standard check-out time
    const [standardHour, standardMinute] = (rules.standardCheckOutTime || '18:00').split(':').map(Number)
    const standardCheckOutTime = new Date(checkOutTime)
    standardCheckOutTime.setHours(standardHour || 18, standardMinute || 0, 0, 0)
    
    // Calculate regular hours (up to standard working hours)
    const workingHoursPerDay = rules.workingHoursPerDay || 8.0
    const regularHours = Math.min(totalHours, workingHoursPerDay)
    
    // Calculate overtime hours
    const overtimeHours = Math.max(0, totalHours - workingHoursPerDay)
    const isOvertime = overtimeHours > 0
    
    // Check half day threshold
    const halfDayThreshold = parseFloat(rules.halfDayThreshold)
    const isHalfDay = totalHours < halfDayThreshold
    
    if (isOvertime) {
      validationNotes.push(`Overtime: ${overtimeHours.toFixed(2)} hours`)
    }
    
    if (isHalfDay) {
      validationNotes.push(`Half day: ${totalHours.toFixed(2)} hours (threshold: ${halfDayThreshold} hours)`)
    }
    
    // Check if total hours is reasonable
    if (totalHours > 12) {
      validationNotes.push('Very long working day (>12 hours)')
    }
    
    const isValid = totalHours >= 0 && totalHours <= 24 // Basic validation
    
    return {
      isValid,
      totalHours,
      regularHours,
      overtimeHours,
      isOvertime,
      isHalfDay,
      validationNotes
    }
  }

  // Calculate overtime pay
  calculateOvertimePay(regularHours: number, overtimeHours: number, hourlyRate: number, rules: AttendanceRules): {
    regularPay: number
    overtimePay: number
    totalPay: number
  } {
    const regularPay = regularHours * hourlyRate
    const overtimePay = overtimeHours * hourlyRate * rules.overtimeMultiplier
    const totalPay = regularPay + overtimePay
    
    return {
      regularPay,
      overtimePay,
      totalPay
    }
  }

  // Get attendance status based on rules
  getAttendanceStatus(
    checkInTime: Date | null,
    checkOutTime: Date | null,
    rules: AttendanceRules,
    isHoliday: boolean = false
  ): {
    status: 'PRESENT' | 'ABSENT' | 'LATE' | 'HALF_DAY' | 'SICK_LEAVE' | 'VACATION'
    reason: string
  } {
    // If no check-in, mark as absent
    if (!checkInTime) {
      return {
        status: 'ABSENT',
        reason: 'No check-in recorded'
      }
    }
    
    // Check if it's a holiday and holiday working is not allowed
    if (isHoliday && !rules.holidayWorking) {
      return {
        status: 'ABSENT',
        reason: 'Holiday - working not allowed'
      }
    }
    
    // Check if it's weekend and weekend working is not allowed
    const dayOfWeek = checkInTime.getDay()
    const workingDays = rules.workingDays as number[]
    const isWeekend = !workingDays.includes(dayOfWeek)
    
    if (isWeekend && !rules.weekendWorking) {
      return {
        status: 'ABSENT',
        reason: 'Weekend - working not allowed'
      }
    }
    
    // Validate check-in time
    const checkInValidation = this.validateCheckInTime(checkInTime, rules)
    
    if (!checkInValidation.isValid) {
      return {
        status: 'ABSENT',
        reason: 'Invalid check-in time'
      }
    }
    
    // If no check-out, check if it's been too long
    if (!checkOutTime) {
      const hoursSinceCheckIn = (new Date().getTime() - checkInTime.getTime()) / (1000 * 60 * 60)
      
      if (hoursSinceCheckIn > rules.autoMarkAbsentAfterHours) {
        return {
          status: 'ABSENT',
          reason: 'No check-out recorded within allowed time'
        }
      }
      
      // If late, mark as late
      if (checkInValidation.isLate) {
        return {
          status: 'LATE',
          reason: `Late by ${checkInValidation.lateMinutes} minutes`
        }
      }
      
      return {
        status: 'PRESENT',
        reason: 'Checked in, no check-out yet'
      }
    }
    
    // Validate check-out time
    const checkOutValidation = this.validateCheckOutTime(checkOutTime, checkInTime, rules)
    
    if (!checkOutValidation.isValid) {
      return {
        status: 'ABSENT',
        reason: 'Invalid check-out time'
      }
    }
    
    // Determine final status
    if (checkInValidation.isLate) {
      return {
        status: 'LATE',
        reason: `Late by ${checkInValidation.lateMinutes} minutes`
      }
    }
    
    if (checkOutValidation.isHalfDay) {
      return {
        status: 'HALF_DAY',
        reason: `Half day: ${checkOutValidation.totalHours.toFixed(2)} hours`
      }
    }
    
    return {
      status: 'PRESENT',
      reason: 'Full day present'
    }
  }

  // Check if location is within allowed radius
  validateLocation(
    checkInLatitude: number,
    checkInLongitude: number,
    rules: AttendanceRules
  ): {
    isValid: boolean
    distance: number
    reason: string
    requiresApproval: boolean
  } {
    if (!rules.requireLocationCheckIn || !rules.officeLatitude || !rules.officeLongitude) {
      return {
        isValid: true,
        distance: 0,
        reason: 'Location validation not required',
        requiresApproval: false
      }
    }
    
    // Calculate distance using Haversine formula
    const R = 6371e3 // Earth's radius in meters
    const φ1 = (rules.officeLatitude * Math.PI) / 180
    const φ2 = (checkInLatitude * Math.PI) / 180
    const Δφ = ((checkInLatitude - rules.officeLatitude) * Math.PI) / 180
    const Δλ = ((checkInLongitude - rules.officeLongitude) * Math.PI) / 180
    
    const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
              Math.cos(φ1) * Math.cos(φ2) *
              Math.sin(Δλ / 2) * Math.sin(Δλ / 2)
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
    
    const distance = R * c // Distance in meters
    
    const allowedRadius = rules.allowedCheckInRadius || 100 // Default 100 meters
    const isValid = distance <= allowedRadius
    
    return {
      isValid,
      distance,
      reason: isValid 
        ? `Location valid (${distance.toFixed(0)}m from office)`
        : `Location invalid (${distance.toFixed(0)}m from office, max allowed: ${allowedRadius}m)`,
      requiresApproval: false
    }
  }
}