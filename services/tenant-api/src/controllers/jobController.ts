import { getDb } from '../utils/getDb';
import type { Request, Response } from 'express'
import { JobService } from '../services/jobService'
import type { CreateJobDto, UpdateJobDto, CreateJobApplicationDto, UpdateJobApplicationDto, CreateInterviewDto, UpdateInterviewDto } from '../types'
import { successResponse, errorResponse } from '../utils/response'

const jobService = new JobService()

export class JobController {
  // Job CRUD operations
  async createJob(req: Request, res: Response) {
    try {
      const user = req.user!
      const companyId = user.companyId

      // Only Admin and HR can create jobs
      if (user.role !== 'ADMIN' && user.role !== 'HR') {
        return res.status(403).json(errorResponse('Only Admin and HR can create jobs'))
      }

      const jobData: CreateJobDto = {
        ...req.body,
        companyId,
      }

      const job = await jobService.createJob(jobData, user.id)
      res.status(201).json(successResponse(job, 'Job created successfully'))
    } catch (error) {
      console.error('Error creating job:', error)
      res.status(500).json(errorResponse('Failed to create job'))
    }
  }

  async getJobs(req: Request, res: Response) {
    try {
      const user = req.user!
      const companyId = user.companyId
      const { status, department, type, isActive } = req.query

      const filters = {
        status: status as any,
        department: department as string,
        type: type as string,
        isActive: isActive === 'true' ? true : isActive === 'false' ? false : undefined,
      }

      const jobs = await jobService.getJobs(companyId, filters)
      res.json(successResponse(jobs, 'Jobs retrieved successfully'))
    } catch (error) {
      console.error('Error fetching jobs:', error)
      res.status(500).json(errorResponse('Failed to fetch jobs'))
    }
  }

  async getJobById(req: Request, res: Response) {
    try {
      const user = req.user!
      const companyId = user.companyId
      const { id } = req.params

      if (!id) {
        return res.status(400).json(errorResponse('Job ID is required'))
      }

      const job = await jobService.getJobById(id, companyId)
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
      const companyId = user.companyId
      const { id } = req.params

      if (!id) {
        return res.status(400).json(errorResponse('Job ID is required'))
      }

      // Only Admin and HR can update jobs
      if (user.role !== 'ADMIN' && user.role !== 'HR') {
        return res.status(403).json(errorResponse('Only Admin and HR can update jobs'))
      }

      const updateData: UpdateJobDto = req.body
      const job = await jobService.updateJob(id, updateData, companyId)
      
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
      const companyId = user.companyId
      const { id } = req.params

      if (!id) {
        return res.status(400).json(errorResponse('Job ID is required'))
      }

      // Only Admin and HR can delete jobs
      if (user.role !== 'ADMIN' && user.role !== 'HR') {
        return res.status(403).json(errorResponse('Only Admin and HR can delete jobs'))
      }

      await jobService.deleteJob(id, companyId)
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
      const application = await jobService.createJobApplication(applicationData)
      res.status(201).json(successResponse(application, 'Application submitted successfully'))
    } catch (error) {
      console.error('Error creating job application:', error)
      res.status(500).json(errorResponse('Failed to submit application'))
    }
  }

  async getJobApplications(req: Request, res: Response) {
    try {
      const user = req.user!
      const companyId = user.companyId
      const { jobId } = req.params
      const { status } = req.query

      if (!jobId) {
        return res.status(400).json(errorResponse('Job ID is required'))
      }

      const filters = {
        status: status as any,
      }

      const applications = await jobService.getJobApplications(jobId, companyId, filters)
      res.json(successResponse(applications, 'Applications retrieved successfully'))
    } catch (error) {
      console.error('Error fetching job applications:', error)
      res.status(500).json(errorResponse('Failed to fetch applications'))
    }
  }

