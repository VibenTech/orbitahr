import { PrismaClient,JobStatus, ApplicationStatus, InterviewStatus, UserRole } from '@prisma/client'
import  type{ CreateJobDto, UpdateJobDto, CreateJobApplicationDto, UpdateJobApplicationDto, CreateInterviewDto, UpdateInterviewDto } from '../types'

const prisma = new PrismaClient()

export class JobService {
  // Job CRUD operations
  async createJob(data: CreateJobDto, createdById: string) {
    return await prisma.job.create({
      data: {
        ...data,
        createdById,
        companyId: data.companyId,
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

  async getJobs(companyId: string, filters?: {
    status?: JobStatus
    department?: string
    type?: string
    isActive?: boolean
  }) {
    const where: any = {
      companyId,
    }

    if (filters?.status) where.status = filters.status
    if (filters?.department) where.department = filters.department
    if (filters?.type) where.type = filters.type
    if (filters?.isActive !== undefined) where.isActive = filters.isActive

    return await prisma.job.findMany({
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

  async getJobById(id: string, companyId: string) {
    return await prisma.job.findFirst({
      where: {
        id,
        companyId,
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

  async updateJob(id: string, data: UpdateJobDto, companyId: string) {
    return await prisma.job.update({
      where: {
        id,
        companyId,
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

  async deleteJob(id: string, companyId: string) {
    return await prisma.job.delete({
      where: {
        id,
        companyId,
      },
    })
  }

  // Job Application operations
  async createJobApplication(data: CreateJobApplicationDto) {
    return await prisma.jobApplication.create({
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

  async getJobApplications(jobId: string, companyId: string, filters?: {
    status?: ApplicationStatus
  }) {
    const where: any = {
      job: {
        id: jobId,
        companyId,
      },
    }

    if (filters?.status) where.status = filters.status

    return await prisma.jobApplication.findMany({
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

  async updateJobApplication(id: string, data: UpdateJobApplicationDto, companyId: string) {
    return await prisma.jobApplication.update({
      where: {
        id,
        job: {
          companyId,
        },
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
  async createInterview(data: CreateInterviewDto, companyId: string) {
    return await prisma.interview.create({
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

  async getInterviews(companyId: string, filters?: {
    status?: InterviewStatus
    interviewerId?: string
    jobId?: string
  }) {
    const where: any = {
      job: {
        companyId,
      },
    }

    if (filters?.status) where.status = filters.status
    if (filters?.interviewerId) where.interviewerId = filters.interviewerId
    if (filters?.jobId) where.jobId = filters.jobId

    return await prisma.interview.findMany({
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

  async updateInterview(id: string, data: UpdateInterviewDto, companyId: string) {
    return await prisma.interview.update({
      where: {
        id,
        job: {
          companyId,
        },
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

  async deleteInterview(id: string, companyId: string) {
    return await prisma.interview.delete({
      where: {
        id,
        job: {
          companyId,
        },
      },
    })
  }

  // Get eligible interviewers (Manager, Admin, HR)
  async getEligibleInterviewers(companyId: string) {
    return await prisma.user.findMany({
      where: {
        companyId,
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
  async getJobStats(companyId: string) {
    const totalJobs = await prisma.job.count({
      where: { companyId },
    })

    const publishedJobs = await prisma.job.count({
      where: { companyId, status: 'PUBLISHED' },
    })

    const totalApplications = await prisma.jobApplication.count({
      where: {
        job: { companyId },
      },
    })

    const pendingApplications = await prisma.jobApplication.count({
      where: {
        job: { companyId },
        status: 'APPLIED',
      },
    })

    const scheduledInterviews = await prisma.interview.count({
      where: {
        job: { companyId },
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

