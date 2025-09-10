"use client"

import { useState, useEffect, useRef } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { Progress } from '@/components/ui/progress'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { 
  Clock, 
  CheckCircle, 
  AlertCircle, 
  ArrowLeft, 
  ArrowRight,
  Save,
  Flag
} from 'lucide-react'

interface Test {
  id: string
  title: string
  description?: string
  totalTime?: number
  perQuestionTime?: number
  instructions?: string
  questions: Question[]
}

interface Question {
  id: string
  question: string
  type: 'MULTIPLE_CHOICE' | 'TRUE_FALSE' | 'QUESTION_ANSWER' | 'CODE_EDITOR'
  options?: {
    options: string[]
    correctAnswers: number[]
  }
  points: number
  timeLimit?: number
}

interface TestAttempt {
  id: string
  status: 'IN_PROGRESS'
  startedAt: string
  test: Test
}

export default function TakeTestPage() {
  const params = useParams()
  const router = useRouter()
  const testId = params.testId as string
  
  const [test, setTest] = useState<Test | null>(null)
  const [attempt, setAttempt] = useState<TestAttempt | null>(null)
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [timeLeft, setTimeLeft] = useState<number | null>(null)
  const [questionTimeLeft, setQuestionTimeLeft] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [autoSaveTimeout, setAutoSaveTimeout] = useState<NodeJS.Timeout | null>(null)
  
  const totalTimeRef = useRef<NodeJS.Timeout | null>(null)
  const questionTimeRef = useRef<NodeJS.Timeout | null>(null)

  useEffect(() => {
    if (testId) {
      startTest()
    }
  }, [testId])

  useEffect(() => {
    // Auto-save answers every 30 seconds
    if (Object.keys(answers).length > 0) {
      if (autoSaveTimeout) {
        clearTimeout(autoSaveTimeout)
      }
      const timeout = setTimeout(() => {
        saveAnswers()
      }, 30000)
      setAutoSaveTimeout(timeout)
    }

    return () => {
      if (autoSaveTimeout) {
        clearTimeout(autoSaveTimeout)
      }
    }
  }, [answers])

  useEffect(() => {
    // Cleanup timers on unmount
    return () => {
      if (totalTimeRef.current) {
        clearInterval(totalTimeRef.current)
      }
      if (questionTimeRef.current) {
        clearInterval(questionTimeRef.current)
      }
      if (autoSaveTimeout) {
        clearTimeout(autoSaveTimeout)
      }
    }
  }, [])

  const startTest = async () => {
    try {
      setLoading(true)
      
      // Start test attempt
      const response = await fetch(`/api/tests/${testId}/start`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      })

      if (!response.ok) {
        throw new Error('Failed to start test')
      }

      const attemptData = await response.json()
      setAttempt(attemptData.data)
      setTest(attemptData.data.test)

      // Set up timers
      if (attemptData.data.test.totalTime) {
        const totalSeconds = attemptData.data.test.totalTime * 60
        setTimeLeft(totalSeconds)
        
        totalTimeRef.current = setInterval(() => {
          setTimeLeft(prev => {
            if (prev === null || prev <= 1) {
              handleTimeUp()
              return 0
            }
            return prev - 1
          })
        }, 1000)
      }

      // Set up per-question timer
      const currentQuestion = attemptData.data.test.questions[0]
      if (currentQuestion?.timeLimit) {
        setQuestionTimeLeft(currentQuestion.timeLimit)
        
        questionTimeRef.current = setInterval(() => {
          setQuestionTimeLeft(prev => {
            if (prev === null || prev <= 1) {
              handleQuestionTimeUp()
              return 0
            }
            return prev - 1
          })
        }, 1000)
      }
    } catch (error) {
      console.error('Error starting test:', error)
      alert('Failed to start test. Please try again.')
      router.push('/dev-test')
    } finally {
      setLoading(false)
    }
  }

  const handleTimeUp = async () => {
    if (totalTimeRef.current) {
      clearInterval(totalTimeRef.current)
    }
    if (questionTimeRef.current) {
      clearInterval(questionTimeRef.current)
    }
    
    // Auto-submit test
    await submitTest(true)
  }

  const handleQuestionTimeUp = () => {
    if (questionTimeRef.current) {
      clearInterval(questionTimeRef.current)
    }
    
    // Move to next question
    if (currentQuestionIndex < (test?.questions.length || 0) - 1) {
      nextQuestion()
    } else {
      submitTest()
    }
  }

  const saveAnswers = async () => {
    if (!attempt || !test) return

    try {
      const currentQuestion = test.questions[currentQuestionIndex]
      const answer = answers[currentQuestion.id]
      
      if (answer) {
        await fetch(`/api/tests/${testId}/submit-answer`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${localStorage.getItem('token')}`
          },
          body: JSON.stringify({
            questionId: currentQuestion.id,
            answer: answer,
            timeSpent: currentQuestion.timeLimit ? (currentQuestion.timeLimit - (questionTimeLeft || 0)) : undefined
          })
        })
      }
    } catch (error) {
      console.error('Error saving answer:', error)
    }
  }

  const updateAnswer = (questionId: string, answer: string) => {
    setAnswers(prev => ({ ...prev, [questionId]: answer }))
  }

  const nextQuestion = async () => {
    // Save current answer
    await saveAnswers()
    
    // Clear question timer
    if (questionTimeRef.current) {
      clearInterval(questionTimeRef.current)
    }
    
    // Move to next question
    if (currentQuestionIndex < (test?.questions.length || 0) - 1) {
      const nextIndex = currentQuestionIndex + 1
      setCurrentQuestionIndex(nextIndex)
      
      // Set up timer for next question
      const nextQuestion = test?.questions[nextIndex]
      if (nextQuestion?.timeLimit) {
        setQuestionTimeLeft(nextQuestion.timeLimit)
        
        questionTimeRef.current = setInterval(() => {
          setQuestionTimeLeft(prev => {
            if (prev === null || prev <= 1) {
              handleQuestionTimeUp()
              return 0
            }
            return prev - 1
          })
        }, 1000)
      } else {
        setQuestionTimeLeft(null)
      }
    }
  }

  const previousQuestion = async () => {
    // Save current answer
    await saveAnswers()
    
    // Clear question timer
    if (questionTimeRef.current) {
      clearInterval(questionTimeRef.current)
    }
    
    if (currentQuestionIndex > 0) {
      const prevIndex = currentQuestionIndex - 1
      setCurrentQuestionIndex(prevIndex)
      
      // Set up timer for previous question
      const prevQuestion = test?.questions[prevIndex]
      if (prevQuestion?.timeLimit) {
        setQuestionTimeLeft(prevQuestion.timeLimit)
        
        questionTimeRef.current = setInterval(() => {
          setQuestionTimeLeft(prev => {
            if (prev === null || prev <= 1) {
              handleQuestionTimeUp()
              return 0
            }
            return prev - 1
          })
        }, 1000)
      } else {
        setQuestionTimeLeft(null)
      }
    }
  }

  const submitTest = async (autoSubmitted = false) => {
    try {
      setSubmitting(true)
      
      // Save current answer
      await saveAnswers()
      
      // Submit test
      const response = await fetch(`/api/tests/${testId}/submit`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      })

      if (!response.ok) {
        throw new Error('Failed to submit test')
      }

      const result = await response.json()
      
      // Clear timers
      if (totalTimeRef.current) {
        clearInterval(totalTimeRef.current)
      }
      if (questionTimeRef.current) {
        clearInterval(questionTimeRef.current)
      }
      if (autoSaveTimeout) {
        clearTimeout(autoSaveTimeout)
      }

      // Redirect to results
      router.push(`/dev-test/attempts/${result.data.id}`)
    } catch (error) {
      console.error('Error submitting test:', error)
      alert('Failed to submit test. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  const formatTime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600)
    const minutes = Math.floor((seconds % 3600) / 60)
    const secs = seconds % 60
    
    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
    }
    return `${minutes}:${secs.toString().padStart(2, '0')}`
  }

  if (loading) {
    return (
      <div className="container mx-auto p-6">
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
            <p className="text-muted-foreground">Starting test...</p>
          </div>
        </div>
      </div>
    )
  }

  if (!test || !attempt) {
    return (
      <div className="container mx-auto p-6">
        <Alert>
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            Test not found or failed to load. Please try again.
          </AlertDescription>
        </Alert>
      </div>
    )
  }

  const currentQuestion = test.questions[currentQuestionIndex]
  const progress = ((currentQuestionIndex + 1) / test.questions.length) * 100

  return (
    <div className="container mx-auto p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">{test.title}</h1>
          {test.description && (
            <p className="text-muted-foreground mt-1">{test.description}</p>
          )}
        </div>
        <div className="flex items-center gap-4">
          {timeLeft !== null && (
            <div className="flex items-center gap-2 text-lg font-mono">
              <Clock className="h-5 w-5" />
              {formatTime(timeLeft)}
            </div>
          )}
        </div>
      </div>

      {/* Instructions */}
      {test.instructions && (
        <Alert className="mb-6">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            <strong>Instructions:</strong> {test.instructions}
          </AlertDescription>
        </Alert>
      )}

      {/* Progress */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-medium">
            Question {currentQuestionIndex + 1} of {test.questions.length}
          </span>
          <span className="text-sm text-muted-foreground">
            {Math.round(progress)}% Complete
          </span>
        </div>
        <Progress value={progress} className="h-2" />
      </div>

      {/* Question Timer */}
      {questionTimeLeft !== null && (
        <Alert className="mb-6">
          <Clock className="h-4 w-4" />
          <AlertDescription>
            Time remaining for this question: {formatTime(questionTimeLeft)}
          </AlertDescription>
        </Alert>
      )}

      {/* Question */}
      <Card className="mb-6">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg">
              Question {currentQuestionIndex + 1}
            </CardTitle>
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">
                {currentQuestion.points} point{currentQuestion.points !== 1 ? 's' : ''}
              </span>
              <Badge variant="outline">
                {currentQuestion.type.replace('_', ' ')}
              </Badge>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          <div>
            <p className="text-lg">{currentQuestion.question}</p>
          </div>

          {/* Multiple Choice */}
          {currentQuestion.type === 'MULTIPLE_CHOICE' && currentQuestion.options && (
            <RadioGroup
              value={answers[currentQuestion.id] || ''}
              onValueChange={(value) => updateAnswer(currentQuestion.id, value)}
            >
              {currentQuestion.options.options.map((option, index) => (
                <div key={index} className="flex items-center space-x-2">
                  <RadioGroupItem value={index.toString()} id={`option-${index}`} />
                  <Label htmlFor={`option-${index}`} className="flex-1 cursor-pointer">
                    {option}
                  </Label>
                </div>
              ))}
            </RadioGroup>
          )}

          {/* True/False */}
          {currentQuestion.type === 'TRUE_FALSE' && (
            <RadioGroup
              value={answers[currentQuestion.id] || ''}
              onValueChange={(value) => updateAnswer(currentQuestion.id, value)}
            >
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="true" id="true" />
                <Label htmlFor="true" className="cursor-pointer">True</Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="false" id="false" />
                <Label htmlFor="false" className="cursor-pointer">False</Label>
              </div>
            </RadioGroup>
          )}

          {/* Question & Answer */}
          {currentQuestion.type === 'QUESTION_ANSWER' && (
            <Textarea
              value={answers[currentQuestion.id] || ''}
              onChange={(e) => updateAnswer(currentQuestion.id, e.target.value)}
              placeholder="Enter your answer here..."
              rows={6}
            />
          )}

          {/* Code Editor */}
          {currentQuestion.type === 'CODE_EDITOR' && (
            <div className="space-y-2">
              <Textarea
                value={answers[currentQuestion.id] || ''}
                onChange={(e) => updateAnswer(currentQuestion.id, e.target.value)}
                placeholder="Write your code here..."
                rows={12}
                className="font-mono text-sm"
              />
              <p className="text-sm text-muted-foreground">
                Write your code in the text area above. You can use any programming language.
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Navigation */}
      <div className="flex items-center justify-between">
        <Button
          variant="outline"
          onClick={previousQuestion}
          disabled={currentQuestionIndex === 0}
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          Previous
        </Button>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={saveAnswers}
            disabled={!answers[currentQuestion.id]}
          >
            <Save className="h-4 w-4 mr-2" />
            Save Answer
          </Button>

          {currentQuestionIndex === test.questions.length - 1 ? (
            <Button
              onClick={() => submitTest()}
              disabled={submitting}
            >
              <CheckCircle className="h-4 w-4 mr-2" />
              {submitting ? 'Submitting...' : 'Submit Test'}
            </Button>
          ) : (
            <Button onClick={nextQuestion}>
              Next
              <ArrowRight className="h-4 w-4 ml-2" />
            </Button>
          )}
        </div>
      </div>

      {/* Question Navigation */}
      <Card className="mt-6">
        <CardHeader>
          <CardTitle className="text-sm">Question Navigation</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-10 gap-2">
            {test.questions.map((_, index) => (
              <Button
                key={index}
                variant={index === currentQuestionIndex ? "default" : "outline"}
                size="sm"
                onClick={() => {
                  setCurrentQuestionIndex(index)
                  // Reset question timer if needed
                  if (questionTimeRef.current) {
                    clearInterval(questionTimeRef.current)
                  }
                  const question = test.questions[index]
                  if (question.timeLimit) {
                    setQuestionTimeLeft(question.timeLimit)
                    questionTimeRef.current = setInterval(() => {
                      setQuestionTimeLeft(prev => {
                        if (prev === null || prev <= 1) {
                          handleQuestionTimeUp()
                          return 0
                        }
                        return prev - 1
                      })
                    }, 1000)
                  } else {
                    setQuestionTimeLeft(null)
                  }
                }}
                className="relative"
              >
                {index + 1}
                {answers[test.questions[index].id] && (
                  <CheckCircle className="h-3 w-3 absolute -top-1 -right-1 text-green-500" />
                )}
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
