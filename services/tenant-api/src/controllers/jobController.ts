import type { Request, Response } from 'express';
import { JobService } from '../services/jobService';
import type { CreateInterviewDto, CreateJobApplicationDto, CreateJobDto, UpdateInterviewDto, UpdateJobApplicationDto, UpdateJobDto, CreateOfferDto, UpdateOfferStatusDto, HireCandidateDto } from '../types';
import { getDb } from '../utils/getDb';
import { errorResponse, successResponse } from '../utils/response';
import { auditService } from '../services/auditService';
import { hasPermission } from '../utils/hasPermission';

const jobService = new JobService()

export class JobController {
  // Job CRUD operations
  async createJob(req: Request, res: Response) {
    try {
      const user = req.user!

      // Only users with jobs:create permission can create jobs
      if (!hasPermission(user, 'jobs:create')) {
        return res.status(403).json(errorResponse('Insufficient permissions to create jobs'))
      }

      const jobData: CreateJobDto = {
        ...req.body,
        
      }

      const job = await jobService.createJob(jobData, user.userId, getDb(req))
      res.status(201).json(successResponse(job, 'Job created successfully'))
    } catch (error) {
      console.error('Error creating job:', error)
      res.status(500).json(errorResponse('Failed to create job'))
    }
  }

  async getJobs(req: Request, res: Response) {
    try {
      const user = req.user!
      const { status, department, type, isActive } = req.query

      const filters = {
        status: status as any,
        department: department as string,
        type: type as string,
        isActive: isActive === 'true' ? true : isActive === 'false' ? false : undefined,
      }

      const jobs = await jobService.getJobs(getDb(req), filters)
      res.json(successResponse(jobs, 'Jobs retrieved successfully'))
    } catch (error) {
      console.error('Error fetching jobs:', error)
      res.status(500).json(errorResponse('Failed to fetch jobs'))
    }
  }

  async getJobById(req: Request, res: Response) {
    try {
      const user = req.user!
      const id = req.params.id as string

      if (!id) {
        return res.status(400).json(errorResponse('Job ID is required'))
      }

      const job = await jobService.getJobById(id, getDb(req))
      if (!job) {
        return res.status(404).json(errorResponse('Job not found'))
      }

      res.json(successResponse(job, 'Job retrieved successfully'))
    } catch (error) {
      console.error('Error fetching job:', error)
      res.status(500).json(errorResponse('Failed to fetch job'))
    }
  }

  async updateJob(req: Request, res: Response) {
    try {
      const user = req.user!
      const id = req.params.id as string

      if (!id) {
        return res.status(400).json(errorResponse('Job ID is required'))
      }

      // Only users with jobs:edit permission can update jobs
      if (!hasPermission(user, 'jobs:edit')) {
        return res.status(403).json(errorResponse('Insufficient permissions to update jobs'))
      }

      const updateData: UpdateJobDto = req.body
      const job = await jobService.updateJob(id, updateData, getDb(req))
      
      if (!job) {
        return res.status(404).json(errorResponse('Job not found'))
      }

      res.json(successResponse(job, 'Job updated successfully'))
    } catch (error) {
      console.error('Error updating job:', error)
      res.status(500).json(errorResponse('Failed to update job'))
    }
  }

  async deleteJob(req: Request, res: Response) {
    try {
      const user = req.user!
      const id = req.params.id as string

      if (!id) {
        return res.status(400).json(errorResponse('Job ID is required'))
      }

      // Only users with jobs:delete permission can delete jobs
      if (!hasPermission(user, 'jobs:delete')) {
        return res.status(403).json(errorResponse('Insufficient permissions to delete jobs'))
      }

      await jobService.deleteJob(id, getDb(req))
      res.json(successResponse(null, 'Job deleted successfully'))
    } catch (error) {
      console.error('Error deleting job:', error)
      res.status(500).json(errorResponse('Failed to delete job'))
    }
  }

  // Job Application operations
  async createJobApplication(req: Request, res: Response) {
    try {
      const applicationData: CreateJobApplicationDto = req.body
      const application = await jobService.createJobApplication(applicationData, getDb(req))
      res.status(201).json(successResponse(application, 'Application submitted successfully'))
    } catch (error) {
      console.error('Error creating job application:', error)
      res.status(500).json(errorResponse('Failed to submit application'))
    }
  }

  async getJobApplications(req: Request, res: Response) {
    try {
      const user = req.user!
      const jobId = req.params.jobId as string
      const { status } = req.query

      if (!jobId) {
        return res.status(400).json(errorResponse('Job ID is required'))
      }

      const filters = {
        status: status as any,
      }

      const applications = await jobService.getJobApplications(jobId as string, getDb(req), filters)
      res.json(successResponse(applications, 'Applications retrieved successfully'))
    } catch (error) {
      console.error('Error fetching job applications:', error)
      res.status(500).json(errorResponse('Failed to fetch applications'))
    }
  }

