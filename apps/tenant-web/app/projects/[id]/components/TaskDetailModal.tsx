"use client"

import { useState, useEffect } from "react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Star,
  Share2,
  MoreHorizontal,
  CheckCircle,
  Clock,
  Target,
  Calendar as CalendarIcon,
  Users,
  Tag,
  MessageSquare,
  Paperclip,
  Edit,
  Copy,
  Trash2,
  X,
  Plus,
  Search,
  Bell,
  Filter,
  Heart,
  Smile,
  Send
} from "lucide-react"
import { format } from "date-fns"

interface Task {
  id: string
  title: string
  description?: string
  status: string
  priority: string
  assignee: string
  assignees?: string[]
  dueDate: string
  startDate?: string
  timeEstimate?: string
  trackedTime?: string
  tags?: string[]
  customFields?: { [key: string]: any }
  subtasks?: Task[]
  relationships?: { type: string; taskId: string }[]
  comments?: { id: string; user: string; message: string; timestamp: string; reactions?: { user: string; type: string }[]; parentCommentId?: string }[]
  attachments?: { id: string; name: string; url: string; type: string }[]
  watchers?: string[]
  createdAt: string
  updatedAt: string
}

interface TaskDetailModalProps {
  task: Task | null
  isOpen: boolean
  onClose: () => void
  onSave: (task: Task) => void
  onDelete: (taskId: string) => void
}

