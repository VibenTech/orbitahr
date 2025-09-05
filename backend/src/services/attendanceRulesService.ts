import { PrismaClient, Prisma } from '@prisma/client';
import type { ApiResponse } from '../types';

const prisma = new PrismaClient();

// Default attendance rules
const DEFAULT_RULES = {
  standardCheckInTime: '09:00',
  standardCheckOutTime: '17:00',
  lateThreshold: '09:30',
  halfDayThreshold: '12:00',
  workingHoursPerDay: 8,
  breakDurationMinutes: 60,
  gracePeriodMinutes: 15,
  maxLateArrivalsPerMonth: 3,
  autoMarkAbsentAfterHours: 2,
  weekendWorking: false,
  holidayWorking: false,
  flexibleTimings: false,
  remoteWorkAllowed: false,
  overtimeThreshold: 8,
  overtimeMultiplier: 1.5
};

export interface AttendanceRulesData {
  companyId: string;
  standardCheckInTime: string; // Format: "09:00"
  standardCheckOutTime: string; // Format: "17:00"
  lateThreshold: string; // Format: "09:30" - after this time is considered late
  halfDayThreshold: string; // Format: "12:00" - after this time is half day
  workingHoursPerDay: number; // e.g., 8
  breakDurationMinutes: number; // e.g., 60
  gracePeriodMinutes: number; // e.g., 15 - grace period for late arrivals
  maxLateArrivalsPerMonth: number; // e.g., 3
  autoMarkAbsentAfterHours: number; // e.g., 2 - mark absent if no check-in after this many hours
  weekendWorking: boolean; // Whether weekends are working days
  holidayWorking: boolean; // Whether holidays are working days
  flexibleTimings: boolean; // Whether flexible timings are allowed
  remoteWorkAllowed: boolean; // Whether remote work is allowed
  overtimeThreshold: number; // Hours after which overtime is calculated
  overtimeMultiplier: number; // e.g., 1.5 for 1.5x pay
}

export class AttendanceRulesService {
  async getAttendanceRules(companyId: string): Promise<ApiResponse<any>> {
    try {
      const company = await prisma.company.findUnique({
        where: { id: companyId },
        select: { attendanceRules: true } as any
      });

      let rules = DEFAULT_RULES;
      
      // If company has custom rules stored, use them
      if (company?.attendanceRules) {
        try {
          const customRules = typeof company.attendanceRules === 'string' 
            ? JSON.parse(company.attendanceRules) 
            : company.attendanceRules;
          rules = { ...DEFAULT_RULES, ...customRules };
        } catch (error) {
          console.error('Error parsing attendance rules:', error);
          // Use default rules if parsing fails
        }
      }

      return {
        success: true,
        message: 'Attendance rules retrieved successfully',
        data: {
          companyId,
          ...rules
        }
      };
    } catch (error) {
      console.error('Error getting attendance rules:', error);
      return {
        success: false,
        message: 'Failed to retrieve attendance rules',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async updateAttendanceRules(companyId: string, data: Partial<AttendanceRulesData>): Promise<ApiResponse<any>> {
    try {
      // Get current rules
      const currentRules = await this.getAttendanceRules(companyId);
      if (!currentRules.success) {
        return currentRules;
      }

      // Merge with new data
      const updatedRules = { ...currentRules.data, ...data };

      // Update company with new rules
      await prisma.company.update({
        where: { id: companyId },
        data: {
          attendanceRules: updatedRules
        } as any
      });

      return {
        success: true,
        message: 'Attendance rules updated successfully',
        data: updatedRules
      };
    } catch (error) {
      console.error('Error updating attendance rules:', error);
      return {
        success: false,
        message: 'Failed to update attendance rules',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async resetAttendanceRules(companyId: string): Promise<ApiResponse<any>> {
    try {
      // Update company with default rules
      await prisma.company.update({
        where: { id: companyId },
        data: {
          attendanceRules: DEFAULT_RULES
        } as any
      });

      return {
        success: true,
        message: 'Attendance rules reset to default successfully',
        data: {
          companyId,
          ...DEFAULT_RULES
        }
      };
    } catch (error) {
      console.error('Error resetting attendance rules:', error);
      return {
        success: false,
        message: 'Failed to reset attendance rules',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  // Helper method to determine attendance status based on rules
  async determineAttendanceStatus(
    companyId: string,
    checkInTime?: Date,
    checkOutTime?: Date
  ): Promise<{ status: string; isLate: boolean; isHalfDay: boolean; workingHours: number }> {
    try {
      const rulesResponse = await this.getAttendanceRules(companyId);
      if (!rulesResponse.success) {
        return {
          status: 'PRESENT',
          isLate: false,
          isHalfDay: false,
          workingHours: 0
        };
      }

      const rules = rulesResponse.data;

      if (!checkInTime) {
        return {
          status: 'ABSENT',
          isLate: false,
          isHalfDay: false,
          workingHours: 0
        };
      }

      // Parse time strings
      const standardCheckIn = this.parseTimeString(rules.standardCheckInTime);
      const lateThreshold = this.parseTimeString(rules.lateThreshold);
      const halfDayThreshold = this.parseTimeString(rules.halfDayThreshold);
      const standardCheckOut = this.parseTimeString(rules.standardCheckOutTime);

      // Check if late
      const isLate = checkInTime.getHours() > lateThreshold.hours || 
        (checkInTime.getHours() === lateThreshold.hours && checkInTime.getMinutes() > lateThreshold.minutes);

      // Check if half day
      const isHalfDay = checkInTime.getHours() > halfDayThreshold.hours || 
        (checkInTime.getHours() === halfDayThreshold.hours && checkInTime.getMinutes() > halfDayThreshold.minutes);

      // Calculate working hours
      let workingHours = 0;
      if (checkInTime && checkOutTime) {
        const diffMs = checkOutTime.getTime() - checkInTime.getTime();
        workingHours = Math.round((diffMs / (1000 * 60 * 60)) * 10) / 10;
        
        // Subtract break duration
        workingHours -= (rules.breakDurationMinutes / 60);
        workingHours = Math.max(0, workingHours);
      }

      // Determine status
      let status = 'PRESENT';
      if (isHalfDay) {
        status = 'HALF_DAY';
      } else if (isLate) {
        status = 'LATE';
      }

      return {
        status,
        isLate,
        isHalfDay,
        workingHours
      };
    } catch (error) {
      console.error('Error determining attendance status:', error);
      return {
        status: 'PRESENT',
        isLate: false,
        isHalfDay: false,
        workingHours: 0
      };
    }
  }

  private parseTimeString(timeString: string): { hours: number; minutes: number } {
    const [hoursStr, minutesStr] = timeString.split(':');
    const hours = parseInt(hoursStr || '0', 10);
    const minutes = parseInt(minutesStr || '0', 10);
    return { hours, minutes };
  }
}