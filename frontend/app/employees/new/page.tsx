"use client"

import type React from "react"
import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ArrowLeft, Save, User, Building, MapPin, Users, ChevronRight, ChevronLeft, DollarSign, Clock } from "lucide-react"
import Link from "next/link"
import { apiClient } from "@/lib/api"
import { useUser } from "@/lib/stores/auth-store"
import { toast } from "sonner"

interface FormData {
  // Basic Info
  firstName: string
  lastName: string
  email: string
  phone: string
  dateOfBirth: string
  
  // Employment
  role: string
  departmentId: string
  position: string
  managerId: string
  hireDate: string
  jobType: string
  workingHours: number
  
  // Address
  address: string
  city: string
  country: string
  
  // Salary
  basicSalary: number
  salary: number
  allowances: Array<{
    name: string
    amount: number
  }>
  
  // Additional
  password: string
  confirmPassword: string
}

interface Department {
  id: string
  name: string
  description?: string
}

interface Manager {
  id: string
  firstName: string
  lastName: string
  email: string
  role: string
  department?: {
    id: string
    name: string
  }
}

const tabs = [
  { id: 'basic', label: 'Basic Info', icon: User },
  { id: 'employment', label: 'Employment', icon: Building },
  { id: 'address', label: 'Address', icon: MapPin },
  { id: 'salary', label: 'Salary', icon: DollarSign },
  { id: 'review', label: 'Review', icon: Users }
]

