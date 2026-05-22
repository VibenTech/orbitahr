import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import type { UserRole } from '@/lib/role-utils'
import { apiClient } from '@/lib/api'

// Types
export interface Job {
  id: string
  title: string
  description: string
  department: string
  location?: string
  type: 'FULL_TIME' | 'PART_TIME' | 'CONTRACT' | 'INTERNSHIP' | 'FREELANCE'
  salaryMin?: number
  salaryMax?: number
  salaryRange?: string
  status: 'DRAFT' | 'PUBLISHED' | 'CLOSED' | 'CANCELLED'
  postedDate?: string
  deadline?: string
  requirements?: string
  benefits?: string
  experienceLevel?: string
  isRemote: boolean
  isActive: boolean
  createdById: string
  createdAt: string
  updatedAt: string
  createdBy: {
    id: string
    firstName: string
    lastName: string
    email: string
  }
  _count: {
    applications: number
    interviews: number
  }
}

export interface JobApplication {
  id: string
  jobId: string
  candidateName: string
  candidateEmail: string
  candidatePhone?: string
  resume?: string
  resumeUrl?: string
  resume_url?: string
  coverLetter?: string
  experience?: string
  status: 'APPLIED' | 'REVIEWED' | 'SHORTLISTED' | 'INTERVIEW_SCHEDULED' | 'INTERVIEWED' | 'OFFERED' | 'ACCEPTED' | 'REJECTED' | 'WITHDRAWN' | 'HIRED'
  rating?: number
  notes?: string
  appliedDate: string
  reviewedAt?: string
  reviewedBy?: string
  shortlistedAt?: string
  shortlistedBy?: string
  rejectedAt?: string
  rejectedBy?: string
  rejectionReason?: string
  hiredUserId?: string
  hiredAt?: string
  createdAt: string
  updatedAt: string
  job: {
    id: string
    title: string
    department: string
  }
  reviewer?: {
    id: string
    firstName: string
    lastName: string
    email: string
  }
  shortlister?: {
    id: string
    firstName: string
    lastName: string
    email: string
  }
  rejector?: {
    id: string
    firstName: string
    lastName: string
    email: string
  }
  interviews: Interview[]
  offer?: Offer
}

export type OfferStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'ACCEPTED' | 'DECLINED'

export interface Offer {
  id: string
  applicationId: string
  jobId: string
  salary: string // Decimal serialized as string
  joiningDate: string
  position: string
  department: string
  managerId?: string
  expiryDate: string
  status: OfferStatus
  notes?: string
  createdById: string
  createdAt: string
  updatedAt: string
}

export interface Interview {
  id: string
  jobId: string
  applicationId: string
  scheduledDate: string
  scheduledTime: string
  type: 'PHONE' | 'VIDEO' | 'IN_PERSON' | 'TECHNICAL' | 'HR' | 'FINAL'
  status: 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED' | 'RESCHEDULED' | 'NO_SHOW'
  interviewer: string
  round: number
  recommendation?: 'STRONG_HIRE' | 'HIRE' | 'NEUTRAL' | 'NO_HIRE' | 'STRONG_NO_HIRE'
  scorecard?: { skill: string; rating: number }[]
  interviewerId?: string
  location?: string
  meetingLink?: string
  notes?: string
  feedback?: string
  rating?: number
  duration?: number
  conductedAt?: string
  createdAt: string
  updatedAt: string
  job: {
    id: string
    title: string
    department: string
  }
  application: {
    id: string
    candidateName: string
    candidateEmail: string
    status: string
  }
  interviewerUser?: {
    id: string
    firstName: string
    lastName: string
    email: string
    role: string
  }
}

export interface JobStats {
  totalJobs: number
  publishedJobs: number
  totalApplications: number
  pendingApplications: number
  scheduledInterviews: number
}

export interface EligibleInterviewer {
  id: string
  firstName: string
  lastName: string
  email: string
  role: Extract<UserRole, 'ADMIN' | 'HR' | 'MANAGER'>
  department?: {
    id: string
    name: string
  }
}

// Job CRUD hooks
export const useJobs = (filters?: {
  status?: string
  department?: string
  type?: string
  isActive?: boolean
}) => {
  return useQuery({
    queryKey: ['jobs', filters],
    queryFn: async () => {
      const response = await apiClient.getJobs(filters)
      return response.data as Job[]
    },
  })
}

export const useJob = (id: string) => {
  return useQuery({
    queryKey: ['job', id],
    queryFn: async () => {
      const response = await apiClient.getJob(id)
      return response.data as Job
    },
    enabled: !!id,
  })
}

export const useCreateJob = () => {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: async (data: Partial<Job>) => {
      const response = await apiClient.createJob(data as any)
      return response.data as Job
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['jobs'] })
    },
  })
}

export const useUpdateJob = () => {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<Job> }) => {
      const response = await apiClient.updateJob(id, data as any)
      return response.data as Job
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: ['jobs'] })
      queryClient.invalidateQueries({ queryKey: ['job', id] })
    },
  })
}

export const useDeleteJob = () => {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: async (id: string) => {
      const response = await apiClient.deleteJob(id)
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['jobs'] })
    },
  })
}

// Job Application hooks
export const useJobApplications = (jobId: string, filters?: { status?: string }) => {
  return useQuery({
    queryKey: ['job-applications', jobId, filters],
    queryFn: async () => {
      const response = await apiClient.getJobApplications(jobId, filters || {})
      return response.data as JobApplication[]
    },
    enabled: !!jobId,
  })
}

export const useCreateJobApplication = () => {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: async (data: Partial<JobApplication>) => {
      const response = await apiClient.createJobApplication(data as any)
      return response.data as JobApplication
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['job-applications', variables.jobId] })
      queryClient.invalidateQueries({ queryKey: ['job', variables.jobId] })
    },
  })
}

