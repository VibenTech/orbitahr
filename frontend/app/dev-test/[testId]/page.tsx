"use client"

import { useState, useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { 
  ArrowLeft, 
  Edit, 
  Users, 
  Clock, 
  CheckCircle, 
  AlertCircle,
  Plus,
  Mail,
  Eye,
  Trash2
} from 'lucide-react'
import Link from 'next/link'

interface Test {
  id: string
  title: string
  description?: string
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED'
  totalTime?: number
  perQuestionTime?: number
  passingScore?: number
  instructions?: string
  createdAt: string
  questions: Array<{
    id: string
    question: string
    type: 'MULTIPLE_CHOICE' | 'TRUE_FALSE' | 'QUESTION_ANSWER' | 'CODE_EDITOR'
    points: number
    order: number
  }>
  _count: {
    attempts: number
    invitations: number
  }
}

interface TestAttempt {
  id: string
  status: 'COMPLETED' | 'IN_PROGRESS' | 'TIMED_OUT'
  score?: number
  startedAt: string
  completedAt?: string
  user: {
    id: string
    firstName: string
    lastName: string
    email: string
  }
}

interface TestInvitation {
  id: string
  status: 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'EXPIRED'
  invitedAt: string
  expiresAt?: string
  user: {
    id: string
    firstName: string
    lastName: string
    email: string
  }
}

export default function TestDetailsPage() {
  const params = useParams()
  const router = useRouter()
  const testId = params.testId as string
  
  const [test, setTest] = useState<Test | null>(null)
  const [attempts, setAttempts] = useState<TestAttempt[]>([])
  const [invitations, setInvitations] = useState<TestInvitation[]>([])
  const [loading, setLoading] = useState(true)
  const [inviteLoading, setInviteLoading] = useState(false)
  const [inviteForm, setInviteForm] = useState({
    email: '',
    message: '',
    expiresAt: ''
  })

  useEffect(() => {
    if (testId) {
      fetchTestDetails()
    }
  }, [testId])

  const fetchTestDetails = async () => {
    try {
      setLoading(true)
      
      const response = await fetch(`/api/tests/${testId}`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      })

      if (!response.ok) {
        throw new Error('Failed to fetch test details')
      }

      const data = await response.json()
      setTest(data.data)
      
      // Fetch attempts and invitations if admin
      const user = JSON.parse(localStorage.getItem('user') || '{}')
      if (user.role === 'ADMIN') {
        // You would need to implement these endpoints
        // fetchAttempts()
        // fetchInvitations()
      }
    } catch (error) {
      console.error('Error fetching test details:', error)
      alert('Failed to load test details. Please try again.')
      router.push('/dev-test')
    } finally {
      setLoading(false)
    }
  }

  const handleInviteUser = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!inviteForm.email.trim()) return

    try {
      setInviteLoading(true)
      
      // First, find user by email (you might need to implement this endpoint)
      const userResponse = await fetch(`/api/employees?email=${inviteForm.email}`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      })

      if (!userResponse.ok) {
        throw new Error('User not found')
      }

      const usersData = await userResponse.json()
      const user = usersData.data.users[0]

      if (!user) {
        alert('User not found with that email address')
        return
      }

      // Send invitation
      const inviteResponse = await fetch(`/api/tests/${testId}/invite`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({
          userId: user.id,
          message: inviteForm.message || undefined,
          expiresAt: inviteForm.expiresAt || undefined
        })
      })

      if (!inviteResponse.ok) {
        throw new Error('Failed to send invitation')
      }

      alert('Invitation sent successfully!')
      setInviteForm({ email: '', message: '', expiresAt: '' })
      fetchTestDetails() // Refresh data
    } catch (error) {
      console.error('Error sending invitation:', error)
      alert('Failed to send invitation. Please try again.')
    } finally {
      setInviteLoading(false)
    }
  }

  const formatTime = (minutes?: number) => {
    if (!minutes) return 'No limit'
    if (minutes < 60) return `${minutes}m`
    const hours = Math.floor(minutes / 60)
    const remainingMinutes = minutes % 60
    return remainingMinutes > 0 ? `${hours}h ${remainingMinutes}m` : `${hours}h`
  }

  const getStatusBadge = (status: string) => {
    const variants = {
      DRAFT: 'secondary',
      PUBLISHED: 'default',
      ARCHIVED: 'destructive',
      PENDING: 'secondary',
      ACCEPTED: 'default',
      DECLINED: 'destructive',
      EXPIRED: 'outline',
      COMPLETED: 'default',
      IN_PROGRESS: 'default',
      TIMED_OUT: 'destructive'
    } as const

    return (
      <Badge variant={variants[status as keyof typeof variants] || 'secondary'}>
        {status.replace('_', ' ')}
      </Badge>
    )
  }

  if (loading) {
    return (
      <div className="container mx-auto p-6">
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
            <p className="text-muted-foreground">Loading test details...</p>
          </div>
        </div>
      </div>
    )
  }

  if (!test) {
    return (
      <div className="container mx-auto p-6">
        <Card>
          <CardContent className="p-6">
            <div className="text-center">
              <AlertCircle className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
              <h2 className="text-xl font-semibold mb-2">Test Not Found</h2>
              <p className="text-muted-foreground mb-4">
                The test you're looking for could not be found.
              </p>
              <Button asChild>
                <Link href="/dev-test">
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Back to Tests
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  const user = JSON.parse(localStorage.getItem('user') || '{}')
  const isAdmin = user.role === 'ADMIN'

  return (
    <div className="container mx-auto p-6">
      {/* Header */}
      <div className="flex items-center gap-4 mb-6">
        <Button variant="outline" size="sm" asChild>
          <Link href="/dev-test">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Tests
          </Link>
        </Button>
        <div className="flex-1">
          <div className="flex items-center gap-3 mb-2">
            <h1 className="text-3xl font-bold">{test.title}</h1>
            {getStatusBadge(test.status)}
          </div>
          {test.description && (
            <p className="text-muted-foreground">{test.description}</p>
          )}
        </div>
        {isAdmin && (
          <div className="flex items-center gap-2">
            <Button variant="outline" asChild>
              <Link href={`/dev-test/${testId}/edit`}>
                <Edit className="h-4 w-4 mr-2" />
                Edit
              </Link>
            </Button>
            {test.status === 'PUBLISHED' && (
              <Button asChild>
                <Link href={`/dev-test/take/${testId}`}>
                  <Eye className="h-4 w-4 mr-2" />
                  Take Test
                </Link>
              </Button>
            )}
          </div>
        )}
      </div>

      <Tabs defaultValue="overview" className="space-y-6">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="questions">Questions</TabsTrigger>
          {isAdmin && (
            <>
              <TabsTrigger value="invite">Invite Users</TabsTrigger>
              <TabsTrigger value="results">Results</TabsTrigger>
            </>
          )}
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          {/* Test Information */}
          <Card>
            <CardHeader>
              <CardTitle>Test Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div>
                  <h3 className="font-semibold mb-2">Timing</h3>
                  <div className="space-y-2 text-sm">
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4" />
                      <span>Total Time: {formatTime(test.totalTime)}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4" />
                      <span>Per Question: {formatTime(test.perQuestionTime)}</span>
                    </div>
                  </div>
                </div>

                <div>
                  <h3 className="font-semibold mb-2">Scoring</h3>
                  <div className="space-y-2 text-sm">
                    <div className="flex items-center gap-2">
                      <CheckCircle className="h-4 w-4" />
                      <span>Questions: {test.questions.length}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle className="h-4 w-4" />
                      <span>Total Points: {test.questions.reduce((sum, q) => sum + q.points, 0)}</span>
                    </div>
                    {test.passingScore && (
                      <div className="flex items-center gap-2">
                        <CheckCircle className="h-4 w-4" />
                        <span>Passing Score: {test.passingScore}%</span>
                      </div>
                    )}
                  </div>
                </div>

                <div>
                  <h3 className="font-semibold mb-2">Statistics</h3>
                  <div className="space-y-2 text-sm">
                    <div className="flex items-center gap-2">
                      <Users className="h-4 w-4" />
                      <span>Invitations: {test._count.invitations}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Users className="h-4 w-4" />
                      <span>Attempts: {test._count.attempts}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4" />
                      <span>Created: {new Date(test.createdAt).toLocaleDateString()}</span>
                    </div>
                  </div>
                </div>
              </div>

              {test.instructions && (
                <div>
                  <h3 className="font-semibold mb-2">Instructions</h3>
                  <div className="p-4 bg-gray-50 rounded-lg">
                    <p className="text-sm whitespace-pre-wrap">{test.instructions}</p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Take Test Button for Non-Admin Users */}
          {!isAdmin && test.status === 'PUBLISHED' && (
            <Card>
              <CardContent className="p-6">
                <div className="text-center">
                  <h3 className="text-lg font-semibold mb-2">Ready to Take the Test?</h3>
                  <p className="text-muted-foreground mb-4">
                    This test has {test.questions.length} questions and will take approximately {formatTime(test.totalTime)}.
                  </p>
                  <Button size="lg" asChild>
                    <Link href={`/dev-test/take/${testId}`}>
                      <Eye className="h-5 w-5 mr-2" />
                      Start Test
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="questions" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Questions ({test.questions.length})</CardTitle>
              <CardDescription>
                All questions in this test
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {test.questions.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <p>No questions added to this test yet.</p>
                </div>
              ) : (
                test.questions.map((question, index) => (
                  <div key={question.id} className="border rounded-lg p-4">
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex-1">
                        <h3 className="font-semibold mb-2">
                          Question {question.order}: {question.question}
                        </h3>
                        <div className="flex items-center gap-4 text-sm text-muted-foreground">
                          <Badge variant="outline">
                            {question.type.replace('_', ' ')}
                          </Badge>
                          <span>{question.points} point{question.points !== 1 ? 's' : ''}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {isAdmin && (
          <>
            <TabsContent value="invite" className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Invite Users</CardTitle>
                  <CardDescription>
                    Send invitations to users to take this test
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleInviteUser} className="space-y-4">
                    <div>
                      <Label htmlFor="email">User Email *</Label>
                      <Input
                        id="email"
                        type="email"
                        value={inviteForm.email}
                        onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })}
                        placeholder="user@example.com"
                        required
                      />
                    </div>

                    <div>
                      <Label htmlFor="message">Message (Optional)</Label>
                      <Textarea
                        id="message"
                        value={inviteForm.message}
                        onChange={(e) => setInviteForm({ ...inviteForm, message: e.target.value })}
                        placeholder="Add a personal message to the invitation"
                        rows={3}
                      />
                    </div>

                    <div>
                      <Label htmlFor="expiresAt">Expiration Date (Optional)</Label>
                      <Input
                        id="expiresAt"
                        type="datetime-local"
                        value={inviteForm.expiresAt}
                        onChange={(e) => setInviteForm({ ...inviteForm, expiresAt: e.target.value })}
                      />
                    </div>

                    <Button type="submit" disabled={inviteLoading}>
                      <Mail className="h-4 w-4 mr-2" />
                      {inviteLoading ? 'Sending...' : 'Send Invitation'}
                    </Button>
                  </form>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="results" className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Test Results</CardTitle>
                  <CardDescription>
                    View all attempts and results for this test
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="text-center py-8 text-muted-foreground">
                    <Users className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>Test results will appear here once users start taking the test.</p>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </>
        )}
      </Tabs>
    </div>
  )
}