export function TaskDetailModal({ task, isOpen, onClose, onSave, onDelete }: TaskDetailModalProps) {
  const [editingTask, setEditingTask] = useState<Task | null>(null)
  const [isEditing, setIsEditing] = useState(false)
  const [hasChanges, setHasChanges] = useState(false)
  const [editingField, setEditingField] = useState<string | null>(null)
  const [newTag, setNewTag] = useState("")
  const [newAssignee, setNewAssignee] = useState("")
  const [newComment, setNewComment] = useState("")
  const [replyingTo, setReplyingTo] = useState<string | null>(null)
  const [replyText, setReplyText] = useState("")

  // Initialize editing task when task changes
  useEffect(() => {
    if (task) {
      setEditingTask({ ...task })
      setIsEditing(false)
      setHasChanges(false)
      setEditingField(null)
    }
  }, [task])

  // Check for changes
  useEffect(() => {
    if (editingTask && task) {
      const changed = JSON.stringify(editingTask) !== JSON.stringify(task)
      setHasChanges(changed)
    }
  }, [editingTask, task])

  // Handle field updates
  const updateField = (field: keyof Task, value: any) => {
    if (editingTask) {
      setEditingTask({ ...editingTask, [field]: value })
    }
  }

  // Handle array field updates (tags, assignees, etc.)
  const updateArrayField = (field: keyof Task, value: string[]) => {
    if (editingTask) {
      setEditingTask({ ...editingTask, [field]: value })
    }
  }

  // Handle custom fields updates
  const updateCustomField = (key: string, value: string) => {
    if (editingTask) {
      setEditingTask({
        ...editingTask,
        customFields: { ...editingTask.customFields, [key]: value }
      })
    }
  }

  // Add tag
  const addTag = () => {
    if (newTag.trim() && editingTask) {
      const updatedTags = [...(editingTask.tags || []), newTag.trim()]
      updateArrayField('tags', updatedTags)
      setNewTag("")
    }
  }

  // Remove tag
  const removeTag = (tagToRemove: string) => {
    if (editingTask) {
      const updatedTags = (editingTask.tags || []).filter(tag => tag !== tagToRemove)
      updateArrayField('tags', updatedTags)
    }
  }

  // Add assignee
  const addAssignee = () => {
    if (newAssignee.trim() && editingTask) {
      const updatedAssignees = [...(editingTask.assignees || []), newAssignee.trim()]
      updateArrayField('assignees', updatedAssignees)
      setNewAssignee("")
    }
  }

  // Remove assignee
  const removeAssignee = (assigneeToRemove: string) => {
    if (editingTask) {
      const updatedAssignees = editingTask.assignees?.filter(assignee => assignee !== assigneeToRemove) || []
      updateArrayField('assignees', updatedAssignees)
    }
  }

  // Save changes
  const handleSave = () => {
    if (editingTask && hasChanges) {
      onSave(editingTask)
      setIsEditing(false)
      setHasChanges(false)
      setEditingField(null)
    }
  }

  // Cancel editing
  const handleCancel = () => {
    if (task) {
      setEditingTask({ ...task })
      setIsEditing(false)
      setHasChanges(false)
      setEditingField(null)
    }
  }

  // Delete task
  const handleDelete = () => {
    if (task) {
      onDelete(task.id)
      onClose()
    }
  }

  // Start editing a field
  const startEditing = (field: string) => {
    setEditingField(field)
    setIsEditing(true)
  }

  // Stop editing a field
  const stopEditing = () => {
    setEditingField(null)
  }

  // Get priority color
  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "high": return "bg-red-100 text-red-800 border-red-200"
      case "medium": return "bg-yellow-100 text-yellow-800 border-yellow-200"
      case "low": return "bg-green-100 text-green-800 border-green-200"
      default: return "bg-gray-100 text-gray-800 border-gray-200"
    }
  }

  // Add comment
  const handleAddComment = () => {
    if (!newComment.trim() || !editingTask) return
    
    const comment = {
      id: `comment-${Date.now()}`,
      user: 'Current User', // In real app, get from auth context
      message: newComment.trim(),
      timestamp: new Date().toISOString(),
      reactions: []
    }
    
    updateField('comments', [...(editingTask.comments || []), comment])
    setNewComment('')
  }

  // Start replying to a comment
  const startReply = (commentId: string) => {
    setReplyingTo(commentId)
    setReplyText('')
  }

  // Cancel reply
  const cancelReply = () => {
    setReplyingTo(null)
    setReplyText('')
  }

  // Add reply to a comment
  const handleAddReply = () => {
    if (!replyText.trim() || !replyingTo || !editingTask) return
    
    const reply = {
      id: `reply-${Date.now()}`,
      user: 'Current User', // In real app, get from auth context
      message: replyText.trim(),
      timestamp: new Date().toISOString(),
      parentCommentId: replyingTo,
      reactions: []
    }
    
    // Add reply to the comments array
    updateField('comments', [...(editingTask.comments || []), reply])
    setReplyText('')
    setReplyingTo(null)
  }

  if (!task || !editingTask) return null

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-6xl max-h-[95vh] overflow-y-auto overflow-x-hidden" style={{ wordBreak: 'break-word', overflowWrap: 'break-word' }}>
        <DialogHeader className="pb-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="text-xs">Task</Badge>
                <Badge variant="outline" className="text-xs bg-blue-50 text-blue-700 border-blue-200">
                  Ask AI
                </Badge>
              </div>
              <div className="text-sm text-gray-500">#{task.id}</div>
            </div>
            <div className="flex items-center gap-1 sm:gap-2 flex-wrap">
              <Button variant="outline" size="sm" className="text-xs sm:text-sm min-w-0">
                <Star className="w-3 h-3 sm:w-4 sm:h-4 mr-1" />
                <span className="hidden sm:inline">Star</span>
                <span className="sm:hidden">★</span>
              </Button>
              <Button variant="outline" size="sm" className="text-xs sm:text-sm min-w-0">
                <Share2 className="w-3 h-3 sm:w-4 sm:h-4 mr-1" />
                <span className="hidden sm:inline">Share</span>
                <span className="sm:hidden">↗</span>
              </Button>
              <Button variant="outline" size="sm" className="text-xs sm:text-sm">
                <MoreHorizontal className="w-3 h-3 sm:w-4 sm:h-4" />
              </Button>
            </div>
          </div>
          
          {/* Task Title */}
          <div className="mt-4">
            {editingField === 'title' ? (
              <Input
                value={editingTask.title}
                onChange={(e) => updateField('title', e.target.value)}
                className="text-3xl font-bold border-none shadow-none p-0 h-auto"
                placeholder="Task title"
                onBlur={stopEditing}
                autoFocus
              />
            ) : (
              <h2 
                className="text-3xl font-bold text-gray-900 dark:text-white cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-800 p-2 rounded -m-2"
                onClick={() => startEditing('title')}
              >
                {editingTask.title}
              </h2>
            )}
          </div>

          {/* Ask Brain Suggestion */}
          <div className="mt-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-3">
            <div className="flex items-center gap-2 text-sm text-blue-700 dark:text-blue-300">
              <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
              <span className="font-medium">Ask Brain</span>
            </div>
            <p className="text-sm text-blue-600 dark:text-blue-400 mt-1">
              "How can I improve the performance of this task?"
            </p>
          </div>
        </DialogHeader>

        <div className="grid lg:grid-cols-4 gap-6" style={{ wordBreak: 'break-word', overflowWrap: 'break-word' }}>
          {/* Main Content */}
          <div className="lg:col-span-3 space-y-6 min-w-0" style={{ maxWidth: '100%', overflow: 'hidden' }}>
            {/* Task Properties Grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {/* Status */}
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700 dark:text-gray-300">Status</Label>
                {editingField === 'status' ? (
                  <Select value={editingTask.status} onValueChange={(value) => updateField('status', value)}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="pending">Pending</SelectItem>
                      <SelectItem value="in-progress">In Progress</SelectItem>
                      <SelectItem value="completed">Completed</SelectItem>
                      <SelectItem value="cancelled">Cancelled</SelectItem>
                    </SelectContent>
                  </Select>
                ) : (
                  <div 
                    className="flex items-center gap-2 cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-800 p-2 rounded -m-2"
                    onClick={() => startEditing('status')}
                  >
                    <Badge className="bg-yellow-100 text-yellow-800 border-yellow-200">
                      {editingTask.status}
                    </Badge>
                    <Button variant="ghost" size="sm" className="h-6 w-6 p-0">
                      <CheckCircle className="w-4 h-4" />
                    </Button>
                  </div>
                )}
              </div>

              {/* Assignees */}
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700 dark:text-gray-300">Assignees</Label>
                {editingField === 'assignees' ? (
                  <div className="space-y-2">
                    <div className="flex flex-wrap gap-1">
                      {editingTask.assignees?.map((assignee, index) => (
                        <Badge key={index} variant="secondary" className="text-xs">
                          {assignee}
                          <button
                            onClick={() => removeAssignee(assignee)}
                            className="ml-1 hover:text-red-500"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </Badge>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <Input
                        value={newAssignee}
                        onChange={(e) => setNewAssignee(e.target.value)}
                        placeholder="Add assignee"
                        className="text-xs"
                        onKeyPress={(e) => e.key === 'Enter' && addAssignee()}
                      />
                      <Button size="sm" onClick={addAssignee}>
                        <Plus className="w-3 h-3" />
                      </Button>
                    </div>
                    <Button size="sm" variant="outline" onClick={stopEditing}>
                      Done
                    </Button>
                  </div>
                ) : (
                  <div 
                    className="flex items-center gap-2 cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-800 p-2 rounded -m-2"
                    onClick={() => startEditing('assignees')}
                  >
                    <div className="flex -space-x-2">
                      {editingTask.assignees?.slice(0, 3).map((assignee, index) => (
                        <Avatar key={index} className="w-6 h-6 border-2 border-white">
                          <AvatarFallback className="text-xs">
                            {assignee.split(' ').map((n: string) => n[0]).join('')}
                          </AvatarFallback>
                        </Avatar>
                      ))}
                      {(editingTask.assignees?.length || 0) > 3 && (
                        <div className="w-6 h-6 rounded-full bg-gray-200 flex items-center justify-center text-xs">
                          +{(editingTask.assignees?.length || 0) - 3}
                        </div>
                      )}
                    </div>
                    <Edit className="w-4 h-4 text-gray-400" />
                  </div>
                )}
              </div>

              {/* Due Date */}
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700 dark:text-gray-300">Due Date</Label>
                {editingField === 'dueDate' ? (
                  <div className="space-y-2">
                    <Input
                      type="date"
                      value={editingTask.dueDate}
                      onChange={(e) => updateField('dueDate', e.target.value)}
                      className="text-xs"
                    />
                    <Button size="sm" variant="outline" onClick={stopEditing}>
                      Done
                    </Button>
                  </div>
                ) : (
                  <div 
                    className="flex items-center gap-2 cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-800 p-2 rounded -m-2"
                    onClick={() => startEditing('dueDate')}
                  >
                    <CalendarIcon className="w-4 h-4 text-gray-400" />
                    <span className="text-sm">{editingTask.dueDate}</span>
                    <Edit className="w-4 h-4 text-gray-400" />
                  </div>
                )}
              </div>

              {/* Priority */}
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700 dark:text-gray-300">Priority</Label>
                {editingField === 'priority' ? (
                  <Select value={editingTask.priority} onValueChange={(value) => updateField('priority', value)}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select priority" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="high">High</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                      <SelectItem value="low">Low</SelectItem>
                    </SelectContent>
                  </Select>
                ) : (
                  <div 
                    className="cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-800 p-2 rounded -m-2"
                    onClick={() => startEditing('priority')}
                  >
                    <Badge className={`${getPriorityColor(editingTask.priority)} text-xs`}>
                      {editingTask.priority}
                    </Badge>
                  </div>
                )}
              </div>

              {/* Time Estimate */}
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700 dark:text-gray-300">Time Estimate</Label>
                {editingField === 'timeEstimate' ? (
                  <div className="space-y-2">
                    <Input
                      value={editingTask.timeEstimate || ''}
                      onChange={(e) => updateField('timeEstimate', e.target.value)}
                      placeholder="e.g., 8h, 2d"
                      className="text-xs"
                    />
                    <Button size="sm" variant="outline" onClick={stopEditing}>
                      Done
                    </Button>
                  </div>
                ) : (
                  <div 
                    className="flex items-center gap-2 cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-800 p-2 rounded -m-2"
                    onClick={() => startEditing('timeEstimate')}
                  >
                    <Clock className="w-4 h-4 text-gray-400" />
                    <span className="text-sm">{editingTask.timeEstimate || 'No estimate'}</span>
                    <Edit className="w-4 h-4 text-gray-400" />
                  </div>
                )}
              </div>

              {/* Tracked Time */}
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700 dark:text-gray-300">Tracked Time</Label>
                <div className="flex items-center gap-2">
                  <Target className="w-4 h-4 text-gray-400" />
                  <span className="text-sm">{editingTask.trackedTime || '0h'}</span>
                </div>
              </div>

              {/* Tags */}
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700 dark:text-gray-300">Tags</Label>
                {editingField === 'tags' ? (
                  <div className="space-y-2">
                    <div className="flex flex-wrap gap-1">
                      {(editingTask.tags || []).map((tag, index) => (
                        <Badge key={index} variant="secondary" className="text-xs">
                          {tag}
                          <button
                            onClick={() => removeTag(tag)}
                            className="ml-1 hover:text-red-500"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </Badge>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <Input
                        value={newTag}
                        onChange={(e) => setNewTag(e.target.value)}
                        placeholder="Add tag"
                        className="text-xs"
                        onKeyPress={(e) => e.key === 'Enter' && addTag()}
                      />
                      <Button size="sm" onClick={addTag}>
                        <Plus className="w-3 h-3" />
                      </Button>
                    </div>
                    <Button size="sm" variant="outline" onClick={stopEditing}>
                      Done
                    </Button>
                  </div>
                ) : (
                  <div 
                    className="flex items-center gap-2 cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-800 p-2 rounded -m-2"
                    onClick={() => startEditing('tags')}
                  >
                    <div className="flex flex-wrap gap-1">
                      {(editingTask.tags || []).slice(0, 3).map((tag, index) => (
                        <Badge key={index} variant="secondary" className="text-xs">
                          {tag}
                        </Badge>
                      ))}
                      {(editingTask.tags?.length || 0) > 3 && (
                        <Badge variant="secondary" className="text-xs">
                          +{(editingTask.tags?.length || 0) - 3}
                        </Badge>
                      )}
                    </div>
                    <Edit className="w-4 h-4 text-gray-400" />
                  </div>
                )}
              </div>

              {/* Relationships */}
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700 dark:text-gray-300">Relationships</Label>
                <div className="flex items-center gap-2">
                  <Target className="w-4 h-4 text-gray-400" />
                  <span className="text-sm">{editingTask.relationships?.length || 0} linked</span>
                </div>
              </div>
            </div>

            {/* Description */}
            <div className="space-y-2">
              <Label className="text-sm font-medium text-gray-700 dark:text-gray-300">Description</Label>
              <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-4 border border-gray-200 min-w-0" style={{ maxWidth: '100%', overflow: 'hidden', wordBreak: 'break-word', overflowWrap: 'break-word' }}>
                {editingField === 'description' ? (
                  <div className="space-y-2">
                    <Textarea
                      value={editingTask.description || ''}
                      onChange={(e) => updateField('description', e.target.value)}
                      placeholder="Add a description..."
                      className="min-h-[100px] resize-none bg-transparent border-none shadow-none p-0 force-break"
                    />
                    <div className="flex gap-2">
                      <Button size="sm" onClick={stopEditing}>
                        Done
                      </Button>
                      <Button size="sm" variant="outline" onClick={stopEditing}>
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <p 
                    className="text-gray-700 dark:text-gray-300 cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-700 p-2 rounded -m-2 force-break"
                    onClick={() => startEditing('description')}
                  >
                    {editingTask.description || 'No description provided - Click to add'}
                  </p>
                )}
              </div>
            </div>

            {/* Comments Section */}
            <div className="space-y-6">
              {/* Header */}
              <div className="flex items-center justify-between border-b border-gray-200 dark:border-gray-700 pb-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-blue-100 dark:bg-blue-900 rounded-lg">
                    <MessageSquare className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">Comments</h3>
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      {editingTask.comments?.filter(c => !c.parentCommentId).length || 0} comments
                    </p>
                  </div>
                </div>
                <Button variant="outline" size="sm" className="text-gray-600 hover:text-gray-900">
                  <Filter className="h-4 w-4 mr-2" />
                  Filter
                </Button>
              </div>
              
              {/* Add Comment */}
              <div className="bg-gray-50 dark:bg-gray-800 rounded-xl p-3 sm:p-4 border border-gray-200 dark:border-gray-700">
                <div className="flex items-start gap-2 sm:gap-3">
                  <Avatar className="h-8 w-8 sm:h-10 sm:w-10 ring-2 ring-white dark:ring-gray-800 flex-shrink-0">
                    <AvatarImage src={`/placeholder-user.jpg`} />
                    <AvatarFallback className="bg-gradient-to-br from-blue-500 to-purple-600 text-white font-semibold text-xs sm:text-sm">
                      CU
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 space-y-3 min-w-0">
                    <Textarea
                      value={newComment}
                      onChange={(e) => setNewComment(e.target.value)}
                      placeholder="Share your thoughts..."
                      className="min-h-[80px] sm:min-h-[100px] resize-none force-break border-0 bg-white dark:bg-gray-900 shadow-sm focus:ring-2 focus:ring-blue-500 rounded-lg w-full"
                    />
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <Button variant="ghost" size="sm" className="h-7 w-7 sm:h-8 sm:w-8 p-0 text-gray-400 hover:text-gray-600">
                          <Paperclip className="h-3 w-3 sm:h-4 sm:w-4" />
                        </Button>
                        <Button variant="ghost" size="sm" className="h-7 w-7 sm:h-8 sm:w-8 p-0 text-gray-400 hover:text-gray-600">
                          <Smile className="h-3 w-3 sm:h-4 sm:w-4" />
                        </Button>
                      </div>
                      <Button 
                        onClick={handleAddComment}
                        disabled={!newComment.trim()}
                        className="bg-blue-600 hover:bg-blue-700 text-white px-4 sm:px-6 py-2 rounded-lg font-medium disabled:opacity-50 disabled:cursor-not-allowed text-sm w-full sm:w-auto"
                      >
                        <Send className="h-3 w-3 sm:h-4 sm:w-4 mr-2" />
                        <span className="hidden sm:inline">Post Comment</span>
                        <span className="sm:hidden">Post</span>
                      </Button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Comments List */}
              <div className="space-y-6">
                {editingTask.comments?.filter(comment => !comment.parentCommentId).map((comment) => {
                  const replies = editingTask.comments?.filter(reply => reply.parentCommentId === comment.id) || []
                  
                  return (
                    <div key={comment.id} className="space-y-4">
                      {/* Main Comment */}
                      <div className="group">
                        <div className="flex items-start gap-3 sm:gap-4 p-3 sm:p-4 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
                          <Avatar className="h-8 w-8 sm:h-10 sm:w-10 ring-2 ring-white dark:ring-gray-800 flex-shrink-0">
                            <AvatarImage src={`/placeholder-user.jpg`} />
                            <AvatarFallback className="bg-gradient-to-br from-green-500 to-blue-600 text-white font-semibold text-xs sm:text-sm">
                              {comment.user.split(' ').map((n: string) => n[0]).join('')}
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex-1 min-w-0">
                            <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 mb-2 min-w-0">
                              <span className="font-semibold text-gray-900 dark:text-gray-100 text-sm sm:text-base break-words">
                                {comment.user}
                              </span>
                              <span className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 break-words">
                                {new Date(comment.timestamp).toLocaleDateString('en-US', {
                                  month: 'short',
                                  day: 'numeric',
                                  year: 'numeric',
                                  hour: 'numeric',
                                  minute: '2-digit',
                                  hour12: true
                                })}
                              </span>
                              {comment.reactions && comment.reactions.length > 0 && (
                                <div className="flex items-center gap-1 flex-wrap">
                                  {comment.reactions.map((reaction, idx) => (
                                    <Button key={idx} variant="ghost" size="sm" className="h-5 px-2 text-xs bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 rounded-full flex-shrink-0">
                                      <span className="truncate max-w-[60px]">{reaction.type} {reaction.user}</span>
                                    </Button>
                                  ))}
                                </div>
                              )}
                            </div>
                            <div className="prose prose-sm max-w-none">
                              <p className="text-gray-700 dark:text-gray-300 force-break leading-relaxed">
                                {comment.message}
                              </p>
                            </div>
                            
                            {/* Comment Actions */}
                            <div className="flex items-center gap-2 sm:gap-4 mt-3 opacity-60 group-hover:opacity-100 transition-opacity flex-wrap">
                              <Button 
                                variant="ghost" 
                                size="sm" 
                                className="h-7 sm:h-8 px-2 sm:px-3 text-xs sm:text-sm text-gray-600 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20"
                                onClick={() => startReply(comment.id)}
                              >
                                <MessageSquare className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-2" />
                                <span className="hidden sm:inline">Reply</span>
                                <span className="sm:hidden">Reply</span>
                              </Button>
                              <Button variant="ghost" size="sm" className="h-7 sm:h-8 px-2 sm:px-3 text-xs sm:text-sm text-gray-600 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20">
                                <Heart className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-2" />
                                <span className="hidden sm:inline">Like</span>
                                <span className="sm:hidden">Like</span>
                              </Button>
                              <Button variant="ghost" size="sm" className="h-7 sm:h-8 px-2 sm:px-3 text-xs sm:text-sm text-gray-600 hover:text-gray-800">
                                <MoreHorizontal className="h-3 w-3 sm:h-4 sm:w-4" />
                              </Button>
                            </div>
                          </div>
                        </div>

                        {/* Replies */}
                        {replies.length > 0 && (
                          <div className="ml-8 sm:ml-14 space-y-3">
                            <div className="border-l-2 border-gray-200 dark:border-gray-700 pl-3 sm:pl-4 space-y-3">
                              {replies.map((reply) => (
                                <div key={reply.id} className="group">
                                  <div className="flex items-start gap-2 sm:gap-3 p-2 sm:p-3 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
                                    <Avatar className="h-6 w-6 sm:h-8 sm:w-8 ring-2 ring-white dark:ring-gray-800 flex-shrink-0">
                                      <AvatarImage src={`/placeholder-user.jpg`} />
                                      <AvatarFallback className="bg-gradient-to-br from-purple-500 to-pink-600 text-white font-semibold text-xs">
                                        {reply.user.split(' ').map((n: string) => n[0]).join('')}
                                      </AvatarFallback>
                                    </Avatar>
                                    <div className="flex-1 min-w-0">
                                      <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2 mb-1 min-w-0">
                                        <span className="text-xs sm:text-sm font-medium text-gray-900 dark:text-gray-100 break-words">
                                          {reply.user}
                                        </span>
                                        <span className="text-xs text-gray-500 dark:text-gray-400 break-words">
                                          {new Date(reply.timestamp).toLocaleDateString('en-US', {
                                            month: 'short',
                                            day: 'numeric',
                                            year: 'numeric',
                                            hour: 'numeric',
                                            minute: '2-digit',
                                            hour12: true
                                          })}
                                        </span>
                                      </div>
                                      <p className="text-xs sm:text-sm text-gray-700 dark:text-gray-300 force-break leading-relaxed">
                                        {reply.message}
                                      </p>
                                      
                                      {/* Reply Actions */}
                                      <div className="flex items-center gap-2 sm:gap-3 mt-2 opacity-60 group-hover:opacity-100 transition-opacity flex-wrap">
                                        <Button 
                                          variant="ghost" 
                                          size="sm" 
                                          className="h-6 px-2 text-xs text-gray-600 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20"
                                          onClick={() => startReply(comment.id)}
                                        >
                                          <MessageSquare className="h-3 w-3 mr-1" />
                                          Reply
                                        </Button>
                                        <Button variant="ghost" size="sm" className="h-6 px-2 text-xs text-gray-600 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20">
                                          <Heart className="h-3 w-3 mr-1" />
                                          Like
                                        </Button>
                                        {reply.reactions && reply.reactions.length > 0 && (
                                          <div className="flex items-center gap-1 flex-wrap">
                                            {reply.reactions.map((reaction, idx) => (
                                              <Button key={idx} variant="ghost" size="sm" className="h-5 px-2 text-xs bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 rounded-full flex-shrink-0">
                                                <span className="truncate max-w-[50px]">{reaction.type} {reaction.user}</span>
                                              </Button>
                                            ))}
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Reply Input */}
                        {replyingTo === comment.id && (
                          <div className="ml-8 sm:ml-14 mt-3">
                            <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-3 border border-gray-200 dark:border-gray-700">
                              <div className="flex items-start gap-2 sm:gap-3">
                                <Avatar className="h-6 w-6 sm:h-8 sm:w-8 ring-2 ring-white dark:ring-gray-800 flex-shrink-0">
                                  <AvatarImage src={`/placeholder-user.jpg`} />
                                  <AvatarFallback className="bg-gradient-to-br from-blue-500 to-purple-600 text-white font-semibold text-xs">
                                    CU
                                  </AvatarFallback>
                                </Avatar>
                                <div className="flex-1 space-y-2 min-w-0">
                                  <Textarea
                                    value={replyText}
                                    onChange={(e) => setReplyText(e.target.value)}
                                    placeholder={`Reply to ${comment.user}...`}
                                    className="min-h-[60px] sm:min-h-[80px] resize-none force-break border-0 bg-white dark:bg-gray-900 shadow-sm focus:ring-2 focus:ring-blue-500 rounded-lg w-full"
                                  />
                                  <div className="flex flex-col sm:flex-row justify-end gap-2">
                                    <Button 
                                      size="sm" 
                                      variant="outline"
                                      onClick={cancelReply}
                                      className="text-gray-600 hover:text-gray-800 w-full sm:w-auto min-w-[80px]"
                                    >
                                      Cancel
                                    </Button>
                                    <Button 
                                      size="sm" 
                                      onClick={handleAddReply}
                                      disabled={!replyText.trim()}
                                      className="bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-50 w-full sm:w-auto min-w-[80px]"
                                    >
                                      <Send className="h-3 w-3 mr-1" />
                                      Reply
                                    </Button>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )
                })}
                
                {(!editingTask.comments || editingTask.comments.length === 0) && (
                  <div className="text-center py-12">
                    <div className="p-4 bg-gray-100 dark:bg-gray-800 rounded-full w-16 h-16 mx-auto mb-4 flex items-center justify-center">
                      <MessageSquare className="h-8 w-8 text-gray-400" />
                    </div>
                    <h3 className="text-lg font-medium text-gray-900 dark:text-gray-100 mb-2">No comments yet</h3>
                    <p className="text-gray-500 dark:text-gray-400 mb-4">Start the conversation by sharing your thoughts</p>
                    <Button 
                      onClick={() => document.querySelector('textarea')?.focus()}
                      className="bg-blue-600 hover:bg-blue-700 text-white"
                    >
                      <MessageSquare className="h-4 w-4 mr-2" />
                      Add first comment
                    </Button>
                  </div>
                )}
              </div>
            </div>

            {/* Subtasks */}
            {editingTask.subtasks && editingTask.subtasks.length > 0 && (
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700 dark:text-gray-300">Subtasks</Label>
                <div className="space-y-2">
                  {editingTask.subtasks.map((subtask, index) => (
                    <div key={index} className="flex items-center gap-2 p-2 bg-gray-50 dark:bg-gray-800 rounded">
                      <CheckCircle className="w-4 h-4 text-gray-400" />
                      <span className="text-sm">{subtask.title}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Activity Sidebar */}
          <div className="lg:col-span-1 space-y-4">
            <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-4">
                <Search className="w-4 h-4 text-gray-400" />
                <span className="text-sm font-medium">Activity</span>
              </div>
              
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Bell className="w-4 h-4 text-gray-400" />
                  <span className="text-xs text-gray-600">Notifications</span>
                </div>
                <div className="flex items-center gap-2">
                  <Filter className="w-4 h-4 text-gray-400" />
                  <span className="text-xs text-gray-600">Filter</span>
                </div>
              </div>

              {/* Activity Items */}
              <div className="mt-4 space-y-3">
                <div className="flex items-start gap-2">
                  <Avatar className="w-6 h-6">
                    <AvatarFallback className="text-xs">JD</AvatarFallback>
                  </Avatar>
                  <div className="flex-1">
                    <p className="text-xs text-gray-600">John Doe created this task</p>
                    <p className="text-xs text-gray-400">2 hours ago</p>
                  </div>
                  <div className="flex gap-1">
                    <button className="hover:text-red-500">
                      <Heart className="w-3 h-3" />
                    </button>
                    <button className="hover:text-yellow-500">
                      <Smile className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Comment Input */}
              <div className="mt-4 space-y-2">
              <Textarea
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                placeholder="Add a comment..."
                className="min-h-[60px] text-xs text-wrap"
              />
                <div className="flex justify-between items-center">
                  <div className="flex gap-1">
                    <button className="hover:text-red-500">
                      <Heart className="w-4 h-4" />
                    </button>
                    <button className="hover:text-yellow-500">
                      <Smile className="w-4 h-4" />
                    </button>
                  </div>
                  <Button size="sm" className="text-xs">
                    <Send className="w-3 h-3 mr-1" />
                    Send
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pt-6 border-t">
          <div className="flex items-center gap-2 flex-wrap">
            <Button 
              variant="outline" 
              size="sm"
              onClick={() => setIsEditing(!isEditing)}
              className="min-w-[80px]"
            >
              <Edit className="w-4 h-4 mr-2" />
              {isEditing ? 'Cancel Edit' : 'Edit Task'}
            </Button>
            <Button 
              variant="outline" 
              size="sm"
              className="text-red-600 border-red-600 hover:bg-red-50"
              onClick={handleDelete}
            >
              <Trash2 className="w-4 h-4 mr-2" />
              Delete
            </Button>
          </div>
          
          {isEditing && (
            <div className="flex items-center gap-2">
              <Button 
                variant="outline" 
                onClick={handleCancel}
                disabled={!hasChanges}
                className="min-w-[80px]"
              >
                Cancel
              </Button>
              <Button 
                onClick={handleSave}
                disabled={!hasChanges}
                className="bg-blue-600 hover:bg-blue-700 min-w-[120px]"
              >
                Save Changes
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
