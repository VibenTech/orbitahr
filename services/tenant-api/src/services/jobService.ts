import { JobStatus, ApplicationStatus, InterviewStatus, UserRole } from '@prisma/tenant-client'
import type { PrismaClient } from '@prisma/tenant-client'
import  type{ CreateJobDto, UpdateJobDto, CreateJobApplicationDto, UpdateJobApplicationDto, CreateInterviewDto, UpdateInterviewDto } from '../types'

export class JobService {
  // Job CRUD operations
  async createJob(data: CreateJobDto, createdById: string, db: PrismaClient) {
    return await db.job.create({
      data: {
        ...data,
        createdById,
      },
      include: {
        createdBy: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        company: {
          select: {
            id: true,
            name: true,
          },
        },
        _count: {
          select: {
            applications: true,
            interviews: true,
          },
        },
      },
    })
  }

  async getJobs(filters?: {
    status?: JobStatus
    department?: string
    type?: string
    isActive?: boolean
  }, db?: PrismaClient) {
    const where: any = {}

    if (filters?.status) where.status = filters.status
    if (filters?.department) where.department = filters.department
    if (filters?.type) where.type = filters.type
    if (filters?.isActive !== undefined) where.isActive = filters.isActive

    return await db!.job.findMany({
      where,
      include: {
        createdBy: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        _count: {
          select: {
            applications: true,
            interviews: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    })
  }

  async getJobById(id: string, db: PrismaClient) {
    return await db.job.findFirst({
      where: {
        id,
      },
      include: {
        createdBy: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        company: {
          select: {
            id: true,
            name: true,
          },
        },
        applications: {
          include: {
            reviewer: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
              },
            },
            shortlister: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
              },
            },
            rejector: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
              },
            },
            interviews: {
              include: {
                interviewerUser: {
                  select: {
                    id: true,
                    firstName: true,
                    lastName: true,
                    email: true,
                  },
                },
              },
            },
          },
          orderBy: {
            appliedDate: 'desc',
          },
        },
        interviews: {
          include: {
            application: {
              select: {
                id: true,
                candidateName: true,
                candidateEmail: true,
                status: true,
              },
            },
            interviewerUser: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
              },
            },
          },
          orderBy: {
            scheduledDate: 'desc',
          },
        },
      },
    })
  }

  async updateJob(id: string, data: UpdateJobDto, db: PrismaClient) {
    return await db.job.update({
      where: {
        id,
      },
      data,
      include: {
        createdBy: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        _count: {
          select: {
            applications: true,
            interviews: true,
          },
        },
      },
    })
  }

  async deleteJob(id: string, db: PrismaClient) {
    return await db.job.delete({
      where: {
        id,
      },
    })
  }

  // Job Application operations
  async createJobApplication(data: CreateJobApplicationDto, db: PrismaClient) {
    return await db.jobApplication.create({
      data,
      include: {
        job: {
          select: {
            id: true,
            title: true,
            department: true,
            company: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
      },
    })
  }

  async getJobApplications(jobId: string, filters?: {
    status?: ApplicationStatus
  }, db?: PrismaClient) {
    const where: any = {
      job: {
        id: jobId,
      },
    }

    if (filters?.status) where.status = filters.status

    return await db!.jobApplication.findMany({
      where,
      include: {
        job: {
          select: {
            id: true,
            title: true,
            department: true,
          },
        },
        reviewer: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        shortlister: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        rejector: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        interviews: {
          include: {
            interviewerUser: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
              },
            },
          },
          orderBy: {
            scheduledDate: 'desc',
          },
        },
      },
      orderBy: {
        appliedDate: 'desc',
      },
    })
  }

  async updateJobApplication(id: string, data: UpdateJobApplicationDto, db: PrismaClient) {
    return await db.jobApplication.update({
      where: {
        id,
      },
      data,
      include: {
        job: {
          select: {
            id: true,
            title: true,
            department: true,
          },
        },
        reviewer: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        shortlister: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        rejector: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        interviews: {
          include: {
            interviewerUser: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
              },
            },
          },
        },
      },
    })
  }

  // Interview operations
  async createInterview(data: CreateInterviewDto, db: PrismaClient) {
    return await db.interview.create({
      data,
      include: {
        job: {
          select: {
            id: true,
            title: true,
            department: true,
          },
        },
        application: {
          select: {
            id: true,
            candidateName: true,
            candidateEmail: true,
            status: true,
          },
        },
        interviewerUser: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            role: true,
          },
        },
      },
    })
  }

  async getInterviews(filters?: {
    status?: InterviewStatus
    interviewerId?: string
    jobId?: string
  }, db?: PrismaClient) {
    const where: any = {}

    if (filters?.status) where.status = filters.status
    if (filters?.interviewerId) where.interviewerId = filters.interviewerId
    if (filters?.jobId) where.jobId = filters.jobId

    return await db!.interview.findMany({
      where,
      include: {
        job: {
          select: {
            id: true,
            title: true,
            department: true,
          },
        },
        application: {
          select: {
            id: true,
            candidateName: true,
            candidateEmail: true,
            status: true,
          },
        },
        interviewerUser: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            role: true,
          },
        },
      },
      orderBy: {
        scheduledDate: 'asc',
      },
    })
  }

  async updateInterview(id: string, data: UpdateInterviewDto, db: PrismaClient) {
    return await db.interview.update({
      where: {
        id,
      },
      data,
      include: {
        job: {
          select: {
            id: true,
            title: true,
            department: true,
          },
        },
        application: {
          select: {
            id: true,
            candidateName: true,
            candidateEmail: true,
            status: true,
          },
        },
        interviewerUser: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            role: true,
          },
        },
      },
    })
  }

  async deleteInterview(id: string, db: PrismaClient) {
    return await db.interview.delete({
      where: {
        id,
      },
    })
  }

  // Get eligible interviewers (Manager, Admin, HR)
  async getEligibleInterviewers(db: PrismaClient) {
    return await db.user.findMany({
      where: {
        role: {
          in: [UserRole.MANAGER, UserRole.ADMIN, UserRole.HR],
        },
        isActive: true,
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        role: true,
        department: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: [
        { role: 'asc' },
        { firstName: 'asc' },
      ],
    })
  }

  // Get job statistics
  async getJobStats(db: PrismaClient) {
    const totalJobs = await db.job.count({
      where: {},
    })

    const publishedJobs = await db.job.count({
      where: { status: 'PUBLISHED' },
    })

    const totalApplications = await db.jobApplication.count({
      where: {},
    })

    const pendingApplications = await db.jobApplication.count({
      where: {
        status: 'APPLIED',
      },
    })

    const scheduledInterviews = await db.interview.count({
      where: {
        status: 'SCHEDULED',
      },
    })

    return {
      totalJobs,
      publishedJobs,
      totalApplications,
      pendingApplications,
      scheduledInterviews,
    }
  }
}