  async updateJobApplication(req: Request, res: Response) {
    try {
      const user = req.user!
      const companyId = user.companyId
      const { id } = req.params

      if (!id) {
        return res.status(400).json(errorResponse('Application ID is required'))
      }

      // Only Admin, HR, and Manager can update applications
      if (user.role !== 'ADMIN' && user.role !== 'HR' && user.role !== 'MANAGER') {
        return res.status(403).json(errorResponse('Only Admin, HR, and Manager can update applications'))
      }

      const updateData: UpdateJobApplicationDto = {
        ...req.body,
        reviewedBy: user.id,
        reviewedAt: new Date(),
      }

      const application = await jobService.updateJobApplication(id, updateData, companyId)
      
      if (!application) {
        return res.status(404).json(errorResponse('Application not found'))
      }

      res.json(successResponse(application, 'Application updated successfully'))
    } catch (error) {
      console.error('Error updating job application:', error)
      res.status(500).json(errorResponse('Failed to update application'))
    }
  }

  // Interview operations
  async createInterview(req: Request, res: Response) {
    try {
      const user = req.user!
      const companyId = user.companyId

      // Only Admin and HR can schedule interviews
      if (user.role !== 'ADMIN' && user.role !== 'HR') {
        return res.status(403).json(errorResponse('Only Admin and HR can schedule interviews'))
      }

      const interviewData: CreateInterviewDto = req.body
      const interview = await jobService.createInterview(interviewData, companyId)
      res.status(201).json(successResponse(interview, 'Interview scheduled successfully'))
    } catch (error) {
      console.error('Error creating interview:', error)
      res.status(500).json(errorResponse('Failed to schedule interview'))
    }
  }

  async getInterviews(req: Request, res: Response) {
    try {
      const user = req.user!
      const companyId = user.companyId
      const { status, interviewerId, jobId } = req.query

      const filters = {
        status: status as any,
        interviewerId: interviewerId as string,
        jobId: jobId as string,
      }

      const interviews = await jobService.getInterviews(companyId, filters)
      res.json(successResponse(interviews, 'Interviews retrieved successfully'))
    } catch (error) {
      console.error('Error fetching interviews:', error)
      res.status(500).json(errorResponse('Failed to fetch interviews'))
    }
  }

  async updateInterview(req: Request, res: Response) {
    try {
      const user = req.user!
      const companyId = user.companyId
      const { id } = req.params

      if (!id) {
        return res.status(400).json(errorResponse('Interview ID is required'))
      }

      // Only Admin, HR, and Manager can update interviews
      if (user.role !== 'ADMIN' && user.role !== 'HR' && user.role !== 'MANAGER') {
        return res.status(403).json(errorResponse('Only Admin, HR, and Manager can update interviews'))
      }

      const updateData: UpdateInterviewDto = req.body
      const interview = await jobService.updateInterview(id, updateData, companyId)
      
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
      const companyId = user.companyId
      const { id } = req.params

      if (!id) {
        return res.status(400).json(errorResponse('Interview ID is required'))
      }

      // Only Admin and HR can delete interviews
      if (user.role !== 'ADMIN' && user.role !== 'HR') {
        return res.status(403).json(errorResponse('Only Admin and HR can delete interviews'))
      }

      await jobService.deleteInterview(id, companyId)
      res.json(successResponse(null, 'Interview deleted successfully'))
    } catch (error) {
      console.error('Error deleting interview:', error)
      res.status(500).json(errorResponse('Failed to delete interview'))
    }
  }

  // Utility operations
  async getEligibleInterviewers(req: Request, res: Response) {
    try {
      const user = req.user!
      const companyId = user.companyId

      const interviewers = await jobService.getEligibleInterviewers(companyId)
      res.json(successResponse(interviewers, 'Eligible interviewers retrieved successfully'))
    } catch (error) {
      console.error('Error fetching eligible interviewers:', error)
      res.status(500).json(errorResponse('Failed to fetch eligible interviewers'))
    }
  }

  async getJobStats(req: Request, res: Response) {
    try {
      const user = req.user!
      const companyId = user.companyId

      const stats = await jobService.getJobStats(companyId)
      res.json(successResponse(stats, 'Job statistics retrieved successfully'))
    } catch (error) {
      console.error('Error fetching job statistics:', error)
      res.status(500).json(errorResponse('Failed to fetch job statistics'))
    }
  }
}

