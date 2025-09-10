// API client functions for test management

export interface Test {
  id: string
  title: string
  description?: string
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED'
  totalTime?: number
  perQuestionTime?: number
  passingScore?: number
  instructions?: string
  createdAt: string
  questions: Question[]
  _count: {
    attempts: number
    invitations: number
  }
}

export interface Question {
  id: string
  question: string
  type: 'MULTIPLE_CHOICE' | 'TRUE_FALSE' | 'QUESTION_ANSWER' | 'CODE_EDITOR'
  options?: {
    options: string[]
    correctAnswers: number[]
  }
  correctAnswer?: string
  points: number
  order: number
  timeLimit?: number
}

export interface TestAttempt {
  id: string
  status: 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED' | 'TIMED_OUT'
  score?: number
  startedAt?: string
  completedAt?: string
  timeSpent?: number
  totalQuestions: number
  correctAnswers: number
  autoSubmitted: boolean
  test: {
    id: string
    title: string
    passingScore?: number
  }
}

export interface TestInvitation {
  id: string
  status: 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'EXPIRED'
  invitedAt: string
  expiresAt?: string
  test: {
    id: string
    title: string
    description?: string
    totalTime?: number
    perQuestionTime?: number
    passingScore?: number
  }
  inviter: {
    firstName: string
    lastName: string
  }
}

const API_BASE = '/api/tests'

// Helper function to get auth headers
const getAuthHeaders = () => {
  const token = localStorage.getItem('token')
  return {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`
  }
}

// Test Management (Admin)
export const testApi = {
  // Get all tests (Admin only)
  async getAllTests(params?: { page?: number; limit?: number; status?: string }) {
    const searchParams = new URLSearchParams()
    if (params?.page) searchParams.append('page', params.page.toString())
    if (params?.limit) searchParams.append('limit', params.limit.toString())
    if (params?.status) searchParams.append('status', params.status)

    const response = await fetch(`${API_BASE}?${searchParams}`, {
      headers: getAuthHeaders()
    })

    if (!response.ok) {
      throw new Error('Failed to fetch tests')
    }

    return response.json()
  },

  // Create a new test
  async createTest(data: {
    title: string
    description?: string
    totalTime?: number
    perQuestionTime?: number
    passingScore?: number
    instructions?: string
  }) {
    const response = await fetch(API_BASE, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data)
    })

    if (!response.ok) {
      throw new Error('Failed to create test')
    }

    return response.json()
  },

  // Get test by ID
  async getTestById(testId: string) {
    const response = await fetch(`${API_BASE}/${testId}`, {
      headers: getAuthHeaders()
    })

    if (!response.ok) {
      throw new Error('Failed to fetch test')
    }

    return response.json()
  },

  // Update test
  async updateTest(testId: string, data: Partial<Test>) {
    const response = await fetch(`${API_BASE}/${testId}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(data)
    })

    if (!response.ok) {
      throw new Error('Failed to update test')
    }

    return response.json()
  },

  // Delete test
  async deleteTest(testId: string) {
    const response = await fetch(`${API_BASE}/${testId}`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    })

    if (!response.ok) {
      throw new Error('Failed to delete test')
    }

    return response.json()
  }
}

