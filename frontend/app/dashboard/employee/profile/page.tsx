"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { Separator } from "@/components/ui/separator"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  User,
  Mail,
  Phone,
  MapPin,
  Calendar,
  Building,
  Briefcase,
  Clock,
  Edit,
  Save,
  X,
  Camera,
  Shield,
  Bell,
  Globe,
  Linkedin,
  Twitter,
  Github,
  Award,
  Target,
  TrendingUp,
  FileText,
  Download,
} from "lucide-react"
import { useUser } from "@/lib/stores/auth-store"
import { toast } from "sonner"
import { apiClient } from "@/lib/api"

interface ProfileData {
  id: string
  firstName: string
  lastName: string
  email: string
  phone?: string
  address?: string
  dateOfBirth?: string
  department: string
  position: string
  employeeId: string
  hireDate: string
  avatar?: string
  bio?: string
  skills: string[]
  emergencyContact?: {
    name: string
    relationship: string
    phone: string
  }
  socialLinks?: {
    linkedin?: string
    twitter?: string
    github?: string
    website?: string
  }
  preferences: {
    notifications: boolean
    emailUpdates: boolean
    smsUpdates: boolean
  }
}

interface PerformanceData {
  overallRating: number
  goalsCompleted: number
  totalGoals: number
  projectsCompleted: number
  attendanceRate: number
  lastReviewDate: string
  nextReviewDate: string
}

