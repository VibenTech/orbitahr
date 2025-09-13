import { PrismaClient, Prisma } from '@prisma/client';
import type { ApiResponse, PaginatedResponse } from '../types';

const prisma = new PrismaClient();

export interface CreateAttendanceData {
  userId: string;
  date: string;
  checkIn?: string;
  checkOut?: string;
  status: 'PRESENT' | 'ABSENT' | 'LATE' | 'HALF_DAY' | 'SICK_LEAVE' | 'VACATION';
  notes?: string;
  isManual?: boolean;
}

export interface UpdateAttendanceData {
  checkIn?: string;
  checkOut?: string;
  status?: 'PRESENT' | 'ABSENT' | 'LATE' | 'HALF_DAY' | 'SICK_LEAVE' | 'VACATION';
  notes?: string;
}

export interface AttendanceFilters {
  userId?: string;
  departmentId?: string;
  status?: string;
  dateFrom?: string;
  dateTo?: string;
  search?: string;
}

export class AttendanceService {
  async createAttendance(data: CreateAttendanceData, createdBy: string): Promise<ApiResponse<any>> {
    try {
      // Check if attendance already exists for this user on this date
      const existingAttendance = await prisma.attendance.findFirst({
        where: {
          userId: data.userId,
          date: new Date(data.date)
        }
      });

      if (existingAttendance) {
        return {
          success: false,
          message: 'Attendance record already exists for this date'
        };
      }

      // Create attendance record
      const attendance = await prisma.attendance.create({
        data: {
          userId: data.userId,
          date: new Date(data.date),
          checkIn: data.checkIn ? new Date(data.checkIn) : null,
          checkOut: data.checkOut ? new Date(data.checkOut) : null,
          status: data.status,
          notes: data.notes
        },
        include: {
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              role: true,
              department: {
                select: {
                  id: true,
                  name: true
                }
              }
            }
          }
        }
      });

