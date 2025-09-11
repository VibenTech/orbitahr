"use client"

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Calendar, Plus } from "lucide-react"

interface Task {
  id: string
  title: string
  status: string
  priority: string
  assignee: string
  dueDate: string
}

interface ProjectData {
  tasks: Task[]
}

interface CalendarTabProps {
  projectData: ProjectData
}

export function CalendarTab({ projectData }: CalendarTabProps) {
  const getStatusColor = (status: string) => {
    switch (status) {
      case "completed": return "bg-green-100 text-green-800 border-green-200"
      case "in-progress": return "bg-blue-100 text-blue-800 border-blue-200"
      case "pending": return "bg-yellow-100 text-yellow-800 border-yellow-200"
      case "overdue": return "bg-red-100 text-red-800 border-red-200"
      default: return "bg-gray-100 text-gray-800 border-gray-200"
    }
  }

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "high": return "bg-red-100 text-red-800 border-red-200"
      case "medium": return "bg-yellow-100 text-yellow-800 border-yellow-200"
      case "low": return "bg-green-100 text-green-800 border-green-200"
      default: return "bg-gray-100 text-gray-800 border-gray-200"
    }
  }

  return (
    <div className="space-y-6">      
      <Card>
        <CardHeader className="pb-4">
          <div className="flex flex-col space-y-3 sm:flex-row sm:items-center sm:justify-between sm:space-y-0">
            <div className="min-w-0 flex-1">
              <CardTitle className="text-xl sm:text-2xl">Task Deadlines & Milestones</CardTitle>
              <CardDescription className="text-sm sm:text-base mt-1">
                View all project tasks and important dates
              </CardDescription>
            </div>
            <Button className="w-fit self-start sm:self-center">
              <Plus className="w-4 h-4 mr-2" />
              Add Task
            </Button>
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="space-y-3">
            {projectData.tasks.map((task) => (
              <div key={task.id} className="flex flex-col sm:flex-row sm:items-center sm:justify-between p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center flex-shrink-0">
                    <Calendar className="w-5 h-5 text-blue-600" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h4 className="font-medium text-sm sm:text-base truncate">{task.title}</h4>
                    <p className="text-xs sm:text-sm text-gray-600 mt-1">Due: {task.dueDate}</p>
                  </div>
                </div>
                <div className="flex items-center justify-between sm:justify-end gap-2 mt-3 sm:mt-0">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className={`text-xs sm:text-sm ${getStatusColor(task.status)}`}>
                      {task.status}
                    </Badge>
                    <Badge variant="outline" className={`text-xs sm:text-sm ${getPriorityColor(task.priority)}`}>
                      {task.priority}
                    </Badge>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
