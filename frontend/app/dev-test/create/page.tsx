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
      const testResponse = await fetch('/api/tests', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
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
        throw new Error('Failed to create test')
      }

      const test = await testResponse.json()

      // Add questions
      for (const question of questions) {
        const questionData = {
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

        const questionResponse = await fetch(`/api/tests/${test.data.id}/questions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${localStorage.getItem('token')}`
          },
          body: JSON.stringify(questionData)
        })

        if (!questionResponse.ok) {
          throw new Error('Failed to add question')
        }
      }

      router.push(`/dev-test/${test.data.id}`)
    } catch (error) {
      console.error('Error creating test:', error)
      alert('Failed to create test. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="container mx-auto p-6">
      <div className="flex items-center gap-4 mb-6">
        <Button variant="outline" size="sm" asChild>
          <Link href="/dev-test">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Tests
          </Link>
        </Button>
        <div>
          <h1 className="text-3xl font-bold">Create New Test</h1>
          <p className="text-muted-foreground mt-1">
            Create a new test with questions and settings
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Test Basic Information */}
        <Card>
          <CardHeader>
            <CardTitle>Test Information</CardTitle>
            <CardDescription>
              Basic information about your test
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="title" className="text-sm font-medium text-gray-700">Test Title *</Label>
              <Input
                id="title"
                value={testData.title}
                onChange={(e) => setTestData({ ...testData, title: e.target.value })}
                placeholder="Enter test title"
                required
                className="w-full"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="description" className="text-sm font-medium text-gray-700">Description</Label>
              <Textarea
                id="description"
                value={testData.description}
                onChange={(e) => setTestData({ ...testData, description: e.target.value })}
                placeholder="Enter test description"
                rows={3}
                className="w-full resize-none"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="instructions" className="text-sm font-medium text-gray-700">Instructions</Label>
              <Textarea
                id="instructions"
                value={testData.instructions}
                onChange={(e) => setTestData({ ...testData, instructions: e.target.value })}
                placeholder="Enter test instructions for users"
                rows={4}
                className="w-full resize-none"
              />
            </div>
          </CardContent>
        </Card>

        {/* Test Settings */}
        <Card>
          <CardHeader>
            <CardTitle>Test Settings</CardTitle>
            <CardDescription>
              Configure timing and scoring options
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center space-x-2">
              <Switch
                id="hasTotalTime"
                checked={testData.hasTotalTime}
                onCheckedChange={(checked) => setTestData({ ...testData, hasTotalTime: checked })}
              />
              <Label htmlFor="hasTotalTime">Set overall test time limit</Label>
            </div>
            {testData.hasTotalTime && (
              <div>
                <Label htmlFor="totalTime">Total Time (minutes)</Label>
                <Input
                  id="totalTime"
                  type="number"
                  min="1"
                  max="1440"
                  value={testData.totalTime}
                  onChange={(e) => setTestData({ ...testData, totalTime: e.target.value })}
                  placeholder="60"
                />
              </div>
            )}

            <div className="flex items-center space-x-2">
              <Switch
                id="hasPerQuestionTime"
                checked={testData.hasPerQuestionTime}
                onCheckedChange={(checked) => setTestData({ ...testData, hasPerQuestionTime: checked })}
              />
              <Label htmlFor="hasPerQuestionTime">Set per-question time limit</Label>
            </div>
            {testData.hasPerQuestionTime && (
              <div>
                <Label htmlFor="perQuestionTime">Per Question Time (minutes)</Label>
                <Input
                  id="perQuestionTime"
                  type="number"
                  min="1"
                  max="60"
                  value={testData.perQuestionTime}
                  onChange={(e) => setTestData({ ...testData, perQuestionTime: e.target.value })}
                  placeholder="5"
                />
              </div>
            )}

            <div className="flex items-center space-x-2">
              <Switch
                id="hasPassingScore"
                checked={testData.hasPassingScore}
                onCheckedChange={(checked) => setTestData({ ...testData, hasPassingScore: checked })}
              />
              <Label htmlFor="hasPassingScore">Set passing score</Label>
            </div>
            {testData.hasPassingScore && (
              <div>
                <Label htmlFor="passingScore">Passing Score (%)</Label>
                <Input
                  id="passingScore"
                  type="number"
                  min="0"
                  max="100"
                  value={testData.passingScore}
                  onChange={(e) => setTestData({ ...testData, passingScore: e.target.value })}
                  placeholder="70"
                />
              </div>
            )}
          </CardContent>
        </Card>

        {/* Questions */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Questions</CardTitle>
                <CardDescription>
                  Add questions to your test
                </CardDescription>
              </div>
              <Button type="button" onClick={addQuestion}>
                <Plus className="h-4 w-4 mr-2" />
                Add Question
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {questions.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <p>No questions added yet</p>
                <p className="text-sm">Click "Add Question" to start building your test</p>
              </div>
            ) : (
              questions.map((question, index) => (
                <div key={question.id} className="border rounded-lg p-4 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold">Question {question.order}</h3>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => removeQuestion(index)}
                    >
                      Remove
                    </Button>
                  </div>

                  <div>
                    <Label>Question Text *</Label>
                    <Textarea
                      value={question.question}
                      onChange={(e) => updateQuestion(index, 'question', e.target.value)}
                      placeholder="Enter your question"
                      rows={2}
                      required
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label>Question Type *</Label>
                      <select
                        className="w-full p-2 border rounded-md"
                        value={question.type}
                        onChange={(e) => updateQuestion(index, 'type', e.target.value)}
                        required
                      >
                        <option value="MULTIPLE_CHOICE">Multiple Choice</option>
                        <option value="TRUE_FALSE">True/False</option>
                        <option value="QUESTION_ANSWER">Question & Answer</option>
                        <option value="CODE_EDITOR">Code Editor</option>
                      </select>
                    </div>

                    <div>
                      <Label>Points *</Label>
                      <Input
                        type="number"
                        min="1"
                        max="100"
                        value={question.points}
                        onChange={(e) => updateQuestion(index, 'points', parseInt(e.target.value))}
                        required
                      />
                    </div>
                  </div>

                  {/* Multiple Choice Options */}
                  {question.type === 'MULTIPLE_CHOICE' && (
                    <div>
                      <Label>Options *</Label>
                      <div className="space-y-2 mt-2">
                        {question.options?.options.map((option, optionIndex) => (
                          <div key={optionIndex} className="flex items-center space-x-2">
                            <input
                              type="checkbox"
                              checked={question.options?.correctAnswers.includes(optionIndex) || false}
                              onChange={() => toggleCorrectAnswer(index, optionIndex)}
                              className="rounded"
                            />
                            <Input
                              value={option}
                              onChange={(e) => updateQuestionOptions(index, optionIndex, e.target.value)}
                              placeholder={`Option ${String.fromCharCode(65 + optionIndex)}`}
                              required
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* True/False Options */}
                  {question.type === 'TRUE_FALSE' && (
                    <div>
                      <Label>Correct Answer *</Label>
                      <select
                        className="w-full p-2 border rounded-md"
                        value={question.correctAnswer || ''}
                        onChange={(e) => updateQuestion(index, 'correctAnswer', e.target.value)}
                        required
                      >
                        <option value="">Select correct answer</option>
                        <option value="true">True</option>
                        <option value="false">False</option>
                      </select>
                    </div>
                  )}

                  <div>
                    <Label>Time Limit (seconds) - Optional</Label>
                    <Input
                      type="number"
                      min="1"
                      max="3600"
                      value={question.timeLimit || ''}
                      onChange={(e) => updateQuestion(index, 'timeLimit', e.target.value ? parseInt(e.target.value) : undefined)}
                      placeholder="No limit"
                    />
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Submit Button */}
        <div className="flex justify-end space-x-4">
          <Button type="button" variant="outline" asChild>
            <Link href="/dev-test">Cancel</Link>
          </Button>
          <Button type="submit" disabled={loading || questions.length === 0}>
            <Save className="h-4 w-4 mr-2" />
            {loading ? 'Creating...' : 'Create Test'}
          </Button>
        </div>
      </form>
    </div>
  )
}