export default function NewEmployeePage() {
  const router = useRouter()
  const user = useUser()
  const [activeTab, setActiveTab] = useState('basic')
  const [isLoading, setIsLoading] = useState(false)
  const [departments, setDepartments] = useState<Department[]>([])
  const [managers, setManagers] = useState<Manager[]>([])
  const [errors, setErrors] = useState<Record<string, string>>({})
  
  const [formData, setFormData] = useState<FormData>({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    dateOfBirth: "",
    role: "EMPLOYEE",
    departmentId: "",
    position: "",
    managerId: "",
    hireDate: "",
    jobType: "ONSITE",
    workingHours: 40,
    address: "",
    city: "",
    country: "",
    basicSalary: 0,
    salary: 0,
    allowances: [],
    password: "",
    confirmPassword: ""
  })

  // Load departments and managers on component mount
  useEffect(() => {
    const loadData = async () => {
      try {
        const [departmentsRes, managersRes] = await Promise.all([
          apiClient.getDepartments(),
          apiClient.getManagers()
        ])
        
        if (departmentsRes.success) {
          setDepartments(departmentsRes.data || [])
        }
        
        if (managersRes.success) {
          setManagers(managersRes.data || [])
        }
      } catch (error) {
        console.error('Error loading data:', error)
        toast.error('Failed to load form data')
      }
    }
    
    loadData()
  }, [])

  // Auto-calculate total salary when basic salary or allowances change
  useEffect(() => {
    const totalAllowances = formData.allowances.reduce((sum, allowance) => sum + (allowance.amount || 0), 0)
    const calculatedTotal = (formData.basicSalary || 0) + totalAllowances
    
    // Only auto-update if the calculated total is different from current salary
    // This allows manual editing while still providing auto-calculation
    if (calculatedTotal !== formData.salary) {
      setFormData(prev => ({ ...prev, salary: calculatedTotal }))
    }
  }, [formData.basicSalary, formData.allowances])

  const handleInputChange = (field: keyof FormData, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
    // Clear error when user starts typing
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: '' }))
    }
  }

  // Helper function to format number input (remove leading zeros)
  const handleNumberInput = (value: string, field: keyof FormData) => {
    // Remove leading zeros and convert to number
    const numericValue = value.replace(/^0+/, '') || '0'
    const parsedValue = parseFloat(numericValue) || 0
    setFormData(prev => ({ ...prev, [field]: parsedValue }))
    
    // Clear error when user starts typing
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: '' }))
    }
  }

  // Helper function to format allowance amount input
  const handleAllowanceAmountChange = (index: number, value: string) => {
    const numericValue = value.replace(/^0+/, '') || '0'
    const parsedValue = parseFloat(numericValue) || 0
    
    const newAllowances = [...formData.allowances]
    newAllowances[index].amount = parsedValue
    setFormData(prev => ({ ...prev, allowances: newAllowances }))
  }

  const validateTab = (tabId: string): boolean => {
    const newErrors: Record<string, string> = {}
    
    switch (tabId) {
      case 'basic':
        if (!formData.firstName.trim()) newErrors.firstName = 'First name is required'
        if (!formData.lastName.trim()) newErrors.lastName = 'Last name is required'
        if (!formData.email.trim()) newErrors.email = 'Email is required'
        else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) newErrors.email = 'Invalid email format'
        if (!formData.phone.trim()) newErrors.phone = 'Phone number is required'
        if (!formData.dateOfBirth) newErrors.dateOfBirth = 'Date of birth is required'
        break
        
      case 'employment':
        if (!formData.role) newErrors.role = 'Role is required'
        if (!formData.departmentId) newErrors.departmentId = 'Department is required'
        if (!formData.position.trim()) newErrors.position = 'Position is required'
        if (!formData.hireDate) newErrors.hireDate = 'Hire date is required'
        break
        
      case 'address':
        if (!formData.address.trim()) newErrors.address = 'Address is required'
        break
        
      case 'review':
        if (!formData.password) newErrors.password = 'Password is required'
        else if (formData.password.length < 6) newErrors.password = 'Password must be at least 6 characters'
        if (!formData.confirmPassword) newErrors.confirmPassword = 'Please confirm password'
        else if (formData.password !== formData.confirmPassword) newErrors.confirmPassword = 'Passwords do not match'
        break
    }
    
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleNext = () => {
    if (validateTab(activeTab)) {
      const currentIndex = tabs.findIndex(tab => tab.id === activeTab)
      if (currentIndex < tabs.length - 1) {
        setActiveTab(tabs[currentIndex + 1].id)
      }
    }
  }

  const handlePrevious = () => {
    const currentIndex = tabs.findIndex(tab => tab.id === activeTab)
    if (currentIndex > 0) {
      setActiveTab(tabs[currentIndex - 1].id)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!validateTab('review')) {
      setActiveTab('review')
      return
    }
    
    setIsLoading(true)
    
    try {
      const employeeData = {
        email: formData.email,
        password: formData.password,
        firstName: formData.firstName,
        lastName: formData.lastName,
        role: formData.role as 'ADMIN' | 'MANAGER' | 'HR' | 'EMPLOYEE',
        departmentId: formData.departmentId,
        position: formData.position,
        phone: formData.phone,
        address: formData.address,
        city: formData.city,
        country: formData.country,
        dateOfBirth: formData.dateOfBirth,
        hireDate: formData.hireDate,
        managerId: formData.managerId || undefined,
        jobType: formData.jobType as 'ONSITE' | 'REMOTE' | 'HYBRID',
        workingHours: formData.workingHours,
        basicSalary: formData.basicSalary,
        salary: formData.salary,
        allowances: formData.allowances.filter(allowance => allowance.name.trim() && allowance.amount > 0)
      }
      
      const response = await apiClient.createEmployee(employeeData)
      
      if (response.success) {
        toast.success('Employee created successfully!')
        router.push('/employees')
      } else {
        toast.error(response.message || 'Failed to create employee')
      }
    } catch (error) {
      console.error('Error creating employee:', error)
      toast.error('Failed to create employee')
    } finally {
      setIsLoading(false)
    }
  }

  const isTabValid = (tabId: string): boolean => {
    switch (tabId) {
      case 'basic':
        return !!(formData.firstName && formData.lastName && formData.email && formData.phone && formData.dateOfBirth)
      case 'employment':
        return !!(formData.role && formData.departmentId && formData.position && formData.hireDate && formData.jobType && formData.workingHours > 0)
      case 'address':
        return !!(formData.address && formData.city && formData.country)
      case 'salary':
        return !!(formData.basicSalary > 0 && formData.salary > 0)
      case 'review':
        return !!(formData.password && formData.confirmPassword && formData.password === formData.confirmPassword)
      default:
        return false
    }
  }

  const canProceed = isTabValid(activeTab)
  const isLastTab = activeTab === 'review'

  return (
    <div className="space-y-6 min-h-screen">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex-1 min-w-0">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight break-words">Add New Employee</h1>
          <p className="text-muted-foreground text-sm sm:text-base break-words">Create a new employee record</p>
        </div>
        <div className="flex-shrink-0">
          <Button variant="outline" size="sm" asChild>
            <Link href="/employees">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back
            </Link>
          </Button>
        </div>
      </div>

      <form onSubmit={handleSubmit}>
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <div className="overflow-x-auto">
            <TabsList className="grid w-full grid-cols-5 min-w-[600px]">
              {tabs.map((tab) => {
                const Icon = tab.icon
                const isValid = isTabValid(tab.id)
                return (
                  <TabsTrigger 
                    key={tab.id} 
                    value={tab.id}
                    className={`flex items-center gap-1 sm:gap-2 text-xs sm:text-sm ${isValid ? 'text-green-600' : ''}`}
                  >
                    <Icon className="h-3 w-3 sm:h-4 sm:w-4 flex-shrink-0" />
                    <span className="hidden sm:inline">{tab.label}</span>
                    <span className="sm:hidden">{tab.label.split(' ')[0]}</span>
                    {isValid && <span className="text-green-600 text-xs">✓</span>}
                  </TabsTrigger>
                )
              })}
            </TabsList>
          </div>

          <TabsContent value="basic" className="space-y-6">
            <Card className="bg-white shadow-sm border border-gray-200">
              <CardHeader className="pb-4">
                <CardTitle className="flex items-center gap-2 text-lg">
                  <User className="h-5 w-5 text-primary" />
                  Personal Information
                </CardTitle>
                <CardDescription>Basic personal details of the employee</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <Label htmlFor="firstName" className="text-sm font-medium text-gray-700">First Name *</Label>
                    <Input
                      id="firstName"
                      value={formData.firstName}
                      onChange={(e) => handleInputChange("firstName", e.target.value)}
                      className={`w-full ${errors.firstName ? 'border-red-500 focus:border-red-500' : 'border-gray-300 focus:border-primary'}`}
                      placeholder="Enter first name"
                    />
                    {errors.firstName && <p className="text-sm text-red-500">{errors.firstName}</p>}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="lastName" className="text-sm font-medium text-gray-700">Last Name *</Label>
                    <Input
                      id="lastName"
                      value={formData.lastName}
                      onChange={(e) => handleInputChange("lastName", e.target.value)}
                      className={`w-full ${errors.lastName ? 'border-red-500 focus:border-red-500' : 'border-gray-300 focus:border-primary'}`}
                      placeholder="Enter last name"
                    />
                    {errors.lastName && <p className="text-sm text-red-500">{errors.lastName}</p>}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <Label htmlFor="email" className="text-sm font-medium text-gray-700">Email Address *</Label>
                    <Input
                      id="email"
                      type="email"
                      value={formData.email}
                      onChange={(e) => handleInputChange("email", e.target.value)}
                      className={`w-full ${errors.email ? 'border-red-500 focus:border-red-500' : 'border-gray-300 focus:border-primary'}`}
                      placeholder="Enter email address"
                    />
                    {errors.email && <p className="text-sm text-red-500">{errors.email}</p>}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="phone" className="text-sm font-medium text-gray-700">Phone Number *</Label>
                    <Input
                      id="phone"
                      value={formData.phone}
                      onChange={(e) => handleInputChange("phone", e.target.value)}
                      className={`w-full ${errors.phone ? 'border-red-500 focus:border-red-500' : 'border-gray-300 focus:border-primary'}`}
                      placeholder="Enter phone number"
                    />
                    {errors.phone && <p className="text-sm text-red-500">{errors.phone}</p>}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="dateOfBirth" className="text-sm font-medium text-gray-700">Date of Birth *</Label>
                  <Input
                    id="dateOfBirth"
                    type="date"
                    value={formData.dateOfBirth}
                    onChange={(e) => handleInputChange("dateOfBirth", e.target.value)}
                    className={`w-full max-w-xs ${errors.dateOfBirth ? 'border-red-500 focus:border-red-500' : 'border-gray-300 focus:border-primary'}`}
                  />
                  {errors.dateOfBirth && <p className="text-sm text-red-500">{errors.dateOfBirth}</p>}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="employment" className="space-y-6">
            <Card className="bg-white shadow-sm border border-gray-200">
              <CardHeader className="pb-4">
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Building className="h-5 w-5 text-primary" />
                  Employment Details
                </CardTitle>
                <CardDescription>Job position and organizational information</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <Label htmlFor="role" className="text-sm font-medium text-gray-700">Role *</Label>
                    <Select value={formData.role} onValueChange={(value) => handleInputChange("role", value)}>
                      <SelectTrigger className={`w-full ${errors.role ? 'border-red-500 focus:border-red-500' : 'border-gray-300 focus:border-primary'}`}>
                        <SelectValue placeholder="Select role" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="EMPLOYEE">Employee</SelectItem>
                        <SelectItem value="MANAGER">Manager</SelectItem>
                        <SelectItem value="HR">HR</SelectItem>
                        <SelectItem value="ADMIN">Admin</SelectItem>
                      </SelectContent>
                    </Select>
                    {errors.role && <p className="text-sm text-red-500">{errors.role}</p>}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="departmentId" className="text-sm font-medium text-gray-700">Department *</Label>
                    <Select value={formData.departmentId} onValueChange={(value) => handleInputChange("departmentId", value)}>
                      <SelectTrigger className={`w-full ${errors.departmentId ? 'border-red-500 focus:border-red-500' : 'border-gray-300 focus:border-primary'}`}>
                        <SelectValue placeholder="Select department" />
                      </SelectTrigger>
                      <SelectContent>
                        {departments.map((dept) => (
                          <SelectItem key={dept.id} value={dept.id}>
                            {dept.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {errors.departmentId && <p className="text-sm text-red-500">{errors.departmentId}</p>}
                  </div>
                </div>

                <div className="grid md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="position">Position *</Label>
                    <Input
                      id="position"
                      value={formData.position}
                      onChange={(e) => handleInputChange("position", e.target.value)}
                      className={`bg-white border-gray-300 text-gray-900 placeholder-gray-500 ${errors.position ? 'border-red-500' : ''}`}
                      placeholder="Enter job position"
                    />
                    {errors.position && <p className="text-sm text-red-500">{errors.position}</p>}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="managerId">Manager</Label>
                    <Select value={formData.managerId} onValueChange={(value) => handleInputChange("managerId", value)}>
                      <SelectTrigger className="bg-white border-gray-300 text-gray-900">
                        <SelectValue placeholder="Select manager (optional)" />
                      </SelectTrigger>
                      <SelectContent>
                        {managers.map((manager) => (
                          <SelectItem key={manager.id} value={manager.id}>
                            {manager.firstName} {manager.lastName} ({manager.role})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="hireDate">Hire Date *</Label>
                    <Input
                      id="hireDate"
                      type="date"
                      value={formData.hireDate}
                      onChange={(e) => handleInputChange("hireDate", e.target.value)}
                      className={`bg-white border-gray-300 text-gray-900 placeholder-gray-500 ${errors.hireDate ? 'border-red-500' : ''}`}
                    />
                    {errors.hireDate && <p className="text-sm text-red-500">{errors.hireDate}</p>}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="jobType">Job Type *</Label>
                    <Select value={formData.jobType} onValueChange={(value) => handleInputChange("jobType", value)}>
                      <SelectTrigger className={`bg-white border-gray-300 text-gray-900 ${errors.jobType ? 'border-red-500' : ''}`}>
                        <SelectValue placeholder="Select job type" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ONSITE">On-site</SelectItem>
                        <SelectItem value="REMOTE">Remote</SelectItem>
                        <SelectItem value="HYBRID">Hybrid</SelectItem>
                      </SelectContent>
                    </Select>
                    {errors.jobType && <p className="text-sm text-red-500">{errors.jobType}</p>}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="workingHours">Working Hours per Week *</Label>
                  <Input
                    id="workingHours"
                    type="number"
                    min="1"
                    max="80"
                    value={formData.workingHours || ''}
                    onChange={(e) => {
                      const numericValue = e.target.value.replace(/^0+/, '') || '0'
                      const parsedValue = parseInt(numericValue) || 0
                      setFormData(prev => ({ ...prev, workingHours: parsedValue }))
                      if (errors.workingHours) {
                        setErrors((prev) => ({ ...prev, workingHours: '' }))
                      }
                    }}
                    className={`bg-white border-gray-300 text-gray-900 placeholder-gray-500 ${errors.workingHours ? 'border-red-500' : ''}`}
                    placeholder="40"
                  />
                  {errors.workingHours && <p className="text-sm text-red-500">{errors.workingHours}</p>}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="address" className="space-y-6">
            <Card className="bg-white shadow-lg border border-gray-200">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <MapPin className="h-5 w-5 text-primary" />
                  Address Information
                </CardTitle>
                <CardDescription>Employee's address details</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="address">Street Address *</Label>
                  <Textarea
                    id="address"
                    value={formData.address}
                    onChange={(e) => handleInputChange("address", e.target.value)}
                    placeholder="Enter street address"
                    className={`bg-white border-gray-300 text-gray-900 placeholder-gray-500 ${errors.address ? 'border-red-500' : ''}`}
                  />
                  {errors.address && <p className="text-sm text-red-500">{errors.address}</p>}
                </div>
                
                <div className="grid md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="city">City *</Label>
                    <Input
                      id="city"
                      value={formData.city}
                      onChange={(e) => handleInputChange("city", e.target.value)}
                      placeholder="Enter city"
                      className={`bg-white border-gray-300 text-gray-900 placeholder-gray-500 ${errors.city ? 'border-red-500' : ''}`}
                    />
                    {errors.city && <p className="text-sm text-red-500">{errors.city}</p>}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="country">Country *</Label>
                    <Input
                      id="country"
                      value={formData.country}
                      onChange={(e) => handleInputChange("country", e.target.value)}
                      placeholder="Enter country"
                      className={`bg-white border-gray-300 text-gray-900 placeholder-gray-500 ${errors.country ? 'border-red-500' : ''}`}
                    />
                    {errors.country && <p className="text-sm text-red-500">{errors.country}</p>}
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="salary" className="space-y-6">
            <Card className="bg-white shadow-lg border border-gray-200">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <DollarSign className="h-5 w-5 text-primary" />
                  Salary Information
                </CardTitle>
                <CardDescription>Employee's salary and allowance details</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="basicSalary">Basic Salary *</Label>
                    <Input
                      id="basicSalary"
                      type="number"
                      min="0"
                      step="0.01"
                      value={formData.basicSalary || ''}
                      onChange={(e) => handleNumberInput(e.target.value, 'basicSalary')}
                      placeholder="0.00"
                      className={`bg-white border-gray-300 text-gray-900 placeholder-gray-500 ${errors.basicSalary ? 'border-red-500' : ''}`}
                    />
                    {errors.basicSalary && <p className="text-sm text-red-500">{errors.basicSalary}</p>}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="salary">Total Salary *</Label>
                    <Input
                      id="salary"
                      type="number"
                      min="0"
                      step="0.01"
                      value={formData.salary || ''}
                      onChange={(e) => handleNumberInput(e.target.value, 'salary')}
                      placeholder="0.00"
                      className={`bg-white border-gray-300 text-gray-900 placeholder-gray-500 ${errors.salary ? 'border-red-500' : ''}`}
                    />
                    <div className="text-xs text-muted-foreground">
                      Auto-calculated: ${(formData.basicSalary || 0).toFixed(2)} + ${formData.allowances.reduce((sum, allowance) => sum + (allowance.amount || 0), 0).toFixed(2)} = ${((formData.basicSalary || 0) + formData.allowances.reduce((sum, allowance) => sum + (allowance.amount || 0), 0)).toFixed(2)}
                    </div>
                    {errors.salary && <p className="text-sm text-red-500">{errors.salary}</p>}
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <Label>Allowances</Label>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setFormData(prev => ({
                          ...prev,
                          allowances: [...prev.allowances, { name: '', amount: 0 }]
                        }))
                      }}
                    >
                      Add Allowance
                    </Button>
                  </div>
                  
                  {formData.allowances.map((allowance, index) => (
                    <div key={index} className="grid md:grid-cols-3 gap-4 items-end">
                      <div className="space-y-2">
                        <Label htmlFor={`allowance-name-${index}`}>Allowance Name</Label>
                        <Input
                          id={`allowance-name-${index}`}
                          value={allowance.name}
                          onChange={(e) => {
                            const newAllowances = [...formData.allowances]
                            newAllowances[index].name = e.target.value
                            setFormData(prev => ({ ...prev, allowances: newAllowances }))
                          }}
                          placeholder="e.g., Transport, Medical"
                          className="bg-white border-gray-300 text-gray-900 placeholder-gray-500"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor={`allowance-amount-${index}`}>Amount</Label>
                        <Input
                          id={`allowance-amount-${index}`}
                          type="number"
                          min="0"
                          step="0.01"
                          value={allowance.amount || ''}
                          onChange={(e) => handleAllowanceAmountChange(index, e.target.value)}
                          placeholder="0.00"
                          className="bg-white border-gray-300 text-gray-900 placeholder-gray-500"
                        />
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setFormData(prev => ({
                            ...prev,
                            allowances: prev.allowances.filter((_, i) => i !== index)
                          }))
                        }}
                      >
                        Remove
                      </Button>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="review" className="space-y-6">
            <Card className="bg-white shadow-lg border border-gray-200">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Users className="h-5 w-5 text-primary" />
                  Review & Create Account
                </CardTitle>
                <CardDescription>Review information and set up login credentials</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Review Summary */}
                <div className="grid md:grid-cols-2 gap-6">
                  <div className="space-y-3">
                    <h4 className="font-medium">Personal Information</h4>
                    <div className="text-sm space-y-1">
                      <p><strong>Name:</strong> {formData.firstName} {formData.lastName}</p>
                      <p><strong>Email:</strong> {formData.email}</p>
                      <p><strong>Phone:</strong> {formData.phone}</p>
                      <p><strong>Date of Birth:</strong> {formData.dateOfBirth}</p>
                    </div>
                  </div>
                  <div className="space-y-3">
                    <h4 className="font-medium">Employment Details</h4>
                    <div className="text-sm space-y-1">
                      <p><strong>Role:</strong> {formData.role}</p>
                      <p><strong>Department:</strong> {departments.find(d => d.id === formData.departmentId)?.name}</p>
                      <p><strong>Position:</strong> {formData.position}</p>
                      <p><strong>Hire Date:</strong> {formData.hireDate}</p>
                      <p><strong>Job Type:</strong> {formData.jobType}</p>
                      <p><strong>Working Hours:</strong> {formData.workingHours} hours/week</p>
                      {formData.managerId && (
                        <p><strong>Manager:</strong> {managers.find(m => m.id === formData.managerId)?.firstName} {managers.find(m => m.id === formData.managerId)?.lastName}</p>
                      )}
                    </div>
                  </div>
                </div>

                <div className="grid md:grid-cols-2 gap-6">
                  <div className="space-y-3">
                    <h4 className="font-medium">Address</h4>
                    <div className="text-sm space-y-1">
                      <p><strong>Street:</strong> {formData.address}</p>
                      <p><strong>City:</strong> {formData.city}</p>
                      <p><strong>Country:</strong> {formData.country}</p>
                    </div>
                  </div>
                  <div className="space-y-3">
                    <h4 className="font-medium">Salary Information</h4>
                    <div className="text-sm space-y-1">
                      <p><strong>Basic Salary:</strong> ${formData.basicSalary.toFixed(2)}</p>
                      <p><strong>Total Salary:</strong> ${formData.salary.toFixed(2)}</p>
                      {formData.allowances.length > 0 && (
                        <div>
                          <p><strong>Allowances:</strong></p>
                          <ul className="ml-4 space-y-1">
                            {formData.allowances.map((allowance, index) => (
                              <li key={index}>• {allowance.name}: ${allowance.amount.toFixed(2)}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Password Fields */}
                <div className="grid md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="password">Password *</Label>
                    <Input
                      id="password"
                      type="password"
                      value={formData.password}
                      onChange={(e) => handleInputChange("password", e.target.value)}
                      className={`bg-white border-gray-300 text-gray-900 placeholder-gray-500 ${errors.password ? 'border-red-500' : ''}`}
                      placeholder="Enter password"
                    />
                    {errors.password && <p className="text-sm text-red-500">{errors.password}</p>}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="confirmPassword">Confirm Password *</Label>
                    <Input
                      id="confirmPassword"
                      type="password"
                      value={formData.confirmPassword}
                      onChange={(e) => handleInputChange("confirmPassword", e.target.value)}
                      className={`bg-white border-gray-300 text-gray-900 placeholder-gray-500 ${errors.confirmPassword ? 'border-red-500' : ''}`}
                      placeholder="Confirm password"
                    />
                    {errors.confirmPassword && <p className="text-sm text-red-500">{errors.confirmPassword}</p>}
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Navigation Buttons */}
          <div className="flex flex-col sm:flex-row justify-between gap-4 pt-6 border-t border-gray-200">
            <Button
              type="button"
              variant="outline"
              onClick={handlePrevious}
              disabled={activeTab === 'basic'}
              className="w-full sm:w-auto"
            >
              <ChevronLeft className="mr-2 h-4 w-4" />
              Previous
            </Button>
            
            <div className="flex gap-2">
              {!isLastTab ? (
                <Button
                  type="button"
                  onClick={handleNext}
                  disabled={!canProceed}
                  className="w-full sm:w-auto"
                >
                  Next
                  <ChevronRight className="ml-2 h-4 w-4" />
                </Button>
              ) : (
                <Button
                  type="submit"
                  disabled={!canProceed || isLoading}
                  className="min-w-[140px] w-full sm:w-auto"
                >
                  {isLoading ? (
                    <>
                      <div className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                      Creating...
                    </>
                  ) : (
                    <>
                      <Save className="mr-2 h-4 w-4" />
                      Create Employee
                    </>
                  )}
                </Button>
              )}
            </div>
          </div>
        </Tabs>
      </form>
    </div>
  )
}