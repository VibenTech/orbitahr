import { JobStatus, ApplicationStatus, InterviewStatus } from '@prisma/tenant-client'
import { UserRole } from '../types'
import type { PrismaClient } from '@prisma/tenant-client'
import type { CreateJobDto, UpdateJobDto, CreateJobApplicationDto, UpdateJobApplicationDto, CreateInterviewDto, UpdateInterviewDto, CreateOfferDto, UpdateOfferStatusDto, HireCandidateDto } from '../types'
import { JobNotAcceptingApplicationsError } from '../errors/scopeErrors'
import { NotificationService } from './notificationService'
import { auditService } from './auditService'
import type { AuditContext } from './auditService'

const notificationService = new NotificationService()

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

  async getJobs(db: PrismaClient, filters?: {
    status?: JobStatus
    department?: string
    type?: string
    isActive?: boolean
  }) {
    const where: any = {}

    if (filters?.status) where.status = filters.status
    else where.status = { not: JobStatus.CANCELLED }
    if (filters?.department) where.department = filters.department
    if (filters?.type) where.type = filters.type
    where.isActive = filters?.isActive !== undefined ? filters.isActive : true

    return await db.job.findMany({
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
  async createJobApplication(
    data: CreateJobApplicationDto,
    db: PrismaClient,
    options?: { requirePublicListing?: boolean },
  ) {
    if (options?.requirePublicListing) {
      const ok = await this.acceptsPublicApplications(data.jobId, db)
      if (!ok) {
        throw new JobNotAcceptingApplicationsError()
      }
    }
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

  async getJobApplications(jobId: string, db: PrismaClient, filters?: {
    status?: ApplicationStatus
  }) {
    const where: any = {
      job: {
        id: jobId,
      },
    }

    if (filters?.status) where.status = filters.status

    return await db.jobApplication.findMany({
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

  async updateJobApplication(
    id: string,
    data: UpdateJobApplicationDto,
    db: PrismaClient,
    auditCtx?: AuditContext,
  ) {
    // Fetch current status for transition validation
    const current = await db.jobApplication.findUnique({
      where: { id },
      select: { id: true, status: true },
    })

    if (!current) return null

    // Status-transition guard
    if (data.status && data.status !== current.status) {
      const TERMINAL = new Set<ApplicationStatus>([
        ApplicationStatus.REJECTED,
        ApplicationStatus.WITHDRAWN,
        ApplicationStatus.HIRED,
      ])
      // Block any status change FROM a terminal state
      if (TERMINAL.has(current.status as ApplicationStatus)) {
        throw new Error(
          `Cannot change status from ${current.status} — this application is in a terminal state.`,
        )
      }
      // Moving to OFFERED requires being INTERVIEWED or SHORTLISTED first
      if (
        data.status === ApplicationStatus.OFFERED &&
        current.status !== ApplicationStatus.INTERVIEWED &&
        current.status !== ApplicationStatus.SHORTLISTED
      ) {
        throw new Error(
          `Cannot move to OFFERED from ${current.status}. Candidate must be INTERVIEWED or SHORTLISTED first.`,
        )
      }
    }

    const updated = await db.jobApplication.update({
      where: { id },
      data,
      include: {
        job: {
          select: { id: true, title: true, department: true },
        },
        reviewer: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
        shortlister: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
        rejector: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
        interviews: {
          include: {
            interviewerUser: {
              select: { id: true, firstName: true, lastName: true, email: true },
            },
          },
        },
      },
    })

    // Audit log the status change
    if (data.status && data.status !== current.status && auditCtx) {
      auditService.log(
        db,
        auditCtx,
        'APPLICATION_STATUS_CHANGE',
        'JobApplication',
        id,
        { status: current.status },
        { status: data.status },
      )
    }

    return updated
  }

  // Interview operations
  async createInterview(data: CreateInterviewDto, db: PrismaClient) {
    let round = data.round;
    if (round === undefined || round === null) {
      const existingCount = await db.interview.count({
        where: { applicationId: data.applicationId },
      });
      round = existingCount + 1;
    }

    const interview = await db.interview.create({
      data: {
        ...data,
        round,
      },
      include: {
        job: { select: { id: true, title: true, department: true } },
        application: { select: { id: true, candidateName: true, candidateEmail: true, status: true } },
        interviewerUser: { select: { id: true, firstName: true, lastName: true, email: true, roleRef: { select: { name: true } } } },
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

    // Notify the assigned interviewer (fire-and-forget)
    if (interview.interviewerId && interview.interviewerUser) {
      const { firstName, lastName } = interview.interviewerUser as any;
      const app = interview.application as any;
      const job = interview.job as any;
      notificationService.interviewAssigned(
        interview.interviewerId,
        app?.candidateName ?? 'a candidate',
        job?.title ?? 'a role',
        new Date(interview.scheduledDate).toDateString(),
        interview.scheduledTime,
        interview.id,
        db,
      );
    }

    return interview;
  }

  async getInterviews(db: PrismaClient, filters?: {
    status?: InterviewStatus
    interviewerId?: string
    jobId?: string
  }) {
    const where: any = {}

    if (filters?.status) where.status = filters.status
    if (filters?.interviewerId) where.interviewerId = filters.interviewerId
    if (filters?.jobId) where.jobId = filters.jobId

    return await db.interview.findMany({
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
            roleRef: { select: { name: true } },
          },
        },
      },
      orderBy: {
        scheduledDate: 'asc',
      },
    })
  }

  async updateInterview(id: string, data: UpdateInterviewDto, db: PrismaClient) {
    const updated = await db.interview.update({
      where: { id },
      data,
      include: {
        job: {
          select: { id: true, title: true, department: true, createdById: true },
        },
        application: {
          select: { id: true, candidateName: true, candidateEmail: true, status: true },
        },
        interviewerUser: {
          select: { id: true, firstName: true, lastName: true, email: true, roleRef: { select: { name: true } } },
        },
      },
    })

    // Notify the job creator (HR/Admin) when feedback is submitted
    if (data.feedback && (updated.job as any)?.createdById) {
      const interviewer = updated.interviewerUser as any;
      const candidate = (updated.application as any)?.candidateName ?? 'candidate';
      notificationService.interviewFeedbackSubmitted(
        (updated.job as any).createdById,
        interviewer ? `${interviewer.firstName} ${interviewer.lastName}` : 'The interviewer',
        candidate,
        (updated.job as any).title ?? 'a role',
        (updated.job as any).id,
        db,
      );
    }

    // Notify the interviewer when admin/HR changes the interview status
    if (data.status && updated.interviewerId && updated.application) {
      const candidate = (updated.application as any)?.candidateName ?? 'a candidate';
      notificationService.interviewStatusChanged(updated.interviewerId, candidate, data.status, db);
    }

    return updated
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
    const data = await db.user.findMany({
      where: {
        roleRef: {
          name: {
            in: ['ADMIN', 'MANAGER', 'HR'],
          },
        },
        isActive: true,
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        roleRef: {
          select: {
            name: true,
          },
        },
        department: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: [
        { roleRef: { name: 'asc' } },
        { firstName: 'asc' },
      ],
    });

    return data.map((user: any) => ({
      ...user,
      role: user.roleRef?.name || '',
    }));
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

  // ── Offer operations ────────────────────────────────────────────────────

  /** Retrieve the offer for a specific application (null if not exists). */
  async getOffer(applicationId: string, db: PrismaClient) {
    return await (db as any).offer.findUnique({
      where: { applicationId },
    })
  }

  /**
   * Create a new offer for an application and transition status to OFFERED.
   * Sends an offer-letter email fire-and-forget.
   */
  async createOffer(
    applicationId: string,
    data: CreateOfferDto,
    createdById: string,
    db: PrismaClient,
    auditCtx?: AuditContext,
  ) {
    // Fetch the application to validate state + get candidate info
    const application = await db.jobApplication.findUnique({
      where: { id: applicationId },
      include: { job: { select: { id: true, title: true, department: true } } },
    })
    if (!application) throw new Error('Application not found')
    if ((application as any).offer) throw new Error('An offer already exists for this application')

    // Validate transition: can only move to OFFERED from INTERVIEWED or SHORTLISTED
    const validSources: ApplicationStatus[] = [
      ApplicationStatus.INTERVIEWED,
      ApplicationStatus.SHORTLISTED,
    ]
    if (!validSources.includes(application.status as ApplicationStatus)) {
      throw new Error(
        `Cannot create offer: application must be in INTERVIEWED or SHORTLISTED state, got ${application.status}`,
      )
    }

    const [offer] = await db.$transaction(async (tx) => {
      const newOffer = await (tx as any).offer.create({
        data: {
          applicationId,
          jobId: application.jobId,
          salary: data.salary,
          joiningDate: new Date(data.joiningDate),
          position: data.position,
          department: data.department,
          managerId: data.managerId ?? null,
          expiryDate: new Date(data.expiryDate),
          notes: data.notes ?? null,
          createdById,
        },
      })

      await tx.jobApplication.update({
        where: { id: applicationId },
        data: { status: ApplicationStatus.OFFERED },
      })

      return [newOffer]
    })

    // Audit log
    if (auditCtx) {
      auditService.log(db, auditCtx, 'OFFER_SENT', 'Offer', offer.id, null, {
        applicationId,
        salary: data.salary,
        position: data.position,
      })
    }

    // Fire-and-forget offer-letter email
    const { emailService } = await import('./emailService')
    const portalUrl = process.env['TENANT_WEB_URL'] ?? process.env['PLATFORM_WEB_URL'] ?? 'https://app.orbitahr.app'
    emailService
      .sendOfferLetter(application.candidateEmail, {
        candidateName: application.candidateName,
        jobTitle: (application.job as any)?.title ?? 'the role',
        department: data.department,
        position: data.position,
        salary: new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(
          data.salary,
        ),
        joiningDate: new Date(data.joiningDate).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }),
        expiryDate: new Date(data.expiryDate).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }),
        companyName: 'OrbitaHR',
        portalUrl,
      })
      .catch((err) => console.error('[jobService] offer-letter email failed:', err))

    return offer
  }

  /**
   * Update the status of an existing offer (APPROVED / REJECTED / ACCEPTED / DECLINED).
   * Syncs JobApplication status accordingly.
   */
  async updateOfferStatus(
    applicationId: string,
    data: UpdateOfferStatusDto,
    db: PrismaClient,
    auditCtx?: AuditContext,
  ) {
    const existingOffer = await (db as any).offer.findUnique({ where: { applicationId } })
    if (!existingOffer) throw new Error('Offer not found for this application')

    const offerStatusMap: Record<string, ApplicationStatus | null> = {
      ACCEPTED: ApplicationStatus.ACCEPTED,
      DECLINED: ApplicationStatus.REJECTED,
      REJECTED: ApplicationStatus.REJECTED,
    }
    const newAppStatus = offerStatusMap[data.status] ?? null

    await db.$transaction(async (tx) => {
      await (tx as any).offer.update({
        where: { applicationId },
        data: { status: data.status, notes: data.notes ?? existingOffer.notes },
      })
      if (newAppStatus) {
        await tx.jobApplication.update({
          where: { id: applicationId },
          data: { status: newAppStatus },
        })
      }
    })

    const updatedOffer = await (db as any).offer.findUnique({ where: { applicationId } })

    if (auditCtx) {
      auditService.log(db, auditCtx, 'OFFER_STATUS_CHANGE', 'Offer', existingOffer.id, {
        status: existingOffer.status,
      }, { status: data.status })
    }

    return updatedOffer
  }

  // ── Hire Candidate (Phase 3) ────────────────────────────────────────────

  /**
   * Transactionally hires a candidate:
   * - Creates or invites a User account
   * - Stamps hiredUserId + hiredAt on the application
   * - Sets application status to HIRED
   * - Optionally initiates onboarding
   * - Optionally assigns assets
   * - Optionally posts a team announcement
   * - Optionally sends a welcome email
   */
  async hireCandidate(
    applicationId: string,
    data: HireCandidateDto,
    hiredById: string,
    db: PrismaClient,
    auditCtx?: AuditContext,
    frontendUrl?: string,
  ) {
    // Load application + current offer
    const application = await db.jobApplication.findUnique({
      where: { id: applicationId },
      include: { job: { select: { id: true, title: true } } },
    })
    if (!application) throw new Error('Application not found')
    if ((application as any).hiredUserId) throw new Error('Candidate has already been hired')

    const VALID_PRE_HIRE: ApplicationStatus[] = [
      ApplicationStatus.OFFERED,
      ApplicationStatus.ACCEPTED,
      ApplicationStatus.INTERVIEWED,
    ]
    if (!VALID_PRE_HIRE.includes(application.status as ApplicationStatus)) {
      throw new Error(
        `Cannot hire from status ${application.status}. Candidate must be OFFERED, ACCEPTED, or INTERVIEWED.`,
      )
    }

    // ── Create or invite user ─────────────────────────────────────────────
    let newUserId: string
    let tempPassword: string | undefined

    if (data.accountMode === 'DIRECT') {
      if (!data.password) throw new Error('Password is required for DIRECT account mode')
      const bcrypt = await import('bcryptjs')
      const hashed = await bcrypt.hash(data.password, 12)
      const roleRecord = await (db as any).role.findUnique({ where: { name: 'EMPLOYEE' }, select: { id: true } })
      const newUser = await (db as any).user.create({
        data: {
          email: application.candidateEmail,
          password: hashed,
          firstName: application.candidateName.split(' ')[0] ?? application.candidateName,
          lastName: application.candidateName.split(' ').slice(1).join(' ') || 'N/A',
           roleId: roleRecord?.id ?? null,
          departmentId: data.departmentId ?? null,
          positionId: data.positionId ?? null,
          managerId: data.managerId ?? null,
          basicSalary: data.salary ?? null,
          salary: data.salary ?? null,
          hireDate: new Date(data.joiningDate),
          isOnboarded: false,
          isActive: true,
        },
        select: { id: true },
      })
      newUserId = newUser.id
      tempPassword = data.password
    } else {
      // INVITE mode: create user + send invite token
      const existingUser = await db.user.findUnique({ where: { email: application.candidateEmail } })
      if (existingUser) throw new Error('A user with this email already exists')
      const crypto = await import('crypto')
      const bcrypt = await import('bcryptjs')
      tempPassword = crypto.randomBytes(16).toString('hex')
      const hashed = await bcrypt.hash(tempPassword, 12)
      const roleRecord = await (db as any).role.findUnique({ where: { name: 'EMPLOYEE' }, select: { id: true } })
      const newUser = await (db as any).user.create({
        data: {
          email: application.candidateEmail,
          password: hashed,
          firstName: application.candidateName.split(' ')[0] ?? application.candidateName,
          lastName: application.candidateName.split(' ').slice(1).join(' ') || 'N/A',
           roleId: roleRecord?.id ?? null,
          departmentId: data.departmentId ?? null,
          positionId: data.positionId ?? null,
          managerId: data.managerId ?? null,
          basicSalary: data.salary ?? null,
          salary: data.salary ?? null,
          hireDate: new Date(data.joiningDate),
          isOnboarded: false,
          isActive: true,
        },
        select: { id: true },
      })
      newUserId = newUser.id

      // Create invite token and send invite email
      const inviteTokenBytes = 48
      const raw = crypto.randomBytes(inviteTokenBytes).toString('hex')
      const tokenHash = crypto.createHash('sha256').update(raw).digest('hex')
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days
      await (db as any).inviteToken.upsert({
        where: { userId: newUserId },
        create: { userId: newUserId, tokenHash, expiresAt },
        update: { tokenHash, expiresAt, acceptedAt: null },
      })
      const url = frontendUrl ?? process.env['TENANT_WEB_URL'] ?? 'http://localhost:3000'
      const { emailService } = await import('./emailService')
      emailService
        .sendInvite(
          application.candidateEmail,
          application.candidateName.split(' ')[0] ?? application.candidateName,
          `${url}/accept-invite?token=${raw}`,
          7,
        )
        .catch((err) => console.error('[jobService] hire invite email failed:', err))
    }

    // ── Stamp hire on the application ─────────────────────────────────────
    await db.jobApplication.update({
      where: { id: applicationId },
      data: {
        status: ApplicationStatus.HIRED,
        hiredUserId: newUserId,
        hiredAt: new Date(),
      } as any,
    })

    // ── Auto-start onboarding ─────────────────────────────────────────────
    if (data.initiateOnboarding) {
      const { OnboardingService } = await import('./onboardingService')
      const onboardingSvc = new OnboardingService()
      await onboardingSvc.initiate(
        {
          userId: newUserId,
          initiatedById: hiredById,
          startDate: new Date(data.joiningDate),
        },
        db,
      )
    }

    // ── Assign assets ─────────────────────────────────────────────────────
    if (data.assetIds && data.assetIds.length > 0) {
      const { assignAsset } = await import('./assetService')
      for (const assetId of data.assetIds) {
        try {
          await assignAsset(assetId, { assignedToId: newUserId }, hiredById, db)
        } catch (err) {
          console.warn(`[jobService] hireCandidate: asset ${assetId} assignment failed:`, err)
        }
      }
    }

    // ── Send welcome email ────────────────────────────────────────────────
    if (data.sendWelcomeEmail && data.accountMode === 'DIRECT' && tempPassword) {
      const { emailService } = await import('./emailService')
      const loginUrl = `${frontendUrl ?? process.env['TENANT_WEB_URL'] ?? 'http://localhost:3000'}/login`
      emailService
        .sendEmployeeWelcome(
          application.candidateEmail,
          application.candidateName.split(' ')[0] ?? application.candidateName,
          application.candidateEmail,
          tempPassword,
          loginUrl,
          'OrbitaHR',
        )
        .catch((err) => console.error('[jobService] welcome email failed:', err))
    }

    // ── Post team announcement ────────────────────────────────────────────
    if (data.sendAnnouncement) {
      const jobTitle = (application.job as any)?.title ?? 'a new role'
      const firstName = application.candidateName.split(' ')[0] ?? application.candidateName;
      (db as any)
        .announcement.create({
          data: {
            title: `Welcome ${application.candidateName} to the team!`,
            content: `We're excited to announce that ${application.candidateName} has joined us as ${jobTitle}. Please join us in welcoming ${firstName} to the team!`,
            isPinned: false,
            createdById: hiredById,
          },
        })
        .then(async (announcement: any) => {
          const users: { id: string }[] = await (db as any).user.findMany({
            where: { id: { not: hiredById }, isActive: true },
            select: { id: true },
          })
          if (users.length > 0) {
            notificationService
              .announcementPublished(users.map((u: { id: string }) => u.id), announcement.title, db)
              .catch(() => {})
          }
        })
        .catch((err: unknown) => console.error('[jobService] announcement failed:', err))
    }

    // ── Audit log ─────────────────────────────────────────────────────────
    if (auditCtx) {
      auditService.log(db, auditCtx, 'CANDIDATE_HIRED', 'JobApplication', applicationId, null, {
        hiredUserId: newUserId,
        joiningDate: data.joiningDate,
        accountMode: data.accountMode,
      })
    }

    return { userId: newUserId, applicationId, accountMode: data.accountMode }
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
