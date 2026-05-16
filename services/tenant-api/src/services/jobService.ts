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
    else where.status = { not: JobStatus.CANCELLED }
    if (filters?.department) where.department = filters.department
    if (filters?.type) where.type = filters.type
    where.isActive = filters?.isActive !== undefined ? filters.isActive : true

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
        _count: {
          select: {
            applications: true,
            interviews: true,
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
    return await db.job.update({
      where: { id },
      data: { status: JobStatus.CANCELLED, isActive: false },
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
    const interview = await db.interview.create({
      data,
      include: {
        job: { select: { id: true, title: true, department: true } },
        application: { select: { id: true, candidateName: true, candidateEmail: true, status: true } },
        interviewerUser: { select: { id: true, firstName: true, lastName: true, email: true, role: true } },
      },
    });

    // Fire-and-forget email to candidate
    import('../services/emailService').then(({ emailService }) => {
      const app = (interview as any).application;
      const job = (interview as any).job;
      if (app?.candidateEmail) {
        emailService.sendInterviewScheduled(
          app.candidateEmail, app.candidateName, job.title,
          new Date(interview.scheduledDate).toDateString(),
          interview.scheduledTime, interview.type,
          interview.location ?? undefined, interview.meetingLink ?? undefined,
        ).catch(() => null);
      }
    }).catch(() => null);

    return interview;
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

  /** Careers-page listings: published & active roles only — no recruiter-only fields. */
  async getPublicPublishedJobs(db: PrismaClient) {
    const rows = await db.job.findMany({
      where: { status: JobStatus.PUBLISHED, isActive: true },
      orderBy: [{ postedDate: 'desc' }, { createdAt: 'desc' }],
      select: {
        id: true,
        title: true,
        description: true,
        department: true,
        location: true,
        type: true,
        salaryMin: true,
        salaryMax: true,
        salaryRange: true,
        postedDate: true,
        deadline: true,
        requirements: true,
        benefits: true,
        experienceLevel: true,
        isRemote: true,
        status: true,
      },
    })
    return rows.map((r) => this.serializePublicJob(r))
  }

  async getPublicPublishedJobById(id: string, db: PrismaClient) {
    const row = await db.job.findFirst({
      where: { id, status: JobStatus.PUBLISHED, isActive: true },
      select: {
        id: true,
        title: true,
        description: true,
        department: true,
        location: true,
        type: true,
        salaryMin: true,
        salaryMax: true,
        salaryRange: true,
        postedDate: true,
        deadline: true,
        requirements: true,
        benefits: true,
        experienceLevel: true,
        isRemote: true,
        status: true,
      },
    })
    return row ? this.serializePublicJob(row) : null
  }

  async acceptsPublicApplications(jobId: string, db: PrismaClient): Promise<boolean> {
    const count = await db.job.count({
      where: { id: jobId, status: JobStatus.PUBLISHED, isActive: true },
    })
    return count > 0
  }

  private serializePublicJob(r: {
    id: string
    title: string
    description: string
    department: string
    location: string | null
    type: string
    salaryMin: { toString: () => string } | null
    salaryMax: { toString: () => string } | null
    salaryRange: string | null
    postedDate: Date | null
    deadline: Date | null
    requirements: string | null
    benefits: string | null
    experienceLevel: string | null
    isRemote: boolean
    status: string
  }) {
    return {
      id: r.id,
      title: r.title,
      description: r.description,
      department: r.department,
      location: r.location,
      type: r.type,
      salaryMin: r.salaryMin != null ? r.salaryMin.toString() : null,
      salaryMax: r.salaryMax != null ? r.salaryMax.toString() : null,
      salaryRange: r.salaryRange,
      postedDate: r.postedDate ? r.postedDate.toISOString() : null,
      deadline: r.deadline ? r.deadline.toISOString() : null,
      requirements: r.requirements,
      benefits: r.benefits,
      experienceLevel: r.experienceLevel,
      isRemote: r.isRemote,
      status: r.status,
    }
  }
}
