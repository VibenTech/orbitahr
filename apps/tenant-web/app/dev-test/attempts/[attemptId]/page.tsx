"use client"

import { useState, useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { DetailPageSkeleton } from '@/components/ui/skeletons'
import { 
  CheckCircle, 
  XCircle, 
  Clock, 
  Award, 
  ArrowLeft,
  Eye,
  EyeOff
} from 'lucide-react'
import Link from 'next/link'
import { toastErrorWithCause } from '@/lib/toast-errors'
import { bffFetch } from '@/lib/bff-fetch'
import { useTranslation } from 'react-i18next'

interface TestAttempt {
  id: string
  status: 'COMPLETED' | 'TIMED_OUT'
  score: number
  timeSpent: number
  totalQuestions: number
  correctAnswers: number
  autoSubmitted: boolean
  startedAt: string
  completedAt: string
  test: {
    id: string
    title: string
    description?: string
    passingScore?: number
  }
  answers: Array<{
    id: string
    answer: string
    isCorrect: boolean | null
    pointsEarned: number | null
    timeSpent: number | null
    question: {
      id: string
      question: string
      type: 'MULTIPLE_CHOICE' | 'TRUE_FALSE' | 'QUESTION_ANSWER' | 'CODE_EDITOR'
      points: number
      options?: {
        options: string[]
        correctAnswers: number[]
      }
      correctAnswer?: string
    }
  }>
}

export default function TestAttemptPage() {
  const { t } = useTranslation()
  const params = useParams()
  const router = useRouter()
  const attemptId = params.attemptId as string
  
  const [attempt, setAttempt] = useState<TestAttempt | null>(null)
  const [loading, setLoading] = useState(true)
  const [showAnswers, setShowAnswers] = useState(false)

  useEffect(() => {
    if (attemptId) {
      fetchAttemptDetails()
    }
  }, [attemptId])

  const fetchAttemptDetails = async () => {
    try {
      setLoading(true)
      
      const response = await bffFetch(`/api/tests/attempts/${attemptId}`)

      if (!response.ok) {
        throw new Error(t("devTest.attempts.load_failed"))
      }

      const data = await response.json()
      setAttempt(data.data)
    } catch (error) {
      toastErrorWithCause(t("devTest.attempts.load_failed"), error)
      router.push('/dev-test')
    } finally {
      setLoading(false)
    }
  }

  const formatTime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600)
    const minutes = Math.floor((seconds % 3600) / 60)
    const secs = seconds % 60
    
    if (hours > 0) {
      return `${hours}${t("common.time.h", "h")} ${minutes}${t("common.time.m", "m")} ${secs}${t("common.time.s", "s")}`
    } else if (minutes > 0) {
      return `${minutes}${t("common.time.m", "m")} ${secs}${t("common.time.s", "s")}`
    }
    return `${secs}${t("common.time.s", "s")}`
  }

  const formatDuration = (startTime: string, endTime: string) => {
    const start = new Date(startTime)
    const end = new Date(endTime)
    const duration = Math.floor((end.getTime() - start.getTime()) / 1000)
    return formatTime(duration)
  }

  const getScoreColor = (score: number, passingScore?: number) => {
    if (passingScore) {
      return score >= passingScore ? 'text-green-600' : 'text-red-600'
    }
    return 'text-blue-600'
  }

  const getScoreBadgeVariant = (score: number, passingScore?: number) => {
    if (passingScore) {
      return score >= passingScore ? 'default' : 'destructive'
    }
    return 'secondary'
  }

  if (loading) {
    return (
      <div className="container mx-auto p-6">
        <DetailPageSkeleton />
      </div>
    )
  }

  if (!attempt) {
    return (
      <div className="container mx-auto p-6">
        <Card>
          <CardContent className="p-6">
            <div className="text-center">
              <XCircle className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
              <h2 className="text-xl font-semibold mb-2">{t("devTest.attempts.not_found")}</h2>
              <p className="text-muted-foreground mb-4">
                {t("devTest.attempts.not_found_desc")}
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

  const passed = attempt.test.passingScore ? attempt.score >= attempt.test.passingScore : true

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
        <div>
          <h1 className="text-3xl font-bold">{t("devTest.attempts.title")}</h1>
          <p className="text-muted-foreground mt-1">{attempt.test.title}</p>
        </div>
      </div>

      {/* Score Summary */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Award className="h-6 w-6" />
            {t("devTest.attempts.summary")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <div className="text-center">
              <div className={`text-4xl font-bold ${getScoreColor(attempt.score, attempt.test.passingScore)}`}>
                {attempt.score}%
              </div>
              <p className="text-sm text-muted-foreground">{t("devTest.attempts.final_score")}</p>
              {attempt.test.passingScore && (
                <Badge variant={getScoreBadgeVariant(attempt.score, attempt.test.passingScore)} className="mt-2">
                  {passed ? t("devTest.page.passed") : t("devTest.page.failed")}
                </Badge>
              )}
            </div>
            
            <div className="text-center">
              <div className="text-4xl font-bold text-blue-600">
                {attempt.correctAnswers}/{attempt.totalQuestions}
              </div>
              <p className="text-sm text-muted-foreground">{t("devTest.attempts.correct_answers")}</p>
            </div>
            
            <div className="text-center">
              <div className="text-4xl font-bold text-purple-600">
                {formatTime(attempt.timeSpent)}
              </div>
              <p className="text-sm text-muted-foreground">{t("devTest.attempts.time_spent")}</p>
            </div>
            
            <div className="text-center">
              <div className="text-4xl font-bold text-green-600">
                {formatDuration(attempt.startedAt, attempt.completedAt)}
              </div>
              <p className="text-sm text-muted-foreground">{t("devTest.attempts.total_duration")}</p>
            </div>
          </div>

          {attempt.autoSubmitted && (
            <div className="mt-4 p-3 bg-orange-50 border border-orange-200 rounded-lg">
              <div className="flex items-center gap-2 text-orange-800">
                <Clock className="h-4 w-4" />
                <span className="text-sm font-medium">{t("devTest.attempts.auto_submitted")}</span>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Detailed Results */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>{t("devTest.attempts.question_results")}</CardTitle>
              <CardDescription>
                {t("devTest.attempts.question_results_desc")}
              </CardDescription>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowAnswers(!showAnswers)}
            >
              {showAnswers ? (
                <>
                  <EyeOff className="h-4 w-4 mr-2" />
                  {t("devTest.attempts.hide_answers")}
                </>
              ) : (
                <>
                  <Eye className="h-4 w-4 mr-2" />
                  {t("devTest.attempts.show_answers")}
                </>
              )}
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {attempt.answers.map((answer, index) => (
            <div key={answer.id} className="border rounded-lg p-4">
              <div className="flex items-start justify-between mb-3">
                <div className="flex-1">
                  <h3 className="font-semibold mb-2">
                    {t("devTest.create.question_n", { n: index + 1 })}: {answer.question.question}
                  </h3>
                  <div className="flex items-center gap-4 text-sm text-muted-foreground">
                    <Badge variant="outline">
                      {t(`devTest.create.types.${answer.question.type.toLowerCase()}`, { defaultValue: answer.question.type.replace('_', ' ') })}
                    </Badge>
                    <span>{t("devTest.take.points_n", { count: answer.question.points })}</span>
                    {answer.timeSpent && (
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {formatTime(answer.timeSpent)}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {answer.isCorrect !== null ? (
                    answer.isCorrect ? (
                      <CheckCircle className="h-5 w-5 text-green-500" />
                    ) : (
                      <XCircle className="h-5 w-5 text-red-500" />
                    )
                  ) : (
                    <div className="h-5 w-5 rounded-full border-2 border-gray-300" />
                  )}
                  <span className="text-sm font-medium">
                    {answer.pointsEarned || 0}/{answer.question.points}
                  </span>
                </div>
              </div>

              {showAnswers && (
                <div className="space-y-3">
                  <div>
                    <h4 className="text-sm font-medium text-muted-foreground mb-1">{t("devTest.attempts.your_answer")}:</h4>
                    <div className="p-3 bg-gray-50 rounded border">
                      {answer.question.type === 'MULTIPLE_CHOICE' && answer.question.options ? (
                        <div>
                          {answer.answer.split(',').map((optionIndex, idx) => {
                            const index = parseInt(optionIndex.trim())
                            return (
                              <div key={idx} className="flex items-center gap-2">
                                <span className="font-medium">
                                  {String.fromCharCode(65 + index)}:
                                </span>
                                <span>{answer.question.options?.options[index]}</span>
                              </div>
                            )
                          })}
                        </div>
                      ) : answer.question.type === 'TRUE_FALSE' ? (
                        <span className="capitalize">{answer.answer === "true" ? t("devTest.create.true") : t("devTest.create.false")}</span>
                      ) : (
                        <pre className="whitespace-pre-wrap text-sm">{answer.answer}</pre>
                      )}
                    </div>
                  </div>

                  {answer.question.type === 'MULTIPLE_CHOICE' && answer.question.options && (
                    <div>
                      <h4 className="text-sm font-medium text-muted-foreground mb-1">{t("devTest.attempts.correct_answer")}:</h4>
                      <div className="p-3 bg-green-50 rounded border border-green-200">
                        {answer.question.options.correctAnswers.map((correctIndex, idx) => (
                          <div key={idx} className="flex items-center gap-2">
                            <span className="font-medium">
                              {String.fromCharCode(65 + correctIndex)}:
                            </span>
                            <span>{answer.question.options?.options[correctIndex]}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {answer.question.type === 'TRUE_FALSE' && answer.question.correctAnswer && (
                    <div>
                      <h4 className="text-sm font-medium text-muted-foreground mb-1">{t("devTest.attempts.correct_answer")}:</h4>
                      <div className="p-3 bg-green-50 rounded border border-green-200">
                        <span className="capitalize">{answer.question.correctAnswer === "true" ? t("devTest.create.true") : t("devTest.create.false")}</span>
                      </div>
                    </div>
                  )}

                  {(answer.question.type === 'QUESTION_ANSWER' || answer.question.type === 'CODE_EDITOR') && (
                    <div>
                      <h4 className="text-sm font-medium text-muted-foreground mb-1">{t("devTest.announcements.optional")}:</h4>
                      <p className="text-sm text-muted-foreground">
                        {t("devTest.attempts.manual_eval_note")}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Actions */}
      <div className="flex justify-center mt-6">
        <Button asChild>
          <Link href="/dev-test">
            <ArrowLeft className="h-4 w-4 mr-2" />
            {t("devTest.create.back_to_tests")}
          </Link>
        </Button>
      </div>
    </div>
  )
}
