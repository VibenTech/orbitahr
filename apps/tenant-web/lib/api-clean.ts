// API client for WorkSyncPro backend
import Cookies from 'js-cookie'

// Determine API base URL based on environment
const getApiBaseUrl = () => {
  // Default to environment variable or localhost
  return process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
};

const API_BASE_URL = getApiBaseUrl();

export interface ApiResponse<T = any> {
  success: boolean;
  message: string;
  data?: T;
  error?: string;
  pagination?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

// User types
export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: 'ADMIN' | 'MANAGER' | 'HR' | 'EMPLOYEE';
  companyId: string;
  avatar?: string;
  departmentId?: string;
  position?: string;
  phone?: string;
  address?: string;
  city?: string;
  country?: string;
  dateOfBirth?: string;
  hireDate: string;
  isActive: boolean;
  jobType?: 'ONSITE' | 'REMOTE' | 'HYBRID';
  workingHours?: number;
  basicSalary?: number;
  salary?: number;
  company?: {
    id: string;
    name: string;
  };
  department?: {
    id: string;
    name: string;
  };
  manager?: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  };
  salaryAllowances?: Array<{
    id: string;
    name: string;
    amount: number;
    isActive: boolean;
  }>;
}

// Auth types
export interface LoginRequest {
  email: string;
  password: string;
}

export interface SignupRequest {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  companyName: string;
  companySize: string;
  confirmPassword: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  role: 'ADMIN' | 'MANAGER' | 'HR' | 'EMPLOYEE';
  companyId: string;
  departmentId?: string;
  position?: string;
  phone?: string;
  address?: string;
  city?: string;
  country?: string;
  dateOfBirth?: string;
  hireDate: string;
  managerId?: string;
  jobType?: 'ONSITE' | 'REMOTE' | 'HYBRID';
  workingHours?: number;
  basicSalary?: number;
  salary?: number;
  allowances?: Array<{
    name: string;
    amount: number;
  }>;
}

export interface AuthResponse {
  user: User;
  token: string;
}

// Query types
export interface PaginationQuery {
  page?: number;
  limit?: number;
}

export interface SortQuery {
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface FilterQuery {
  search?: string;
  status?: string;
  role?: 'ADMIN' | 'MANAGER' | 'HR' | 'EMPLOYEE';
  departmentId?: string;
  companyId?: string;
  projectId?: string;
  userId?: string;
  type?: string;
  dateFrom?: string;
  dateTo?: string;
  isActive?: boolean;
  year?: number;
  isRecurring?: boolean;
}

class ApiClient {
  private baseURL: string;

  constructor(baseURL: string) {
    this.baseURL = baseURL;
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<ApiResponse<T>> {
    const url = `${this.baseURL}${endpoint}`;
    
    // Get token from cookies
    const token = typeof window !== 'undefined' ? Cookies.get('auth_token') : null;
    
    const config: RequestInit = {
      headers: {
        'Content-Type': 'application/json',
        ...(token && { Authorization: `Bearer ${token}` }),
        ...options.headers,
      },
      ...options,
    };

    try {
      console.log('Making API request to:', url);
      const response = await fetch(url, config);
      
      // Check if response is ok before trying to parse JSON
      if (!response.ok) {
        // Handle authentication errors
        if (response.status === 401) {
          // Clear invalid token from cookies
          if (typeof window !== 'undefined') {
            Cookies.remove('auth_token');
          }
          throw new Error('Authentication failed. Please login again.');
        }

        // Try to get error message from response
        let errorMessage = `HTTP error! status: ${response.status}`;
        try {
          const errorData = await response.json();
          errorMessage = errorData.message || errorMessage;
        } catch {
          // If we can't parse JSON, use the status text
          errorMessage = response.statusText || errorMessage;
        }
        
        throw new Error(errorMessage);
      }

      const data = await response.json();
      return data;
    } catch (error) {
      console.error('API request failed:', error);
      
      if (error instanceof Error) {
        // Check for specific network errors
        if (error.message.includes('Failed to fetch')) {
          throw new Error('Unable to connect to server. Please check your internet connection and try again.');
        }
        throw error;
      }
      throw new Error('Network error occurred');
    }
  }

  // Auth endpoints
  async signup(userData: SignupRequest): Promise<ApiResponse<AuthResponse>> {
    return this.request('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify(userData),
    });
  }

  async login(email: string, password: string): Promise<ApiResponse<AuthResponse>> {
    return this.request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  }

  async register(userData: RegisterRequest): Promise<ApiResponse<AuthResponse>> {
    return this.request('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(userData),
    });
  }

  async getProfile(): Promise<ApiResponse<User>> {
    return this.request('/api/auth/profile');
  }

  async updateProfile(updates: Partial<User>): Promise<ApiResponse<User>> {
    return this.request('/api/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
  }

  async changePassword(currentPassword: string, newPassword: string): Promise<ApiResponse<any>> {
    return this.request('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    });
  }

  async verifyToken(): Promise<ApiResponse<any>> {
    return this.request('/api/auth/verify-token', {
      method: 'POST',
    });
  }

  async logout(): Promise<ApiResponse<any>> {
    return this.request('/api/auth/logout', {
      method: 'POST',
    });
  }

  // Dashboard endpoints
  async getDashboard(): Promise<ApiResponse<any>> {
    return this.request('/api/dashboard');
  }

  async getAdminDashboard(): Promise<ApiResponse<any>> {
    return this.request('/api/dashboard/admin');
  }

  async getHRDashboard(): Promise<ApiResponse<any>> {
    return this.request('/api/dashboard/hr');
  }

  async getManagerDashboard(): Promise<ApiResponse<any>> {
    return this.request('/api/dashboard/manager');
  }

  async getEmployeeDashboard(): Promise<ApiResponse<any>> {
    return this.request('/api/dashboard/employee');
  }

  // Health check
  async healthCheck(): Promise<ApiResponse<any>> {
    return this.request('/health');
  }
}

// Create and export API client instance
export const apiClient = new ApiClient(API_BASE_URL);

// Helper function to handle API errors
export function handleApiError(error: any): string {
  if (error instanceof Error) {
    return error.message;
  }
  if (typeof error === 'string') {
    return error;
  }
  return 'An unexpected error occurred';
}
