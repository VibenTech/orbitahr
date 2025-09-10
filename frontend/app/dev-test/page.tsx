"use client"

import { useState, useEffect } from 'react'
import { useUser } from '@/lib/stores/auth-store'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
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


export default function DevTestPage() {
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
      console.error('Error fetching data:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleAcceptInvitation = async (invitationId: string) => {
    try {
      await invitationApi.acceptInvitation(invitationId)
      fetchData() // Refresh data
    } catch (error) {
      console.error('Error accepting invitation:', error)
    }
  }

  const handleDeclineInvitation = async (invitationId: string) => {
    try {
      await invitationApi.declineInvitation(invitationId)
      fetchData() // Refresh data
    } catch (error) {
      console.error('Error declining invitation:', error)
    }
  }

  const getStatusBadge = (status: string) => {
    return (
      <Badge variant={testUtils.getStatusBadgeVariant(status)}>
        {status.replace('_', ' ')}
      </Badge>
    )
  }

  if (loading) {
    return (
      <div className="container mx-auto p-6">
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <ClipboardCheck className="h-12 w-12 mx-auto mb-4 text-muted-foreground animate-pulse" />
            <p className="text-muted-foreground">Loading tests...</p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="container mx-auto p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <ClipboardCheck className="h-8 w-8" />
            Dev Test
          </h1>
          <p className="text-muted-foreground mt-1">
            Create and manage tests, or take assigned tests
          </p>
        </div>
        {user?.role === 'ADMIN' && (
          <Button asChild>
            <Link href="/dev-test/create">
              <Plus className="h-4 w-4 mr-2" />
              Create Test
            </Link>
          </Button>
        )}
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          {user?.role === 'ADMIN' && <TabsTrigger value="tests">My Tests</TabsTrigger>}
          <TabsTrigger value="attempts">My Attempts</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          {/* Pending Invitations */}
          {invitations.filter(inv => inv.status === 'PENDING').length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <AlertCircle className="h-5 w-5 text-orange-500" />
                  Pending Invitations
                </CardTitle>
                <CardDescription>
                  You have been invited to take these tests
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {invitations
                  .filter(inv => inv.status === 'PENDING')
                  .map((invitation) => (
                    <div key={invitation.id} className="flex items-center justify-between p-4 border rounded-lg">
                      <div className="flex-1">
                        <h3 className="font-semibold">{invitation.test.title}</h3>
                        <p className="text-sm text-muted-foreground">
                          Invited by {invitation.inviter.firstName} {invitation.inviter.lastName}
                        </p>
                        <div className="flex items-center gap-4 mt-2 text-sm text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <Clock className="h-4 w-4" />
                            {testUtils.formatTime(invitation.test.totalTime)}
                          </span>
                          {invitation.test.passingScore && (
                            <span>Passing Score: {invitation.test.passingScore}%</span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          onClick={() => handleAcceptInvitation(invitation.id)}
                        >
                          Accept
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleDeclineInvitation(invitation.id)}
                        >
                          Decline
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
                Recent Attempts
              </CardTitle>
              <CardDescription>
                Your recent test attempts and results
              </CardDescription>
            </CardHeader>
            <CardContent>
              {attempts.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <ClipboardCheck className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>No test attempts yet</p>
                  <p className="text-sm">You'll see your test results here once you start taking tests</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {attempts.slice(0, 5).map((attempt) => (
                    <div key={attempt.id} className="flex items-center justify-between p-4 border rounded-lg">
                      <div className="flex-1">
                        <h3 className="font-semibold">{attempt.test.title}</h3>
                        <div className="flex items-center gap-4 mt-2 text-sm text-muted-foreground">
                          <span>{getStatusBadge(attempt.status)}</span>
                          {attempt.score !== undefined && (
                            <span className="flex items-center gap-1">
                              Score: {attempt.score}%
                              {attempt.test.passingScore && (
                                <span className={attempt.score >= attempt.test.passingScore ? 'text-green-600' : 'text-red-600'}>
                                  ({attempt.score >= attempt.test.passingScore ? 'Passed' : 'Failed'})
                                </span>
                              )}
                            </span>
                          )}
                          {attempt.completedAt && (
                            <span>
                              Completed: {new Date(attempt.completedAt).toLocaleDateString()}
                            </span>
                          )}
                        </div>
                      </div>
                      <Button size="sm" variant="outline" asChild>
                        <Link href={`/dev-test/attempts/${attempt.id}`}>
                          <Eye className="h-4 w-4 mr-2" />
                          View Details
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
                <CardTitle>My Tests</CardTitle>
                <CardDescription>
                  Tests you have created and can manage
                </CardDescription>
              </CardHeader>
              <CardContent>
                {tests.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <ClipboardCheck className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>No tests created yet</p>
                    <p className="text-sm">Create your first test to get started</p>
                    <Button className="mt-4" asChild>
                      <Link href="/dev-test/create">
                        <Plus className="h-4 w-4 mr-2" />
                        Create Test
                      </Link>
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {tests.map((test) => (
                      <div key={test.id} className="flex items-center justify-between p-4 border rounded-lg">
                        <div className="flex-1">
                          <h3 className="font-semibold">{test.title}</h3>
                          {test.description && (
                            <p className="text-sm text-muted-foreground mt-1">{test.description}</p>
                          )}
                          <div className="flex items-center gap-4 mt-2 text-sm text-muted-foreground">
                            <span>{getStatusBadge(test.status)}</span>
                            <span className="flex items-center gap-1">
                              <Clock className="h-4 w-4" />
                              {testUtils.formatTime(test.totalTime)}
                            </span>
                            <span className="flex items-center gap-1">
                              <Users className="h-4 w-4" />
                              {test._count.attempts} attempts
                            </span>
                            <span>Created: {new Date(test.createdAt).toLocaleDateString()}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button size="sm" variant="outline" asChild>
                            <Link href={`/dev-test/${test.id}/edit`}>
                              Edit
                            </Link>
                          </Button>
                          <Button size="sm" variant="outline" asChild>
                            <Link href={`/dev-test/${test.id}`}>
                              <Eye className="h-4 w-4 mr-2" />
                              View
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
              <CardTitle>All My Attempts</CardTitle>
              <CardDescription>
                Complete history of your test attempts
              </CardDescription>
            </CardHeader>
            <CardContent>
              {attempts.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <ClipboardCheck className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>No test attempts yet</p>
                  <p className="text-sm">You'll see your test results here once you start taking tests</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {attempts.map((attempt) => (
                    <div key={attempt.id} className="flex items-center justify-between p-4 border rounded-lg">
                      <div className="flex-1">
                        <h3 className="font-semibold">{attempt.test.title}</h3>
                        <div className="flex items-center gap-4 mt-2 text-sm text-muted-foreground">
                          <span>{getStatusBadge(attempt.status)}</span>
                          {attempt.score !== undefined && (
                            <span className="flex items-center gap-1">
                              Score: {attempt.score}%
                              {attempt.test.passingScore && (
                                <span className={attempt.score >= attempt.test.passingScore ? 'text-green-600' : 'text-red-600'}>
                                  ({attempt.score >= attempt.test.passingScore ? 'Passed' : 'Failed'})
                                </span>
                              )}
                            </span>
                          )}
                          {attempt.completedAt && (
                            <span>
                              Completed: {new Date(attempt.completedAt).toLocaleDateString()}
                            </span>
                          )}
                        </div>
                      </div>
                      <Button size="sm" variant="outline" asChild>
                        <Link href={`/dev-test/attempts/${attempt.id}`}>
                          <Eye className="h-4 w-4 mr-2" />
                          View Details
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