  async updateJobApplication(req: Request, res: Response) {
    try {
      const user = req.user!
      const id = req.params.id as string

      if (!id) {
        return res.status(400).json(errorResponse('Application ID is required'))
      }

      // Only users with jobs:view permission can update applications
      if (!hasPermission(user, 'jobs:view')) {
        return res.status(403).json(errorResponse('Insufficient permissions to update applications'))
      }

      const updateData: UpdateJobApplicationDto = {
        ...req.body,
        reviewedBy: user.userId,
        reviewedAt: new Date(),
      }

      const application = await jobService.updateJobApplication(id, updateData, getDb(req), auditService.fromReq(req))
      
      if (!application) {
        return res.status(404).json(errorResponse('Application not found'))
      }

      res.json(successResponse(application, 'Application updated successfully'))
    } catch (error) {
      console.error('Error updating job application:', error)
      const msg = error instanceof Error ? error.message : 'Failed to update application'
      res.status(msg.includes('terminal state') || msg.includes('Cannot move') ? 422 : 500).json(errorResponse(msg))
    }
  }

  // Interview operations
  async createInterview(req: Request, res: Response) {
    try {
      const user = req.user!

      // Only users with jobs:create permission can schedule interviews
      if (!hasPermission(user, 'jobs:create')) {
        return res.status(403).json(errorResponse('Insufficient permissions to schedule interviews'))
      }

      const interviewData: CreateInterviewDto = req.body
      const interview = await jobService.createInterview(interviewData, getDb(req))
      res.status(201).json(successResponse(interview, 'Interview scheduled successfully'))
    } catch (error) {
      console.error('Error creating interview:', error)
      res.status(500).json(errorResponse('Failed to schedule interview'))
    }
  }

  async getInterviews(req: Request, res: Response) {
    try {
      const user = req.user!
      const { status, interviewerId, jobId } = req.query

      const isPrivileged = hasPermission(user, 'jobs:view')

      // Non-privileged users (MANAGER / EMPLOYEE) may only see interviews
      // where they are explicitly set as the interviewer.
      const resolvedInterviewerId = isPrivileged
        ? (interviewerId as string | undefined)
        : user.userId

      const filters = {
        status: status as any,
        interviewerId: resolvedInterviewerId,
        jobId: jobId as string,
      }

      const interviews = await jobService.getInterviews(getDb(req), filters)
      res.json(successResponse(interviews, 'Interviews retrieved successfully'))
    } catch (error) {
      console.error('Error fetching interviews:', error)
      res.status(500).json(errorResponse('Failed to fetch interviews'))
    }
  }

  async updateInterview(req: Request, res: Response) {
    try {
      const user = req.user!
      const id = req.params.id as string

      if (!id) {
        return res.status(400).json(errorResponse('Interview ID is required'))
      }

      const isPrivileged = hasPermission(user, 'jobs:edit')

      if (!isPrivileged) {
        // EMPLOYEE may only update an interview they are assigned to as the interviewer,
        // and only the feedback fields — not schedule/interviewer details.
        const existing = await getDb(req).interview.findUnique({
          where: { id },
          select: { interviewerId: true },
        })
        if (!existing) {
          return res.status(404).json(errorResponse('Interview not found'))
        }
        if (existing.interviewerId !== user.userId) {
          return res.status(403).json(errorResponse('You can only submit feedback for interviews assigned to you'))
        }
        // Allow only feedback fields for employees
        const { feedback, notes, rating, status } = req.body
        const safeData: UpdateInterviewDto = {}
        if (feedback !== undefined) safeData.feedback = feedback
        if (notes !== undefined) safeData.notes = notes
        if (rating !== undefined) safeData.rating = rating
        if (status !== undefined) safeData.status = status
        const interview = await jobService.updateInterview(id, safeData, getDb(req))
        if (!interview) {
          return res.status(404).json(errorResponse('Interview not found'))
        }
        return res.json(successResponse(interview, 'Interview feedback saved successfully'))
      }

      const updateData: UpdateInterviewDto = req.body
      const interview = await jobService.updateInterview(id, updateData, getDb(req))

      if (!interview) {
        return res.status(404).json(errorResponse('Interview not found'))
      }

      res.json(successResponse(interview, 'Interview updated successfully'))
    } catch (error) {
      console.error('Error updating interview:', error)
      res.status(500).json(errorResponse('Failed to update interview'))
    }
  }

