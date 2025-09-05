# Project Management System

A comprehensive project management solution similar to ClickUp, built with Next.js and modern UI components.

## Features

### 🏢 Spaces (Workspaces)
- Create and manage multiple workspaces
- Color-coded spaces for easy identification
- Space statistics and member management
- Star important spaces for quick access

### 📋 Projects
- Create projects within spaces
- Set project priorities (High, Medium, Low)
- Assign team members
- Track progress and deadlines
- Add tags and descriptions

### 📝 Tasks
- Create tasks with detailed information
- Assign to team members
- Set priorities and due dates
- Add story points for agile development
- Tag tasks for categorization

### 🎯 Multiple Views

#### Kanban Board
- Drag and drop tasks between columns
- Visual workflow management
- Column-based organization (Backlog, Planning, In Progress, Testing, Completed)
- Real-time task status updates

#### List View
- Comprehensive task listing
- Advanced filtering and sorting
- Bulk task operations
- Detailed task information display

#### Overview
- Project statistics and progress
- Team member information
- Recent activity feed
- Quick project insights

### 🔍 Search and Filtering
- Global search across spaces, projects, and tasks
- Filter by status, priority, assignee
- Sort by due date, priority, story points
- Real-time search results

### 👥 Team Collaboration
- Assign tasks to team members
- Track time spent and remaining
- Monitor individual and team progress
- Role-based access control

## File Structure

```
frontend/app/projects/
├── page.tsx                    # Main projects overview
├── layout.tsx                  # Projects layout wrapper
├── [id]/                      # Individual project pages
│   └── page.tsx              # Project detail view
└── spaces/[id]/              # Space-specific pages
    ├── page.tsx              # Space overview
    ├── kanban/               # Kanban board view
    │   └── page.tsx
    └── list/                 # List view
        └── page.tsx
```

## Usage

### Creating a Space
1. Navigate to `/projects`
2. Click "New Space" button
3. Enter space name, description, and choose color
4. Click "Create Space"

### Creating a Project
1. From the projects page or within a space
2. Click "New Project" button
3. Fill in project details (name, description, due date, priority)
4. Select the space to create it in
5. Click "Create Project"

### Creating Tasks
1. Within a project or space
2. Click "New Task" button
3. Enter task details (title, description, assignee, priority)
4. Set due date and story points
5. Choose the appropriate column/status
6. Click "Create Task"

### Managing Tasks
- **Kanban View**: Drag and drop tasks between columns
- **List View**: Use filters and search to find specific tasks
- **Bulk Operations**: Select multiple tasks for batch actions
- **Task Details**: Click on tasks to view/edit details

## Navigation

The project management system is accessible through:
- Main navigation: `/projects`
- Dashboard: Available for admin, manager, and employee roles
- Direct links to spaces: `/projects/spaces/[id]`
- Project details: `/projects/[id]`

## Technologies Used

- **Frontend**: Next.js 14 with App Router
- **UI Components**: Shadcn/ui components
- **Styling**: Tailwind CSS
- **Icons**: Lucide React
- **State Management**: React hooks and context
- **TypeScript**: Full type safety

## Future Enhancements

- [ ] Real-time collaboration with WebSockets
- [ ] File attachments and document management
- [ ] Time tracking and reporting
- [ ] Calendar integration
- [ ] Mobile app support
- [ ] Advanced analytics and reporting
- [ ] Integration with external tools (GitHub, Slack, etc.)
- [ ] Custom workflows and automation
- [ ] Team chat and communication features

## Getting Started

1. Ensure all dependencies are installed
2. Navigate to the projects section in the dashboard
3. Start by creating your first space
4. Add projects and tasks to organize your work
5. Use different views to manage your workflow effectively

The system is designed to be intuitive and follows modern UX patterns, making it easy for teams to adopt and use effectively.