      return {
        success: true,
        message: 'Attendance created successfully',
        data: attendance
      };
    } catch (error) {
      console.error('Error creating attendance:', error);
      return {
        success: false,
        message: 'Failed to create attendance',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async getAttendance(
    companyId: string,
    page: number = 1,
    limit: number = 10,
    filters: AttendanceFilters = {}
  ): Promise<PaginatedResponse<any>> {
    try {
      const where: Prisma.AttendanceWhereInput = {
        user: {
          companyId
        },
        ...(filters.userId && { userId: filters.userId }),
        ...(filters.departmentId && { 
          user: { 
            departmentId: filters.departmentId 
          } 
        }),
        ...(filters.status && { status: filters.status as any }),
        ...(filters.dateFrom && { 
          date: { 
            gte: new Date(filters.dateFrom) 
          } 
        }),
        ...(filters.dateTo && { 
          date: { 
            lte: new Date(filters.dateTo) 
          } 
        }),
        ...(filters.search && {
          OR: [
            { user: { firstName: { contains: filters.search, mode: 'insensitive' } } },
            { user: { lastName: { contains: filters.search, mode: 'insensitive' } } },
            { user: { email: { contains: filters.search, mode: 'insensitive' } } }
          ]
        })
      };

      const skip = (page - 1) * limit;
      const [data, total] = await Promise.all([
        prisma.attendance.findMany({
          where,
          include: {
            user: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
                role: true,
                department: {
                  select: {
                    id: true,
                    name: true
                  }
                }
              }
            }
          },
          orderBy: { date: 'desc' },
          skip,
          take: limit
        }),
        prisma.attendance.count({ where })
      ]);

      const pagination = {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      };

      return {
        success: true,
        message: 'Attendance retrieved successfully',
        data,
        pagination
      };
    } catch (error) {
      console.error('Error getting attendance:', error);
      return {
        success: false,
        message: 'Failed to retrieve attendance',
        error: error instanceof Error ? error.message : 'Unknown error',
        data: [],
        pagination: {
          page: 1,
          limit: 10,
          total: 0,
          totalPages: 0
        }
      };
    }
  }

  async getAttendanceById(attendanceId: string, companyId: string): Promise<ApiResponse<any>> {
    try {
      const attendance = await prisma.attendance.findFirst({
        where: {
          id: attendanceId,
          user: {
            companyId
          }
        },
        include: {
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              role: true,
              department: {
                select: {
                  id: true,
                  name: true
                }
              }
            }
          }
        }
      });

      if (!attendance) {
        return {
          success: false,
          message: 'Attendance record not found'
        };
      }

      return {
        success: true,
        message: 'Attendance retrieved successfully',
        data: attendance
      };
    } catch (error) {
      console.error('Error getting attendance:', error);
      return {
        success: false,
        message: 'Failed to retrieve attendance',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async updateAttendance(
    attendanceId: string,
    data: UpdateAttendanceData,
    companyId: string
  ): Promise<ApiResponse<any>> {
    try {
      // Check if attendance exists and belongs to company
      const existingAttendance = await prisma.attendance.findFirst({
        where: {
          id: attendanceId,
          user: {
            companyId
          }
        }
      });

      if (!existingAttendance) {
        return {
          success: false,
          message: 'Attendance record not found'
        };
      }

      // Prepare update data
      const updateData: Prisma.AttendanceUpdateInput = {
        ...(data.checkIn && { checkIn: new Date(data.checkIn) }),
        ...(data.checkOut && { checkOut: new Date(data.checkOut) }),
        ...(data.status && { status: data.status }),
        ...(data.notes !== undefined && { notes: data.notes })
      };

      const updatedAttendance = await prisma.attendance.update({
        where: { id: attendanceId },
        data: updateData,
        include: {
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              role: true,
              department: {
                select: {
                  id: true,
                  name: true
                }
              }
            }
          }
        }
      });

      return {
        success: true,
        message: 'Attendance updated successfully',
        data: updatedAttendance
      };
    } catch (error) {
      console.error('Error updating attendance:', error);
      return {
        success: false,
        message: 'Failed to update attendance',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async deleteAttendance(attendanceId: string, companyId: string): Promise<ApiResponse<null>> {
    try {
      // Check if attendance exists and belongs to company
      const existingAttendance = await prisma.attendance.findFirst({
        where: {
          id: attendanceId,
          user: {
            companyId
          }
        }
      });

      if (!existingAttendance) {
        return {
          success: false,
          message: 'Attendance record not found'
        };
      }

      await prisma.attendance.delete({
        where: { id: attendanceId }
      });

      return {
        success: true,
        message: 'Attendance deleted successfully'
      };
    } catch (error) {
      console.error('Error deleting attendance:', error);
      return {
        success: false,
        message: 'Failed to delete attendance',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async checkIn(userId: string, companyId: string): Promise<ApiResponse<any>> {
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      // Check if user exists and belongs to company
      const user = await prisma.user.findFirst({
        where: {
          id: userId,
          companyId,
          isActive: true
        }
      });

      if (!user) {
        return {
          success: false,
          message: 'User not found or inactive'
        };
      }

      // Check if already checked in today
      const endOfDay = new Date(today);
      endOfDay.setHours(23, 59, 59, 999);
      
      const existingAttendance = await prisma.attendance.findFirst({
        where: {
          userId,
          date: {
            gte: today,
            lte: endOfDay
          }
        }
      });

      if (existingAttendance && existingAttendance.checkIn) {
        return {
          success: false,
          message: 'Already checked in today'
        };
      }

      const now = new Date();
      let status: 'PRESENT' | 'LATE' = 'PRESENT';

      // Check if late (after 9:30 AM)
      const lateThreshold = new Date(today);
      lateThreshold.setHours(9, 30, 0, 0);
      
      if (now > lateThreshold) {
        status = 'LATE';
      }

      if (existingAttendance) {
        // Update existing record
        const updatedAttendance = await prisma.attendance.update({
          where: { id: existingAttendance.id },
          data: {
            checkIn: now,
            status: status
          },
          include: {
            user: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
                role: true,
                department: {
                  select: {
                    id: true,
                    name: true
                  }
                }
              }
            }
          }
        });

        return {
          success: true,
          message: `Checked in successfully${status === 'LATE' ? ' (Late)' : ''}`,
          data: updatedAttendance
        };
      } else {
        // Create new record
        const attendance = await prisma.attendance.create({
                  data: {
          userId,
          date: today,
          checkIn: now,
          status: status
        },
          include: {
            user: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
                role: true,
                department: {
                  select: {
                    id: true,
                    name: true
                  }
                }
              }
            }
          }
        });

        return {
          success: true,
          message: `Checked in successfully${status === 'LATE' ? ' (Late)' : ''}`,
          data: attendance
        };
      }
    } catch (error) {
      console.error('Error checking in:', error);
      return {
        success: false,
        message: 'Failed to check in',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async checkOut(userId: string, companyId: string): Promise<ApiResponse<any>> {
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      // Check if user exists and belongs to company
      const user = await prisma.user.findFirst({
        where: {
          id: userId,
          companyId,
          isActive: true
        }
      });

      if (!user) {
        return {
          success: false,
          message: 'User not found or inactive'
        };
      }

      // Find today's attendance record
      const endOfDay = new Date(today);
      endOfDay.setHours(23, 59, 59, 999);
      
      const attendance = await prisma.attendance.findFirst({
        where: {
          userId,
          date: {
            gte: today,
            lte: endOfDay
          }
        }
      });

      if (!attendance) {
        return {
          success: false,
          message: 'No check-in record found for today'
        };
      }

      if (attendance.checkOut) {
        return {
          success: false,
          message: 'Already checked out today'
        };
      }

      const now = new Date();
      const updatedAttendance = await prisma.attendance.update({
        where: { id: attendance.id },
        data: {
          checkOut: now
        },
        include: {
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              role: true,
              department: {
                select: {
                  id: true,
                  name: true
                }
              }
            }
          }
        }
      });

      return {
        success: true,
        message: 'Checked out successfully',
        data: updatedAttendance
      };
    } catch (error) {
      console.error('Error checking out:', error);
      return {
        success: false,
        message: 'Failed to check out',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async getTodayAttendance(userId: string, companyId: string): Promise<ApiResponse<any>> {
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const attendance = await prisma.attendance.findFirst({
        where: {
          userId,
          date: today,
          user: {
            companyId
          }
        },
        include: {
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              role: true,
              department: {
                select: {
                  id: true,
                  name: true
                }
              }
            }
          }
        }
      });

      return {
        success: true,
        message: 'Today\'s attendance retrieved successfully',
        data: attendance
      };
    } catch (error) {
      console.error('Error getting today\'s attendance:', error);
      return {
        success: false,
        message: 'Failed to retrieve today\'s attendance',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async getAttendanceStats(companyId: string, dateFrom?: string, dateTo?: string): Promise<ApiResponse<any>> {
    try {
      const startDate = dateFrom ? new Date(dateFrom) : new Date();
      startDate.setDate(startDate.getDate() - 30); // Default to last 30 days
      
      const endDate = dateTo ? new Date(dateTo) : new Date();

      const stats = await prisma.attendance.groupBy({
        by: ['status'],
        where: {
          user: {
            companyId
          },
          date: {
            gte: startDate,
            lte: endDate
          }
        },
        _count: {
          status: true
        }
      });

      const totalRecords = await prisma.attendance.count({
        where: {
          user: {
            companyId
          },
          date: {
            gte: startDate,
            lte: endDate
          }
        }
      });

      const presentCount = stats.find(s => s.status === 'PRESENT')?._count.status || 0;
      const absentCount = stats.find(s => s.status === 'ABSENT')?._count.status || 0;
      const lateCount = stats.find(s => s.status === 'LATE')?._count.status || 0;
      const halfDayCount = stats.find(s => s.status === 'HALF_DAY')?._count.status || 0;
      const sickLeaveCount = stats.find(s => s.status === 'SICK_LEAVE')?._count.status || 0;
      const vacationCount = stats.find(s => s.status === 'VACATION')?._count.status || 0;

      return {
        success: true,
        message: 'Attendance stats retrieved successfully',
        data: {
          total: totalRecords,
          present: presentCount,
          absent: absentCount,
          late: lateCount,
          halfDay: halfDayCount,
          sickLeave: sickLeaveCount,
          vacation: vacationCount,
          attendanceRate: totalRecords > 0 ? Math.round((presentCount / totalRecords) * 100) : 0
        }
      };
    } catch (error) {
      console.error('Error getting attendance stats:', error);
      return {
        success: false,
        message: 'Failed to retrieve attendance stats',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }
}
