"use client"

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { ArrowLeft, Save, Plus } from 'lucide-react'
import Link from 'next/link'
import { toast } from 'sonner'
import { toastErrorWithCause } from '@/lib/toast-errors'
import { bffFetch } from '@/lib/bff-fetch'
import { useTranslation } from 'react-i18next'

interface Question {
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

export default function CreateTestPage() {
  const { t } = useTranslation()
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [testData, setTestData] = useState({
    title: '',
    description: '',
    totalTime: '',
    perQuestionTime: '',
    passingScore: '',
    instructions: '',
    hasTotalTime: false,
    hasPerQuestionTime: false,
    hasPassingScore: false
  })
  const [questions, setQuestions] = useState<Question[]>([])

  const addQuestion = () => {
    const newQuestion: Question = {
      id: `temp-${Date.now()}`,
      question: '',
      type: 'MULTIPLE_CHOICE',
      points: 1,
      order: questions.length + 1,
      options: {
        options: ['', '', '', ''],
        correctAnswers: []
      }
    }
    setQuestions([...questions, newQuestion])
  }

  const updateQuestion = (index: number, field: keyof Question, value: any) => {
    const updatedQuestions = [...questions]
    updatedQuestions[index] = { ...updatedQuestions[index], [field]: value }
    setQuestions(updatedQuestions)
  }

  const updateQuestionOptions = (index: number, optionIndex: number, value: string) => {
    const updatedQuestions = [...questions]
    if (!updatedQuestions[index].options) {
      updatedQuestions[index].options = { options: ['', '', '', ''], correctAnswers: [] }
    }
    updatedQuestions[index].options!.options[optionIndex] = value
    setQuestions(updatedQuestions)
  }

  const toggleCorrectAnswer = (questionIndex: number, optionIndex: number) => {
    const updatedQuestions = [...questions]
    if (!updatedQuestions[questionIndex].options) {
      updatedQuestions[questionIndex].options = { options: ['', '', '', ''], correctAnswers: [] }
    }
    const correctAnswers = updatedQuestions[questionIndex].options!.correctAnswers
    const index = correctAnswers.indexOf(optionIndex)
    if (index > -1) {
      correctAnswers.splice(index, 1)
    } else {
      correctAnswers.push(optionIndex)
    }
    setQuestions(updatedQuestions)
  }

  const removeQuestion = (index: number) => {
    const updatedQuestions = questions.filter((_, i) => i !== index)
    // Update order numbers
    updatedQuestions.forEach((q, i) => {
      q.order = i + 1
    })
    setQuestions(updatedQuestions)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    try {
      // Create test
      const testResponse = await bffFetch('/api/tests', {
        method: 'POST',
        body: JSON.stringify({
          title: testData.title,
          description: testData.description || undefined,
          totalTime: testData.hasTotalTime ? parseInt(testData.totalTime) : undefined,
          perQuestionTime: testData.hasPerQuestionTime ? parseInt(testData.perQuestionTime) : undefined,
          passingScore: testData.hasPassingScore ? parseInt(testData.passingScore) : undefined,
          instructions: testData.instructions || undefined
        })
      })

      if (!testResponse.ok) {
        throw new Error(t("devTest.create.error_create_test", "Failed to create test"))
      }

      const test = await testResponse.json()

      // Add questions
      for (const question of questions) {
        const questionData: Record<string, unknown> = {
          question: question.question,
          type: question.type,
          points: question.points,
          order: question.order,
          timeLimit: question.timeLimit || undefined
        }

        if (question.type === 'MULTIPLE_CHOICE' && question.options) {
          questionData.options = question.options
        } else if (question.type === 'TRUE_FALSE') {
          questionData.correctAnswer = question.correctAnswer
        }

        const questionResponse = await bffFetch(`/api/tests/${test.data.id}/questions`, {
          method: 'POST',
          body: JSON.stringify(questionData)
        })

        if (!questionResponse.ok) {
          throw new Error(t("devTest.create.error_add_question", "Failed to add question"))
        }
      }

      toast.success(t("devTest.create.toast_created"))
      router.push(`/dev-test/${test.data.id}`)
    } catch (error) {
      toastErrorWithCause(t("devTest.create.toast_create_failed"), error)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="container mx-auto p-6">
      <div className="flex flex-col space-y-4 sm:flex-row sm:items-center sm:space-y-0 sm:gap-4 mb-6">
        <Button variant="outline" size="sm" asChild className="w-fit">
          <Link href="/dev-test">
            <ArrowLeft className="h-4 w-4 mr-2" />
            <span className="hidden sm:inline">{t("devTest.create.back_to_tests")}</span>
            <span className="sm:hidden">{t("common.back")}</span>
          </Link>
        </Button>
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl sm:text-3xl font-bold">{t("devTest.create.title")}</h1>
          <p className="text-muted-foreground mt-1 text-sm sm:text-base">
            {t("devTest.create.subtitle")}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Test Basic Information */}
        <Card>
          <CardHeader>
            <CardTitle>{t("devTest.create.test_info")}</CardTitle>
            <CardDescription>
              {t("devTest.create.test_info_desc")}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="title" className="text-sm font-medium text-gray-700">{t("devTest.create.test_title")}</Label>
              <Input
                id="title"
                value={testData.title}
                onChange={(e) => setTestData({ ...testData, title: e.target.value })}
                placeholder={t("devTest.create.title_placeholder")}
                required
                className="w-full"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="description" className="text-sm font-medium text-gray-700">{t("devTest.create.description")}</Label>
              <Textarea
                id="description"
                value={testData.description}
                onChange={(e) => setTestData({ ...testData, description: e.target.value })}
                placeholder={t("devTest.create.desc_placeholder")}
                rows={3}
                className="w-full resize-none"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="instructions" className="text-sm font-medium text-gray-700">{t("devTest.create.instructions")}</Label>
              <Textarea
                id="instructions"
                value={testData.instructions}
                onChange={(e) => setTestData({ ...testData, instructions: e.target.value })}
                placeholder={t("devTest.create.inst_placeholder")}
                rows={4}
                className="w-full resize-none"
              />
            </div>
          </CardContent>
        </Card>

        {/* Test Settings */}
        <Card>
          <CardHeader>
            <CardTitle>{t("devTest.create.test_settings")}</CardTitle>
            <CardDescription>
              {t("devTest.create.settings_desc")}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-center space-x-2">
              <Switch
                id="hasTotalTime"
                checked={testData.hasTotalTime}
                onCheckedChange={(checked) => setTestData({ ...testData, hasTotalTime: checked })}
              />
              <Label htmlFor="hasTotalTime" className="text-sm">{t("devTest.create.set_total_time")}</Label>
            </div>
            {testData.hasTotalTime && (
              <div className="space-y-2">
                <Label htmlFor="totalTime" className="text-sm font-medium text-gray-700">{t("devTest.create.total_time")}</Label>
                <Input
                  id="totalTime"
                  type="number"
                  min="1"
                  max="1440"
                  value={testData.totalTime}
                  onChange={(e) => setTestData({ ...testData, totalTime: e.target.value })}
                  placeholder="60"
                  className="w-full"
                />
              </div>
            )}

            <div className="flex items-center space-x-2">
              <Switch
                id="hasPerQuestionTime"
                checked={testData.hasPerQuestionTime}
                onCheckedChange={(checked) => setTestData({ ...testData, hasPerQuestionTime: checked })}
              />
              <Label htmlFor="hasPerQuestionTime" className="text-sm">{t("devTest.create.set_per_question_time")}</Label>
            </div>
            {testData.hasPerQuestionTime && (
              <div className="space-y-2">
                <Label htmlFor="perQuestionTime" className="text-sm font-medium text-gray-700">{t("devTest.create.per_question_time")}</Label>
                <Input
                  id="perQuestionTime"
                  type="number"
                  min="1"
                  max="60"
                  value={testData.perQuestionTime}
                  onChange={(e) => setTestData({ ...testData, perQuestionTime: e.target.value })}
                  placeholder="5"
                  className="w-full"
                />
              </div>
            )}

            <div className="flex items-center space-x-2">
              <Switch
                id="hasPassingScore"
                checked={testData.hasPassingScore}
                onCheckedChange={(checked) => setTestData({ ...testData, hasPassingScore: checked })}
              />
              <Label htmlFor="hasPassingScore" className="text-sm">{t("devTest.create.set_passing_score")}</Label>
            </div>
            {testData.hasPassingScore && (
              <div className="space-y-2">
                <Label htmlFor="passingScore" className="text-sm font-medium text-gray-700">{t("devTest.create.passing_score")}</Label>
                <Input
                  id="passingScore"
                  type="number"
                  min="0"
                  max="100"
                  value={testData.passingScore}
                  onChange={(e) => setTestData({ ...testData, passingScore: e.target.value })}
                  placeholder="70"
                  className="w-full"
                />
              </div>
            )}
          </CardContent>
        </Card>

        {/* Questions */}
        <Card>
          <CardHeader>
            <div className="flex flex-col space-y-4 sm:flex-row sm:items-center sm:justify-between sm:space-y-0">
              <div className="min-w-0 flex-1">
                <CardTitle>{t("devTest.create.questions")}</CardTitle>
                <CardDescription>
                  {t("devTest.create.questions_desc")}
                </CardDescription>
              </div>
              <Button type="button" onClick={addQuestion} className="w-full sm:w-auto">
                <Plus className="h-4 w-4 mr-2" />
                <span className="hidden sm:inline">{t("devTest.create.add_question")}</span>
                <span className="sm:hidden">{t("common.add")}</span>
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {questions.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <p>{t("devTest.create.no_questions")}</p>
                <p className="text-sm">{t("devTest.create.no_questions_desc")}</p>
              </div>
            ) : (
              questions.map((question, index) => (
                <div key={question.id} className="border rounded-lg p-4 space-y-4">
                  <div className="flex flex-col space-y-3 sm:flex-row sm:items-center sm:justify-between sm:space-y-0">
                    <h3 className="font-semibold text-lg">{t("devTest.create.question_n", { n: question.order })}</h3>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => removeQuestion(index)}
                      className="w-full sm:w-auto"
                    >
                      {t("devTest.create.remove")}
                    </Button>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-sm font-medium text-gray-700">{t("devTest.create.question_text")}</Label>
                    <Textarea
                      value={question.question}
                      onChange={(e) => updateQuestion(index, 'question', e.target.value)}
                      placeholder={t("devTest.create.question_placeholder")}
                      rows={3}
                      required
                      className="w-full resize-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label className="text-sm font-medium text-gray-700">{t("devTest.create.question_type")}</Label>
                      <select
                        className="w-full p-2 border rounded-md text-sm"
                        value={question.type}
                        onChange={(e) => updateQuestion(index, 'type', e.target.value)}
                        required
                      >
                        <option value="MULTIPLE_CHOICE">{t("devTest.create.types.multiple_choice")}</option>
                        <option value="TRUE_FALSE">{t("devTest.create.types.true_false")}</option>
                        <option value="QUESTION_ANSWER">{t("devTest.create.types.question_answer")}</option>
                        <option value="CODE_EDITOR">{t("devTest.create.types.code_editor")}</option>
                      </select>
                    </div>

                    <div className="space-y-2">
                      <Label className="text-sm font-medium text-gray-700">{t("devTest.create.points")}</Label>
                      <Input
                        type="number"
                        min="1"
                        max="100"
                        value={question.points}
                        onChange={(e) => updateQuestion(index, 'points', parseInt(e.target.value))}
                        required
                        className="w-full"
                      />
                    </div>
                  </div>

                  {/* Multiple Choice Options */}
                  {question.type === 'MULTIPLE_CHOICE' && (
                    <div className="space-y-2">
                      <Label className="text-sm font-medium text-gray-700">{t("devTest.create.options")}</Label>
                      <div className="space-y-3">
                        {question.options?.options.map((option, optionIndex) => (
                          <div key={optionIndex} className="flex items-start space-x-3">
                            <input
                              type="checkbox"
                              checked={question.options?.correctAnswers.includes(optionIndex) || false}
                              onChange={() => toggleCorrectAnswer(index, optionIndex)}
                              className="rounded mt-1 flex-shrink-0"
                            />
                            <Input
                              value={option}
                              onChange={(e) => updateQuestionOptions(index, optionIndex, e.target.value)}
                              placeholder={`Option ${String.fromCharCode(65 + optionIndex)}`}
                              required
                              className="w-full"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* True/False Options */}
                  {question.type === 'TRUE_FALSE' && (
                    <div className="space-y-2">
                      <Label className="text-sm font-medium text-gray-700">{t("devTest.create.correct_answer")}</Label>
                      <select
                        className="w-full p-2 border rounded-md text-sm"
                        value={question.correctAnswer || ''}
                        onChange={(e) => updateQuestion(index, 'correctAnswer', e.target.value)}
                        required
                      >
                        <option value="">{t("devTest.create.select_correct")}</option>
                        <option value="true">{t("devTest.create.true")}</option>
                        <option value="false">{t("devTest.create.false")}</option>
                      </select>
                    </div>
                  )}

                  <div className="space-y-2">
                    <Label className="text-sm font-medium text-gray-700">{t("devTest.create.time_limit")}</Label>
                    <Input
                      type="number"
                      min="1"
                      max="3600"
                      value={question.timeLimit || ''}
                      onChange={(e) => updateQuestion(index, 'timeLimit', e.target.value ? parseInt(e.target.value) : undefined)}
                      placeholder={t("devTest.create.no_limit")}
                      className="w-full"
                    />
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Submit Button */}
        <div className="flex flex-col space-y-3 sm:flex-row sm:justify-end sm:space-y-0 sm:space-x-4">
          <Button type="button" variant="outline" asChild className="w-full sm:w-auto order-2 sm:order-1">
            <Link href="/dev-test">{t("common.cancel")}</Link>
          </Button>
          <Button type="submit" disabled={loading || questions.length === 0} className="w-full sm:w-auto order-1 sm:order-2">
            <Save className="h-4 w-4 mr-2" />
            {loading ? t("devTest.create.creating") : t("devTest.create.create_test")}
          </Button>
        </div>
      </form>
    </div>
  )
}
