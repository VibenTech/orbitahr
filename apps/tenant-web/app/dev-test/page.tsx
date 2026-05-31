"use client"

import { useState, useEffect } from 'react'
import { useUser } from '@/lib/stores/auth-store'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { ListPageSkeleton } from '@/components/ui/skeletons'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { 
  ClipboardCheck, 
  Plus, 
  Clock, 
  Users, 
  CheckCircle, 
  AlertCircle,
  Play,
  Eye
} from 'lucide-react'
import Link from 'next/link'
import { testApi, invitationApi, resultsApi, testUtils, type Test, type TestAttempt, type TestInvitation } from '@/lib/tests'
import { toast } from 'sonner'
import { toastErrorWithCause } from '@/lib/toast-errors'
import { useTranslation } from 'react-i18next'


export default function DevTestPage() {
  const { t } = useTranslation()
  const user = useUser()
  const [tests, setTests] = useState<Test[]>([])
  const [attempts, setAttempts] = useState<TestAttempt[]>([])
  const [invitations, setInvitations] = useState<TestInvitation[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('overview')

  useEffect(() => {
    if (user) {
      fetchData()
    }
  }, [user])

  const fetchData = async () => {
    try {
      setLoading(true)
      
      if (user?.role === 'ADMIN') {
        // Fetch tests for admin
        const testsData = await testApi.getAllTests()
        setTests(testsData.data.tests || [])
      }

      // Fetch user attempts
      const attemptsData = await resultsApi.getUserAttempts()
      setAttempts(attemptsData.data.attempts || [])

      // Fetch invitations
      const invitationsData = await invitationApi.getUserInvitations()
      setInvitations(invitationsData.data || [])
    } catch (error) {
      toastErrorWithCause(t("devTest.page.load_failed", "Could not load dev test data"), error)
    } finally {
      setLoading(false)
    }
  }

  const handleAcceptInvitation = async (invitationId: string) => {
    try {
      await invitationApi.acceptInvitation(invitationId)
      toast.success(t('dev_test.page.invitation_accepted'))
      fetchData()
    } catch (error) {
      toastErrorWithCause(t("devTest.page.accept_failed", "Could not accept invitation"), error)
    }
  }

  const handleDeclineInvitation = async (invitationId: string) => {
    try {
      await invitationApi.declineInvitation(invitationId)
      toast.success(t('dev_test.page.invitation_declined'))
      fetchData()
    } catch (error) {
      toastErrorWithCause(t("devTest.page.decline_failed", "Could not decline invitation"), error)
    }
  }

  const getStatusBadge = (status: string) => {
    return (
      <Badge variant={testUtils.getStatusBadgeVariant(status)}>
        {status.replace('_', ' ')}
      </Badge>
    )
  }

  const getTabDisplayText = (tabValue: string) => {
    switch (tabValue) {
      case "overview":
        return t("dev_test.page.overview")
      case "tests":
        return t("dev_test.page.my_tests")
      case "attempts":
        return t("dev_test.page.my_attempts")
      default:
        return t("dev_test.page.select_tab")
    }
  }

  if (loading) {
    return (
      <div className="container mx-auto p-6">
        <ListPageSkeleton stats={false} rows={6} cols={4} />
      </div>
    )
  }

  return (
    <div className="container mx-auto p-6">
      <div className="flex flex-col space-y-4 sm:flex-row sm:items-center sm:justify-between sm:space-y-0 mb-6">
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl sm:text-3xl font-bold flex items-center gap-2">
            <ClipboardCheck className="h-6 w-6 sm:h-8 sm:w-8 flex-shrink-0" />
            <span className="truncate">{t("sidebar.dev_test")}</span>
          </h1>
          <p className="text-muted-foreground mt-1 text-sm sm:text-base">
            {t("dev_test.page.subtitle")}
          </p>
        </div>
        {user?.role === 'ADMIN' && (
          <div className="flex-shrink-0">
            <Button asChild className="w-full sm:w-auto">
              <Link href="/dev-test/create">
                <Plus className="h-4 w-4 mr-2" />
                <span className="hidden sm:inline">{t("dev_test.page.create_test")}</span>
                <span className="sm:hidden">{t("common.add")}</span>
              </Link>
            </Button>
          </div>
        )}
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        {/* Desktop Tabs */}
        <TabsList className="hidden sm:grid w-full grid-cols-3">
          <TabsTrigger value="overview">{t("dev_test.page.overview")}</TabsTrigger>
          {user?.role === 'ADMIN' && <TabsTrigger value="tests">{t("dev_test.page.my_tests")}</TabsTrigger>}
          <TabsTrigger value="attempts">{t("dev_test.page.my_attempts")}</TabsTrigger>
        </TabsList>

        {/* Mobile Dropdown */}
        <div className="sm:hidden">
          <Select value={activeTab} onValueChange={setActiveTab}>
            <SelectTrigger className="w-full">
              <SelectValue>{getTabDisplayText(activeTab)}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="overview">{t("dev_test.page.overview")}</SelectItem>
              {user?.role === 'ADMIN' && <SelectItem value="tests">{t("dev_test.page.my_tests")}</SelectItem>}
              <SelectItem value="attempts">{t("dev_test.page.my_attempts")}</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <TabsContent value="overview" className="space-y-6">
          {/* Pending Invitations */}
          {invitations.filter(inv => inv.status === 'PENDING').length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <AlertCircle className="h-5 w-5 text-orange-500" />
                  {t("dev_test.page.pending_invitations")}
                </CardTitle>
                <CardDescription>
                  {t("dev_test.page.pending_invitations_description")}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {invitations
                  .filter(inv => inv.status === 'PENDING')
                  .map((invitation) => (
                    <div key={invitation.id} className="flex flex-col sm:flex-row sm:items-center sm:justify-between p-4 border rounded-lg space-y-3 sm:space-y-0">
                      <div className="flex-1 min-w-0">
                        <h3 className="font-semibold truncate">{invitation.test.title}</h3>
                        <p className="text-sm text-muted-foreground">
                          {t("dev_test.page.invited_by", { name: `${invitation.inviter.firstName} ${invitation.inviter.lastName}` })}
                        </p>
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 mt-2 text-sm text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <Clock className="h-4 w-4 flex-shrink-0" />
                            {testUtils.formatTime(invitation.test.totalTime)}
                          </span>
                          {invitation.test.passingScore && (
                            <span>{t("dev_test.page.passing_score", { score: invitation.test.passingScore })}</span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <Button
                          size="sm"
                          onClick={() => handleAcceptInvitation(invitation.id)}
                          className="flex-1 sm:flex-none"
                        >
                          {t("dev_test.page.accept")}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleDeclineInvitation(invitation.id)}
                          className="flex-1 sm:flex-none"
                        >
                          {t("dev_test.page.decline")}
                        </Button>
                      </div>
                    </div>
                  ))}
              </CardContent>
            </Card>
          )}

          {/* Recent Attempts */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CheckCircle className="h-5 w-5 text-green-500" />
                {t("dev_test.page.recent_attempts")}
              </CardTitle>
              <CardDescription>
                {t("dev_test.page.recent_attempts_description")}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {attempts.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <ClipboardCheck className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>{t("devTest.page.no_attempts")}</p>
                  <p className="text-sm">{t("devTest.page.no_attempts_desc")}</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {attempts.slice(0, 5).map((attempt) => (
                    <div key={attempt.id} className="flex flex-col sm:flex-row sm:items-center sm:justify-between p-4 border rounded-lg space-y-3 sm:space-y-0">
                      <div className="flex-1 min-w-0">
                        <h3 className="font-semibold truncate">{attempt.test.title}</h3>
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 mt-2 text-sm text-muted-foreground">
                          <span>{getStatusBadge(attempt.status)}</span>
                          {attempt.score !== undefined && (
                            <span className="flex items-center gap-1">
                              {t("devTest.page.score")} {attempt.score}%
                              {attempt.test.passingScore && (
                                <span className={attempt.score >= attempt.test.passingScore ? 'text-green-600' : 'text-red-600'}>
                                  ({attempt.score >= attempt.test.passingScore ? t("devTest.page.passed") : t("devTest.page.failed")})
                                </span>
                              )}
                            </span>
                          )}
                          {attempt.completedAt && (
                            <span>
                              {t("devTest.page.completed")} {new Date(attempt.completedAt).toLocaleDateString()}
                            </span>
                          )}
                        </div>
                      </div>
                      <Button size="sm" variant="outline" asChild className="w-full sm:w-auto">
                        <Link href={`/dev-test/attempts/${attempt.id}`}>
                          <Eye className="h-4 w-4 mr-2" />
                          <span className="hidden sm:inline">{t("devTest.page.view_details")}</span>
                          <span className="sm:hidden">{t("devTest.page.view")}</span>
                        </Link>
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {user?.role === 'ADMIN' && (
          <TabsContent value="tests" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>{t("devTest.page.my_tests")}</CardTitle>
                <CardDescription>
                  {t("devTest.page.my_tests_desc")}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {tests.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <ClipboardCheck className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>{t("devTest.page.no_tests")}</p>
                    <p className="text-sm">{t("devTest.page.no_tests_desc")}</p>
                    <Button className="mt-4" asChild>
                      <Link href="/dev-test/create">
                        <Plus className="h-4 w-4 mr-2" />
                        {t("devTest.page.create_test")}
                      </Link>
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {tests.map((test) => (
                      <div key={test.id} className="flex flex-col sm:flex-row sm:items-center sm:justify-between p-4 border rounded-lg space-y-3 sm:space-y-0">
                        <div className="flex-1 min-w-0">
                          <h3 className="font-semibold truncate">{test.title}</h3>
                          {test.description && (
                            <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{test.description}</p>
                          )}
                          <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 mt-2 text-sm text-muted-foreground">
                            <span>{getStatusBadge(test.status)}</span>
                            <span className="flex items-center gap-1">
                              <Clock className="h-4 w-4 flex-shrink-0" />
                              {testUtils.formatTime(test.totalTime)}
                            </span>
                            <span className="flex items-center gap-1">
                              <Users className="h-4 w-4 flex-shrink-0" />
                              {t("devTest.page.attempts_count", { count: test._count.attempts })}
                            </span>
                            <span>{t("devTest.page.created_at")} {new Date(test.createdAt).toLocaleDateString()}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          <Button size="sm" variant="outline" asChild className="flex-1 sm:flex-none">
                            <Link href={`/dev-test/${test.id}/edit`}>
                              {t("devTest.page.edit")}
                            </Link>
                          </Button>
                          <Button size="sm" variant="outline" asChild className="flex-1 sm:flex-none">
                            <Link href={`/dev-test/${test.id}`}>
                              <Eye className="h-4 w-4 mr-2" />
                              <span className="hidden sm:inline">{t("devTest.page.view")}</span>
                              <span className="sm:hidden">{t("devTest.page.view")}</span>
                            </Link>
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        )}

        <TabsContent value="attempts" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>{t("devTest.page.all_attempts")}</CardTitle>
              <CardDescription>
                {t("devTest.page.all_attempts_desc")}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {attempts.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <ClipboardCheck className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>{t("devTest.page.no_attempts")}</p>
                  <p className="text-sm">{t("devTest.page.no_attempts_desc")}</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {attempts.map((attempt) => (
                    <div key={attempt.id} className="flex flex-col sm:flex-row sm:items-center sm:justify-between p-4 border rounded-lg space-y-3 sm:space-y-0">
                      <div className="flex-1 min-w-0">
                        <h3 className="font-semibold truncate">{attempt.test.title}</h3>
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 mt-2 text-sm text-muted-foreground">
                          <span>{getStatusBadge(attempt.status)}</span>
                          {attempt.score !== undefined && (
                            <span className="flex items-center gap-1">
                              {t("devTest.page.score")} {attempt.score}%
                              {attempt.test.passingScore && (
                                <span className={attempt.score >= attempt.test.passingScore ? 'text-green-600' : 'text-red-600'}>
                                  ({attempt.score >= attempt.test.passingScore ? t("devTest.page.passed") : t("devTest.page.failed")})
                                </span>
                              )}
                            </span>
                          )}
                          {attempt.completedAt && (
                            <span>
                              {t("devTest.page.completed")} {new Date(attempt.completedAt).toLocaleDateString()}
                            </span>
                          )}
                        </div>
                      </div>
                      <Button size="sm" variant="outline" asChild className="w-full sm:w-auto">
                        <Link href={`/dev-test/attempts/${attempt.id}`}>
                          <Eye className="h-4 w-4 mr-2" />
                          <span className="hidden sm:inline">{t("devTest.page.view_details")}</span>
                          <span className="sm:hidden">{t("devTest.page.view")}</span>
                        </Link>
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
