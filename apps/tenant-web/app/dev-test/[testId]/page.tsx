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
import { DetailPageSkeleton } from '@/components/ui/skeletons'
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
import { toast } from 'sonner'
import { toastErrorWithCause } from '@/lib/toast-errors'
import { useUser } from '@/lib/stores/auth-store'
import { bffFetch } from '@/lib/bff-fetch'
import { useTranslation } from 'react-i18next'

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
  const { t } = useTranslation()
  const params = useParams()
  const router = useRouter()
  const sessionUser = useUser()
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
      
      const response = await bffFetch(`/api/tests/${testId}`)

      if (!response.ok) {
        throw new Error(t("devTest.details.load_failed"))
      }

      const data = await response.json()
      setTest(data.data)
      
      // Fetch attempts and invitations if admin
      if (sessionUser?.role === 'ADMIN' || sessionUser?.isSuperAdmin) {
        // You would need to implement these endpoints
        // fetchAttempts()
        // fetchInvitations()
      }
    } catch (error) {
      toastErrorWithCause(t("devTest.details.load_failed"), error)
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
      const userResponse = await bffFetch(`/api/employees?email=${encodeURIComponent(inviteForm.email)}`)

      if (!userResponse.ok) {
        throw new Error(t("devTest.details.user_not_found"))
      }

      const usersData = await userResponse.json()
      const user = usersData.data.users[0]

      if (!user) {
        toast.error(t("devTest.details.user_not_found"))
        return
      }

      // Send invitation
      const inviteResponse = await bffFetch(`/api/tests/${testId}/invite`, {
        method: 'POST',
        body: JSON.stringify({
          userId: user.id,
          message: inviteForm.message || undefined,
          expiresAt: inviteForm.expiresAt || undefined
        })
      })

      if (!inviteResponse.ok) {
        throw new Error(t("devTest.details.invite_failed"))
      }

      toast.success(t("devTest.details.invitation_sent"))
      setInviteForm({ email: '', message: '', expiresAt: '' })
      fetchTestDetails()
    } catch (error) {
      toastErrorWithCause(t("devTest.details.invite_failed"), error)
    } finally {
      setInviteLoading(false)
    }
  }

  const formatTime = (minutes?: number) => {
    if (!minutes) return t("devTest.create.no_limit")
    if (minutes < 60) return `${minutes}${t("common.time.m", "m")}`
    const hours = Math.floor(minutes / 60)
    const remainingMinutes = minutes % 60
    return remainingMinutes > 0 
      ? `${hours}${t("common.time.h", "h")} ${remainingMinutes}${t("common.time.m", "m")}` 
      : `${hours}${t("common.time.h", "h")}`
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
        {t(`common.status.${status.toLowerCase()}`, { defaultValue: status.replace('_', ' ') })}
      </Badge>
    )
  }

  if (loading) {
    return (
      <div className="container mx-auto p-6">
        <DetailPageSkeleton />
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
              <h2 className="text-xl font-semibold mb-2">{t("devTest.details.not_found")}</h2>
              <p className="text-muted-foreground mb-4">
                {t("devTest.details.not_found_desc")}
              </p>
              <Button asChild>
                <Link href="/dev-test">
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  {t("devTest.create.back_to_tests")}
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  const isAdmin = sessionUser?.role === 'ADMIN' || (sessionUser?.isSuperAdmin ?? false)

  return (
    <div className="container mx-auto p-6">
      {/* Header */}
      <div className="flex items-center gap-4 mb-6">
        <Button variant="outline" size="sm" asChild>
          <Link href="/dev-test">
            <ArrowLeft className="h-4 w-4 mr-2" />
            {t("devTest.create.back_to_tests")}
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
                {t("devTest.page.edit")}
              </Link>
            </Button>
            {test.status === 'PUBLISHED' && (
              <Button asChild>
                <Link href={`/dev-test/take/${testId}`}>
                  <Eye className="h-4 w-4 mr-2" />
                  {t("devTest.details.take_test")}
                </Link>
              </Button>
            )}
          </div>
        )}
      </div>

      <Tabs defaultValue="overview" className="space-y-6">
        <TabsList>
          <TabsTrigger value="overview">{t("devTest.page.overview")}</TabsTrigger>
          <TabsTrigger value="questions">{t("devTest.create.questions")}</TabsTrigger>
          {isAdmin && (
            <>
              <TabsTrigger value="invite">{t("devTest.details.invite_users")}</TabsTrigger>
              <TabsTrigger value="results">{t("devTest.details.results")}</TabsTrigger>
            </>
          )}
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          {/* Test Information */}
          <Card>
            <CardHeader>
              <CardTitle>{t("devTest.create.test_info")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div>
                  <h3 className="font-semibold mb-2">{t("devTest.details.timing")}</h3>
                  <div className="space-y-2 text-sm">
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4" />
                      <span>{t("devTest.create.total_time")}: {formatTime(test.totalTime)}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4" />
                      <span>{t("devTest.create.per_question_time")}: {formatTime(test.perQuestionTime)}</span>
                    </div>
                  </div>
                </div>

                <div>
                  <h3 className="font-semibold mb-2">{t("devTest.details.scoring")}</h3>
                  <div className="space-y-2 text-sm">
                    <div className="flex items-center gap-2">
                      <CheckCircle className="h-4 w-4" />
                      <span>{t("devTest.create.questions")}: {test.questions.length}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle className="h-4 w-4" />
                      <span>{t("devTest.details.total_points")}: {test.questions.reduce((sum, q) => sum + q.points, 0)}</span>
                    </div>
                    {test.passingScore && (
                      <div className="flex items-center gap-2">
                        <CheckCircle className="h-4 w-4" />
                        <span>{t("devTest.create.passing_score")}: {test.passingScore}%</span>
                      </div>
                    )}
                  </div>
                </div>

                <div>
                  <h3 className="font-semibold mb-2">{t("devTest.details.statistics")}</h3>
                  <div className="space-y-2 text-sm">
                    <div className="flex items-center gap-2">
                      <Users className="h-4 w-4" />
                      <span>{t("devTest.details.invitations")}: {test._count.invitations}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Users className="h-4 w-4" />
                      <span>{t("devTest.page.attempts_count", { count: test._count.attempts })}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4" />
                      <span>{t("devTest.page.created_at")} {new Date(test.createdAt).toLocaleDateString()}</span>
                    </div>
                  </div>
                </div>
              </div>

              {test.instructions && (
                <div>
                  <h3 className="font-semibold mb-2">{t("devTest.create.instructions")}</h3>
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
                  <h3 className="text-lg font-semibold mb-2">{t("devTest.details.ready_to_take")}</h3>
                  <p className="text-muted-foreground mb-4">
                    {t("devTest.details.ready_to_take_desc", { count: test.questions.length, time: formatTime(test.totalTime) })}
                  </p>
                  <Button size="lg" asChild>
                    <Link href={`/dev-test/take/${testId}`}>
                      <Eye className="h-5 w-5 mr-2" />
                      {t("devTest.details.start_test")}
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
          {!isAdmin && test.status !== 'PUBLISHED' && (
             <div className="text-center py-12">
               <AlertCircle className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-50" />
               <p className="text-muted-foreground">{t("devTest.details.not_available")}</p>
             </div>
          )}
        </TabsContent>

        <TabsContent value="questions" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>{t("devTest.create.questions")} ({test.questions.length})</CardTitle>
              <CardDescription>
                {t("devTest.details.all_questions_desc")}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {test.questions.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <p>{t("devTest.details.no_questions_yet")}</p>
                </div>
              ) : (
                test.questions.map((question, index) => (
                  <div key={question.id} className="border rounded-lg p-4">
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex-1">
                        <h3 className="font-semibold mb-2">
                          {t("devTest.create.question_n", { n: question.order })}: {question.question}
                        </h3>
                        <div className="flex items-center gap-4 text-sm text-muted-foreground">
                          <Badge variant="outline">
                            {t(`devTest.create.types.${question.type.toLowerCase()}`, { defaultValue: question.type.replace('_', ' ') })}
                          </Badge>
                          <span>{t("devTest.details.points_n", { count: question.points })}</span>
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
                  <CardTitle>{t("devTest.details.invite_users")}</CardTitle>
                  <CardDescription>
                    {t("devTest.details.invite_users_desc")}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleInviteUser} className="space-y-4">
                    <div>
                      <Label htmlFor="email">{t("devTest.details.user_email")} *</Label>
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
                      <Label htmlFor="message">{t("devTest.details.message_optional")}</Label>
                      <Textarea
                        id="message"
                        value={inviteForm.message}
                        onChange={(e) => setInviteForm({ ...inviteForm, message: e.target.value })}
                        placeholder={t("devTest.details.message_placeholder")}
                        rows={3}
                      />
                    </div>

                    <div>
                      <Label htmlFor="expiresAt">{t("devTest.details.expiration_date_optional")}</Label>
                      <Input
                        id="expiresAt"
                        type="datetime-local"
                        value={inviteForm.expiresAt}
                        onChange={(e) => setInviteForm({ ...inviteForm, expiresAt: e.target.value })}
                      />
                    </div>

                    <Button type="submit" disabled={inviteLoading}>
                      <Mail className="h-4 w-4 mr-2" />
                      {inviteLoading ? t("devTest.details.sending") : t("devTest.details.send_invitation")}
                    </Button>
                  </form>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="results" className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>{t("devTest.details.results")}</CardTitle>
                  <CardDescription>
                    {t("devTest.details.results_desc")}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="text-center py-8 text-muted-foreground">
                    <Users className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>{t("devTest.details.no_results_yet")}</p>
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