export const useUpdateJobApplication = () => {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<JobApplication> }) => {
      const response = await apiClient.updateJobApplication(id, data as any)
      return response.data as JobApplication
    },
    onSuccess: (application) => {
      const jobId = application?.jobId ?? (application as { job?: { id?: string } })?.job?.id
      if (!jobId) return
      void queryClient.invalidateQueries({ queryKey: ['job-applications', jobId] })
      void queryClient.invalidateQueries({ queryKey: ['job', jobId] })
      void queryClient.invalidateQueries({ queryKey: ['jobs'] })
      void queryClient.invalidateQueries({ queryKey: ['job-stats'] })
    },
  })
}

// Interview hooks
export const useInterviews = (filters?: {
  status?: string
  interviewerId?: string
  jobId?: string
}) => {
  return useQuery({
    queryKey: ['interviews', filters],
    queryFn: async () => {
      const response = await apiClient.getInterviews(filters || {})
      return response.data as Interview[]
    },
  })
}

export const useCreateInterview = () => {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: async (data: Partial<Interview>) => {
      const response = await apiClient.createInterview(data as any)
      return response.data as Interview
    },
    onSuccess: (_, variables) => {
      void queryClient.invalidateQueries({ queryKey: ['interviews'] })
      void queryClient.invalidateQueries({ queryKey: ['job-applications', variables.jobId] })
      void queryClient.invalidateQueries({ queryKey: ['job', variables.jobId] })
      void queryClient.invalidateQueries({ queryKey: ['jobs'] })
      void queryClient.invalidateQueries({ queryKey: ['job-stats'] })
    },
  })
}

export const useUpdateInterview = () => {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<Interview> }) => {
      const response = await apiClient.updateInterview(id, data as any)
      return response.data as Interview
    },
    onSuccess: (interview) => {
      void queryClient.invalidateQueries({ queryKey: ['interviews'] })
      const jobId =
        interview?.jobId ??
        (interview as { job?: { id?: string } })?.job?.id
      if (!jobId) return
      void queryClient.invalidateQueries({ queryKey: ['job-applications', jobId] })
      void queryClient.invalidateQueries({ queryKey: ['job', jobId] })
      void queryClient.invalidateQueries({ queryKey: ['jobs'] })
      void queryClient.invalidateQueries({ queryKey: ['job-stats'] })
    },
  })
}

export const useDeleteInterview = () => {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: async (id: string) => {
      const response = await apiClient.deleteInterview(id)
      return response.data
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['interviews'] })
      void queryClient.invalidateQueries({ queryKey: ['job'] })
      void queryClient.invalidateQueries({ queryKey: ['jobs'] })
      void queryClient.invalidateQueries({ queryKey: ['job-stats'] })
    },
  })
}

// Utility hooks
export const useEligibleInterviewers = () => {
  return useQuery({
    queryKey: ['eligible-interviewers'],
    queryFn: async () => {
      const response = await apiClient.getEligibleInterviewers()
      return response.data as EligibleInterviewer[]
    },
  })
}

export const useJobStats = () => {
  return useQuery({
    queryKey: ['job-stats'],
    queryFn: async () => {
      const response = await apiClient.getJobStats()
      return response.data as JobStats
    },
  })
}

// Offer hooks
export const useOffer = (applicationId: string) => {
  return useQuery({
    queryKey: ['offer', applicationId],
    queryFn: async () => {
      const response = await apiClient.getOffer(applicationId)
      return response.data as Offer | null
    },
    enabled: !!applicationId,
  })
}

export const useCreateOffer = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ applicationId, data }: { applicationId: string; data: {
      salary: number
      joiningDate: string
      position: string
      department: string
      managerId?: string
      expiryDate: string
      notes?: string
    } }) => {
      const response = await apiClient.createOffer(applicationId, data)
      return response.data as Offer
    },
    onSuccess: (_offer, { applicationId }) => {
      void queryClient.invalidateQueries({ queryKey: ['offer', applicationId] })
      void queryClient.invalidateQueries({ queryKey: ['job-applications'] })
      void queryClient.invalidateQueries({ queryKey: ['job'] })
      void queryClient.invalidateQueries({ queryKey: ['jobs'] })
    },
  })
}

export const useUpdateOfferStatus = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ applicationId, status, notes }: { applicationId: string; status: string; notes?: string }) => {
      const response = await apiClient.updateOfferStatus(applicationId, { status, notes })
      return response.data as Offer
    },
    onSuccess: (_offer, { applicationId }) => {
      void queryClient.invalidateQueries({ queryKey: ['offer', applicationId] })
      void queryClient.invalidateQueries({ queryKey: ['job-applications'] })
      void queryClient.invalidateQueries({ queryKey: ['job'] })
      void queryClient.invalidateQueries({ queryKey: ['jobs'] })
    },
  })
}

export const useHireCandidate = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ applicationId, data }: {
      applicationId: string
      data: {
        joiningDate: string
        departmentId?: string
        positionId?: string
        managerId?: string
        salary?: number
        accountMode: 'INVITE' | 'DIRECT'
        password?: string
        initiateOnboarding?: boolean
        assetIds?: string[]
        sendAnnouncement?: boolean
        sendWelcomeEmail?: boolean
      }
    }) => {
      const response = await apiClient.hireCandidate(applicationId, data)
      return response.data
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['job-applications'] })
      void queryClient.invalidateQueries({ queryKey: ['job'] })
      void queryClient.invalidateQueries({ queryKey: ['jobs'] })
      void queryClient.invalidateQueries({ queryKey: ['job-stats'] })
      void queryClient.invalidateQueries({ queryKey: ['offer'] })
    },
  })
}