export default function EmployeeProfilePage() {
  const user = useUser()
  const [profileData, setProfileData] = useState<ProfileData | null>(null)
  const [performanceData, setPerformanceData] = useState<PerformanceData | null>(null)
  const [isEditing, setIsEditing] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [editForm, setEditForm] = useState<Partial<ProfileData>>({})

  // Mock data - in real app, this would come from API calls
  useEffect(() => {
    loadProfileData()
  }, [])

  const loadProfileData = async () => {
    setLoading(true)
    try {
      // Mock data for demonstration
      const mockProfile: ProfileData = {
        id: user?.id || "1",
        firstName: user?.firstName || "John",
        lastName: user?.lastName || "Doe",
        email: user?.email || "john.doe@worksyncpro.com",
        phone: "+1 (555) 123-4567",
        address: "123 Main Street, New York, NY 10001",
        dateOfBirth: "1990-05-15",
        department: "Engineering",
        position: "Senior Software Developer",
        employeeId: "EMP-001",
        hireDate: "2022-01-15",
        avatar: user?.avatar || "/placeholder-user.jpg",
        bio: "Passionate software developer with 5+ years of experience in full-stack development. I love creating innovative solutions and working with modern technologies.",
        skills: ["React", "TypeScript", "Node.js", "Python", "AWS", "Docker"],
        emergencyContact: {
          name: "Jane Doe",
          relationship: "Spouse",
          phone: "+1 (555) 987-6543"
        },
        socialLinks: {
          linkedin: "https://linkedin.com/in/johndoe",
          github: "https://github.com/johndoe",
          website: "https://johndoe.dev"
        },
        preferences: {
          notifications: true,
          emailUpdates: true,
          smsUpdates: false
        }
      }

      const mockPerformance: PerformanceData = {
        overallRating: 4.2,
        goalsCompleted: 8,
        totalGoals: 10,
        projectsCompleted: 12,
        attendanceRate: 95,
        lastReviewDate: "2024-01-15",
        nextReviewDate: "2024-07-15"
      }

      setProfileData(mockProfile)
      setPerformanceData(mockPerformance)
      setEditForm(mockProfile)
    } catch (error) {
      console.error('Error loading profile data:', error)
      toast.error('Failed to load profile data')
    } finally {
      setLoading(false)
    }
  }

  const handleEdit = () => {
    setIsEditing(true)
    setEditForm(profileData || {})
  }

  const handleCancel = () => {
    setIsEditing(false)
    setEditForm(profileData || {})
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      // Mock API call
      await new Promise(resolve => setTimeout(resolve, 1000))
      
      setProfileData(editForm as ProfileData)
      setIsEditing(false)
      toast.success('Profile updated successfully!')
    } catch (error) {
      console.error('Error saving profile:', error)
      toast.error('Failed to save profile')
    } finally {
      setSaving(false)
    }
  }

  const handleInputChange = (field: string, value: any) => {
    setEditForm(prev => ({
      ...prev,
      [field]: value
    }))
  }

  const handleSkillAdd = (skill: string) => {
    if (skill.trim() && !editForm.skills?.includes(skill.trim())) {
      setEditForm(prev => ({
        ...prev,
        skills: [...(prev.skills || []), skill.trim()]
      }))
    }
  }

  const handleSkillRemove = (skill: string) => {
    setEditForm(prev => ({
      ...prev,
      skills: prev.skills?.filter(s => s !== skill) || []
    }))
  }

  const formatDate = (date: string) => {
    return new Date(date).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    })
  }

  const getInitials = (firstName: string, lastName: string) => {
    return `${firstName[0]}${lastName[0]}`.toUpperCase()
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading profile...</p>
        </div>
      </div>
    )
  }

  if (!profileData) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <p className="text-muted-foreground">Profile not found</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col space-y-4 sm:flex-row sm:items-center sm:justify-between sm:space-y-0">
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">My Profile</h1>
          <p className="text-muted-foreground mt-1">
            Manage your personal information and preferences
          </p>
        </div>
        <div className="flex items-center space-x-2">
          <Button variant="outline" size="sm">
            <Download className="h-4 w-4 mr-2" />
            Export Profile
          </Button>
          {!isEditing ? (
            <Button onClick={handleEdit}>
              <Edit className="h-4 w-4 mr-2" />
              Edit Profile
            </Button>
          ) : (
            <div className="flex space-x-2">
              <Button variant="outline" onClick={handleCancel}>
                <X className="h-4 w-4 mr-2" />
                Cancel
              </Button>
              <Button onClick={handleSave} disabled={saving}>
                <Save className="h-4 w-4 mr-2" />
                {saving ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column - Profile Info */}
        <div className="lg:col-span-2 space-y-6">
          {/* Personal Information */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="h-5 w-5 text-primary" />
                Personal Information
              </CardTitle>
              <CardDescription>
                Your basic personal details and contact information
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Avatar and Basic Info */}
              <div className="flex flex-col sm:flex-row items-start sm:items-center space-y-4 sm:space-y-0 sm:space-x-6">
                <div className="relative">
                  <Avatar className="h-24 w-24">
                    <AvatarImage src={profileData.avatar} />
                    <AvatarFallback className="text-lg">
                      {getInitials(profileData.firstName, profileData.lastName)}
                    </AvatarFallback>
                  </Avatar>
                  {isEditing && (
                    <Button
                      size="icon"
                      className="absolute -bottom-2 -right-2 h-8 w-8 rounded-full"
                      variant="secondary"
                    >
                      <Camera className="h-4 w-4" />
                    </Button>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-xl font-semibold">
                    {profileData.firstName} {profileData.lastName}
                  </h3>
                  <p className="text-muted-foreground">{profileData.position}</p>
                  <p className="text-sm text-muted-foreground">{profileData.department}</p>
                  <div className="flex items-center gap-2 mt-2">
                    <Badge variant="outline">{profileData.employeeId}</Badge>
                    <Badge variant="secondary">Employee</Badge>
                  </div>
                </div>
              </div>

              <Separator />

              {/* Contact Information */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="email">Email Address</Label>
                  {isEditing ? (
                    <Input
                      id="email"
                      value={editForm.email || ''}
                      onChange={(e) => handleInputChange('email', e.target.value)}
                    />
                  ) : (
                    <div className="flex items-center space-x-2">
                      <Mail className="h-4 w-4 text-muted-foreground" />
                      <span>{profileData.email}</span>
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="phone">Phone Number</Label>
                  {isEditing ? (
                    <Input
                      id="phone"
                      value={editForm.phone || ''}
                      onChange={(e) => handleInputChange('phone', e.target.value)}
                    />
                  ) : (
                    <div className="flex items-center space-x-2">
                      <Phone className="h-4 w-4 text-muted-foreground" />
                      <span>{profileData.phone || 'Not provided'}</span>
                    </div>
                  )}
                </div>

                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="address">Address</Label>
                  {isEditing ? (
                    <Textarea
                      id="address"
                      value={editForm.address || ''}
                      onChange={(e) => handleInputChange('address', e.target.value)}
                      rows={2}
                    />
                  ) : (
                    <div className="flex items-start space-x-2">
                      <MapPin className="h-4 w-4 text-muted-foreground mt-0.5" />
                      <span>{profileData.address || 'Not provided'}</span>
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="dob">Date of Birth</Label>
                  {isEditing ? (
                    <Input
                      id="dob"
                      type="date"
                      value={editForm.dateOfBirth || ''}
                      onChange={(e) => handleInputChange('dateOfBirth', e.target.value)}
                    />
                  ) : (
                    <div className="flex items-center space-x-2">
                      <Calendar className="h-4 w-4 text-muted-foreground" />
                      <span>{profileData.dateOfBirth ? formatDate(profileData.dateOfBirth) : 'Not provided'}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Bio */}
              <div className="space-y-2">
                <Label htmlFor="bio">Bio</Label>
                {isEditing ? (
                  <Textarea
                    id="bio"
                    value={editForm.bio || ''}
                    onChange={(e) => handleInputChange('bio', e.target.value)}
                    rows={3}
                    placeholder="Tell us about yourself..."
                  />
                ) : (
                  <p className="text-sm text-muted-foreground">
                    {profileData.bio || 'No bio provided'}
                  </p>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Professional Information */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Briefcase className="h-5 w-5 text-primary" />
                Professional Information
              </CardTitle>
              <CardDescription>
                Your work-related details and employment information
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Department</Label>
                  <div className="flex items-center space-x-2">
                    <Building className="h-4 w-4 text-muted-foreground" />
                    <span>{profileData.department}</span>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Position</Label>
                  <div className="flex items-center space-x-2">
                    <Briefcase className="h-4 w-4 text-muted-foreground" />
                    <span>{profileData.position}</span>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Employee ID</Label>
                  <div className="flex items-center space-x-2">
                    <Shield className="h-4 w-4 text-muted-foreground" />
                    <span>{profileData.employeeId}</span>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Hire Date</Label>
                  <div className="flex items-center space-x-2">
                    <Calendar className="h-4 w-4 text-muted-foreground" />
                    <span>{formatDate(profileData.hireDate)}</span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Skills */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Award className="h-5 w-5 text-primary" />
                Skills & Expertise
              </CardTitle>
              <CardDescription>
                Your professional skills and areas of expertise
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isEditing ? (
                <div className="space-y-4">
                  <div className="flex flex-wrap gap-2">
                    {editForm.skills?.map((skill, index) => (
                      <Badge key={index} variant="secondary" className="flex items-center gap-1">
                        {skill}
                        <button
                          onClick={() => handleSkillRemove(skill)}
                          className="ml-1 hover:bg-destructive hover:text-destructive-foreground rounded-full p-0.5"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </Badge>
                    ))}
                  </div>
                  <div className="flex space-x-2">
                    <Input
                      placeholder="Add a skill..."
                      onKeyPress={(e) => {
                        if (e.key === 'Enter') {
                          handleSkillAdd(e.currentTarget.value)
                          e.currentTarget.value = ''
                        }
                      }}
                    />
                    <Button
                      onClick={(e) => {
                        const input = e.currentTarget.previousElementSibling as HTMLInputElement
                        handleSkillAdd(input.value)
                        input.value = ''
                      }}
                    >
                      Add
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {profileData.skills.map((skill, index) => (
                    <Badge key={index} variant="secondary">
                      {skill}
                    </Badge>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Social Links */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Globe className="h-5 w-5 text-primary" />
                Social Links
              </CardTitle>
              <CardDescription>
                Your professional social media profiles
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="linkedin">LinkedIn</Label>
                  {isEditing ? (
                    <Input
                      id="linkedin"
                      value={editForm.socialLinks?.linkedin || ''}
                      onChange={(e) => handleInputChange('socialLinks', {
                        ...editForm.socialLinks,
                        linkedin: e.target.value
                      })}
                      placeholder="https://linkedin.com/in/username"
                    />
                  ) : (
                    <div className="flex items-center space-x-2">
                      <Linkedin className="h-4 w-4 text-muted-foreground" />
                      <a
                        href={profileData.socialLinks?.linkedin}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary hover:underline"
                      >
                        {profileData.socialLinks?.linkedin || 'Not provided'}
                      </a>
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="github">GitHub</Label>
                  {isEditing ? (
                    <Input
                      id="github"
                      value={editForm.socialLinks?.github || ''}
                      onChange={(e) => handleInputChange('socialLinks', {
                        ...editForm.socialLinks,
                        github: e.target.value
                      })}
                      placeholder="https://github.com/username"
                    />
                  ) : (
                    <div className="flex items-center space-x-2">
                      <Github className="h-4 w-4 text-muted-foreground" />
                      <a
                        href={profileData.socialLinks?.github}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary hover:underline"
                      >
                        {profileData.socialLinks?.github || 'Not provided'}
                      </a>
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Column - Performance & Preferences */}
        <div className="space-y-6">
          {/* Performance Overview */}
          {performanceData && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="h-5 w-5 text-primary" />
                  Performance Overview
                </CardTitle>
                <CardDescription>
                  Your recent performance metrics
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-medium">Overall Rating</span>
                    <Badge variant="default">{performanceData.overallRating}/5.0</Badge>
                  </div>
                  
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span>Goals Completed</span>
                      <span>{performanceData.goalsCompleted}/{performanceData.totalGoals}</span>
                    </div>
                    <div className="w-full bg-muted rounded-full h-2">
                      <div
                        className="bg-primary h-2 rounded-full"
                        style={{ width: `${(performanceData.goalsCompleted / performanceData.totalGoals) * 100}%` }}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span>Attendance Rate</span>
                      <span>{performanceData.attendanceRate}%</span>
                    </div>
                    <div className="w-full bg-muted rounded-full h-2">
                      <div
                        className="bg-green-500 h-2 rounded-full"
                        style={{ width: `${performanceData.attendanceRate}%` }}
                      />
                    </div>
                  </div>

                  <div className="text-sm text-muted-foreground">
                    <p>Projects Completed: {performanceData.projectsCompleted}</p>
                    <p>Last Review: {formatDate(performanceData.lastReviewDate)}</p>
                    <p>Next Review: {formatDate(performanceData.nextReviewDate)}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Emergency Contact */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Phone className="h-5 w-5 text-primary" />
                Emergency Contact
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {profileData.emergencyContact ? (
                <>
                  <div>
                    <p className="font-medium">{profileData.emergencyContact.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {profileData.emergencyContact.relationship}
                    </p>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Phone className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm">{profileData.emergencyContact.phone}</span>
                  </div>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">No emergency contact provided</p>
              )}
            </CardContent>
          </Card>

          {/* Preferences */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Bell className="h-5 w-5 text-primary" />
                Preferences
              </CardTitle>
              <CardDescription>
                Your notification and privacy preferences
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Push Notifications</Label>
                  <p className="text-sm text-muted-foreground">
                    Receive notifications in the app
                  </p>
                </div>
                <Switch
                  checked={isEditing ? editForm.preferences?.notifications : profileData.preferences.notifications}
                  onCheckedChange={(checked) => handleInputChange('preferences', {
                    ...editForm.preferences,
                    notifications: checked
                  })}
                  disabled={!isEditing}
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Email Updates</Label>
                  <p className="text-sm text-muted-foreground">
                    Receive updates via email
                  </p>
                </div>
                <Switch
                  checked={isEditing ? editForm.preferences?.emailUpdates : profileData.preferences.emailUpdates}
                  onCheckedChange={(checked) => handleInputChange('preferences', {
                    ...editForm.preferences,
                    emailUpdates: checked
                  })}
                  disabled={!isEditing}
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>SMS Updates</Label>
                  <p className="text-sm text-muted-foreground">
                    Receive updates via SMS
                  </p>
                </div>
                <Switch
                  checked={isEditing ? editForm.preferences?.smsUpdates : profileData.preferences.smsUpdates}
                  onCheckedChange={(checked) => handleInputChange('preferences', {
                    ...editForm.preferences,
                    smsUpdates: checked
                  })}
                  disabled={!isEditing}
                />
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