  async deleteInterview(req: Request, res: Response) {
    try {
      const user = req.user!
      const id = req.params.id as string

      if (!id) {
        return res.status(400).json(errorResponse('Interview ID is required'))
      }

      // Only users with jobs:delete permission can delete interviews
      if (!hasPermission(user, 'jobs:delete')) {
        return res.status(403).json(errorResponse('Insufficient permissions to delete interviews'))
      }

      await jobService.deleteInterview(id, getDb(req))
      res.json(successResponse(null, 'Interview deleted successfully'))
    } catch (error) {
      console.error('Error deleting interview:', error)
      res.status(500).json(errorResponse('Failed to delete interview'))
    }
  }

  // Utility operations
  async getEligibleInterviewers(req: Request, res: Response) {
    try {
      const interviewers = await jobService.getEligibleInterviewers(getDb(req))
      res.json(successResponse(interviewers, 'Eligible interviewers retrieved successfully'))
    } catch (error) {
      console.error('Error fetching eligible interviewers:', error)
      res.status(500).json(errorResponse('Failed to fetch eligible interviewers'))
    }
  }

  async getJobStats(req: Request, res: Response) {
    try {
      const stats = await jobService.getJobStats(getDb(req))
      res.json(successResponse(stats, 'Job statistics retrieved successfully'))
    } catch (error) {
      console.error('Error fetching job statistics:', error)
      res.status(500).json(errorResponse('Failed to fetch job statistics'))
    }
  }

  // ── Offer controllers ─────────────────────────────────────────────────────────

  async getOffer(req: Request, res: Response) {
    try {
      const { id } = req.params
      const offer = await jobService.getOffer(id as string, getDb(req))
      if (!offer) return res.status(404).json(errorResponse('Offer not found'))
      res.json(successResponse(offer, 'Offer retrieved successfully'))
    } catch (error) {
      console.error('Error fetching offer:', error)
      res.status(500).json(errorResponse('Failed to fetch offer'))
    }
  }

  async createOffer(req: Request, res: Response) {
    try {
      const user = req.user!
      if (!hasPermission(user, 'jobs:create')) {
        return res.status(403).json(errorResponse('Insufficient permissions to create offers'))
      }
      const { id } = req.params
      const data: CreateOfferDto = req.body
      const offer = await jobService.createOffer(id as string, data, user.userId, getDb(req), auditService.fromReq(req))
      res.status(201).json(successResponse(offer, 'Offer created and sent successfully'))
    } catch (error) {
      console.error('Error creating offer:', error)
      const msg = error instanceof Error ? error.message : 'Failed to create offer'
      res.status(msg.includes('Cannot create offer') || msg.includes('already exists') ? 422 : 500).json(errorResponse(msg))
    }
  }

  async updateOfferStatus(req: Request, res: Response) {
    try {
      const user = req.user!
      if (!hasPermission(user, 'jobs:edit')) {
        return res.status(403).json(errorResponse('Insufficient permissions to update offer status'))
      }
      const { id } = req.params
      const data: UpdateOfferStatusDto = req.body
      const offer = await jobService.updateOfferStatus(id as string, data, getDb(req), auditService.fromReq(req))
      res.json(successResponse(offer, 'Offer status updated successfully'))
    } catch (error) {
      console.error('Error updating offer status:', error)
      const msg = error instanceof Error ? error.message : 'Failed to update offer status'
      res.status(msg.includes('not found') ? 404 : 500).json(errorResponse(msg))
    }
  }

  // ── Hire controller ────────────────────────────────────────────────────────

  async hireCandidate(req: Request, res: Response) {
    try {
      const user = req.user!
      if (!hasPermission(user, 'jobs:create')) {
        return res.status(403).json(errorResponse('Insufficient permissions to hire candidates'))
      }
      const { id } = req.params
      const data: HireCandidateDto = req.body
      const frontendUrl = (req.headers['x-frontend-url'] as string | undefined) ??
        process.env['TENANT_WEB_URL'] ?? 'http://localhost:3000'
      const result = await jobService.hireCandidate(
        id as string,
        data,
        user.userId,
        getDb(req),
        auditService.fromReq(req),
        frontendUrl,
      )
      res.status(201).json(successResponse(result, 'Candidate hired successfully'))
    } catch (error) {
      console.error('Error hiring candidate:', error)
      const msg = error instanceof Error ? error.message : 'Failed to hire candidate'
      res.status(msg.includes('Cannot hire') || msg.includes('already been hired') || msg.includes('already exists') ? 422 : 500).json(errorResponse(msg))
    }
  }
}