// Question Management (Admin)
export const questionApi = {
  // Add question to test
  async addQuestion(testId: string, data: {
    question: string
    type: 'MULTIPLE_CHOICE' | 'TRUE_FALSE' | 'QUESTION_ANSWER' | 'CODE_EDITOR'
    options?: any
    correctAnswer?: string
    points?: number
    order: number
    timeLimit?: number
  }) {
    const response = await fetch(`${API_BASE}/${testId}/questions`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data)
    })

    if (!response.ok) {
      throw new Error('Failed to add question')
    }

    return response.json()
  },

  // Update question
  async updateQuestion(testId: string, questionId: string, data: Partial<Question>) {
    const response = await fetch(`${API_BASE}/${testId}/questions/${questionId}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(data)
    })

    if (!response.ok) {
      throw new Error('Failed to update question')
    }

    return response.json()
  },

  // Delete question
  async deleteQuestion(testId: string, questionId: string) {
    const response = await fetch(`${API_BASE}/${testId}/questions/${questionId}`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    })

    if (!response.ok) {
      throw new Error('Failed to delete question')
    }

    return response.json()
  }
}

// Test Invitations
export const invitationApi = {
  // Invite user to test
  async inviteUser(testId: string, data: {
    userId: string
    message?: string
    expiresAt?: string
  }) {
    const response = await fetch(`${API_BASE}/${testId}/invite`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data)
    })

    if (!response.ok) {
      throw new Error('Failed to invite user')
    }

    return response.json()
  },

  // Get user's invitations
  async getUserInvitations() {
    const response = await fetch(`${API_BASE}/invitations`, {
      headers: getAuthHeaders()
    })

    if (!response.ok) {
      throw new Error('Failed to fetch invitations')
    }

    return response.json()
  },

  // Accept invitation
  async acceptInvitation(invitationId: string) {
    const response = await fetch(`${API_BASE}/invitations/${invitationId}/accept`, {
      method: 'POST',
      headers: getAuthHeaders()
    })

    if (!response.ok) {
      throw new Error('Failed to accept invitation')
    }

    return response.json()
  },

  // Decline invitation
  async declineInvitation(invitationId: string) {
    const response = await fetch(`${API_BASE}/invitations/${invitationId}/decline`, {
      method: 'POST',
      headers: getAuthHeaders()
    })

    if (!response.ok) {
      throw new Error('Failed to decline invitation')
    }

    return response.json()
  }
}

// Test Taking
export const testTakingApi = {
  // Start test attempt
  async startTest(testId: string) {
    const response = await fetch(`${API_BASE}/${testId}/start`, {
      method: 'POST',
      headers: getAuthHeaders()
    })

    if (!response.ok) {
      throw new Error('Failed to start test')
    }

    return response.json()
  },

  // Submit answer for question
  async submitAnswer(testId: string, data: {
    questionId: string
    answer: string
    timeSpent?: number
  }) {
    const response = await fetch(`${API_BASE}/${testId}/submit-answer`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data)
    })

    if (!response.ok) {
      throw new Error('Failed to submit answer')
    }

    return response.json()
  },

  // Submit test attempt
  async submitTest(testId: string) {
    const response = await fetch(`${API_BASE}/${testId}/submit`, {
      method: 'POST',
      headers: getAuthHeaders()
    })

    if (!response.ok) {
      throw new Error('Failed to submit test')
    }

    return response.json()
  }
}

// Test Results
export const resultsApi = {
  // Get user's test attempts
  async getUserAttempts(params?: { page?: number; limit?: number }) {
    const searchParams = new URLSearchParams()
    if (params?.page) searchParams.append('page', params.page.toString())
    if (params?.limit) searchParams.append('limit', params.limit.toString())

    const response = await fetch(`${API_BASE}/attempts?${searchParams}`, {
      headers: getAuthHeaders()
    })

    if (!response.ok) {
      throw new Error('Failed to fetch attempts')
    }

    return response.json()
  },

  // Get test attempt details
  async getAttemptDetails(attemptId: string) {
    const response = await fetch(`${API_BASE}/attempts/${attemptId}`, {
      headers: getAuthHeaders()
    })

    if (!response.ok) {
      throw new Error('Failed to fetch attempt details')
    }

    return response.json()
  }
}

// Utility functions
export const testUtils = {
  // Format time in minutes to human readable format
  formatTime(minutes?: number): string {
    if (!minutes) return 'No limit'
    if (minutes < 60) return `${minutes}m`
    const hours = Math.floor(minutes / 60)
    const remainingMinutes = minutes % 60
    return remainingMinutes > 0 ? `${hours}h ${remainingMinutes}m` : `${hours}h`
  },

  // Format time in seconds to human readable format
  formatTimeSeconds(seconds: number): string {
    const hours = Math.floor(seconds / 3600)
    const minutes = Math.floor((seconds % 3600) / 60)
    const secs = seconds % 60
    
    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
    }
    return `${minutes}:${secs.toString().padStart(2, '0')}`
  },

  // Get status badge variant
  getStatusBadgeVariant(status: string): 'default' | 'secondary' | 'destructive' | 'outline' {
    const variants = {
      DRAFT: 'secondary',
      PUBLISHED: 'default',
      ARCHIVED: 'destructive',
      PENDING: 'secondary',
      ACCEPTED: 'default',
      DECLINED: 'destructive',
      EXPIRED: 'outline',
      NOT_STARTED: 'secondary',
      IN_PROGRESS: 'default',
      COMPLETED: 'default',
      TIMED_OUT: 'destructive'
    } as const

    return variants[status as keyof typeof variants] || 'secondary'
  },

  // Check if test is available for taking
  isTestAvailable(test: Test, userRole: string): boolean {
    if (userRole === 'ADMIN') return true
    return test.status === 'PUBLISHED'
  },

  // Calculate test duration
  calculateTestDuration(test: Test): string {
    if (test.totalTime) {
      return this.formatTime(test.totalTime)
    }
    
    if (test.perQuestionTime && test.questions.length > 0) {
      const totalMinutes = test.perQuestionTime * test.questions.length
      return this.formatTime(totalMinutes)
    }
    
    return 'No time limit'
  }
}

