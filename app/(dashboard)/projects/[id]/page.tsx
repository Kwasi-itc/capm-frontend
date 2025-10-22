'use client'

import { useState, useEffect, useMemo } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { FilterModal, type FilterOption } from '@/components/ui/filter-modal'
import { SmartPagination } from '@/components/ui/smart-pagination'
import { useProjectPlanStore } from '@/lib/stores/projectPlanStore'
import { useAuthStore } from '@/lib/stores/authStore'
import { DOCUMENT_TEMPLATES } from '@/types/project-plan'
import { 
  Calendar,
  Users,
  Clock,
  FileText,
  CheckSquare,
  AlertCircle,
  Star,
  Download,
  MessageSquare,
  Eye,
  Edit,
  Trash2,
  Send,
  Code,
  List,
  Filter,
  MoreHorizontal
} from 'lucide-react'

interface TaskComment {
  id: string
  content: string
  author: {
    id: string
    name: string
    avatar: string
  }
  timestamp: Date
}

interface ProjectDetails {
  id: string
  name: string
  description: string
  status: string
  startDate: string
  endDate: string
  company: string
  owner: {
    id: string
    name: string
    avatar: string
  }
  workflow: string
  tag: string
  starred: boolean
  tasks: Array<{
    id: string
    title: string
    description: string
    status: string
    assignee: {
      id: string
      name: string
      avatar: string
    } | null
    dueDate: string
    priority: string
    tags: string[]
    comments: TaskComment[]
  }>
  documents: any[]
  teamMembers: Array<{
    id: string
    name: string
    email: string
    role: string
    avatar: string
  }>
  stats?: {
    totalTasks: number
    completedTasks: number
    totalTime: number
    estimatedTime: number
  }
}

export default function ProjectDetailsPage() {
  const params = useParams()
  const router = useRouter()
  const projectId = params.id as string
  const [project, setProject] = useState<ProjectDetails | null>(null)
  const [tasks, setTasks] = useState<ProjectDetails['tasks']>([])
  const [loading, setLoading] = useState(true)
  const [tasksLoading, setTasksLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<'tasks' | 'documents'>('tasks')
  const [taskView, setTaskView] = useState<'my-tasks' | 'team-tasks'>('my-tasks')
  const [newComments, setNewComments] = useState<Record<string, string>>({})
  
  // Pagination and filter states
  const [myTasksPage, setMyTasksPage] = useState(1)
  const [teamTasksPage, setTeamTasksPage] = useState(1)
  const [myTasksFilter, setMyTasksFilter] = useState<'all' | 'pending' | 'in-progress' | 'completed'>('all')
  const [teamTasksFilter, setTeamTasksFilter] = useState<'all' | 'pending' | 'in-progress' | 'completed'>('all')
  const tasksPerPage = 5
  
  // Filter modal states
  const [showMyTasksFilterModal, setShowMyTasksFilterModal] = useState(false)
  const [showTeamTasksFilterModal, setShowTeamTasksFilterModal] = useState(false)
  
  const { plans } = useProjectPlanStore()
  const { user } = useAuthStore()

  // Helper function to format dates
  const formatDate = (dateString: string) => {
    if (!dateString || dateString === 'No due date') return 'No due date'
    try {
      const date = new Date(dateString)
      if (isNaN(date.getTime())) return 'No due date'
      
      const now = new Date()
      const diffTime = date.getTime() - now.getTime()
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
      
      // Format: "Jan 15, 2024"
      const formatted = date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric'
      })
      
      // Add relative time indicators
      if (diffDays < 0) {
        return `${formatted} (Overdue)`
      } else if (diffDays === 0) {
        return `${formatted} (Today)`
      } else if (diffDays === 1) {
        return `${formatted} (Tomorrow)`
      } else if (diffDays <= 7) {
        return `${formatted} (In ${diffDays} days)`
      }
      
      return formatted
    } catch (error) {
      return 'No due date'
    }
  }

  // Separate, filter, and paginate tasks
  const { 
    myTasks, 
    teamTasks, 
    myTasksFiltered, 
    teamTasksFiltered,
    myTasksPaginated,
    teamTasksPaginated,
    myTasksTotalPages,
    teamTasksTotalPages
  } = useMemo(() => {
    if (!tasks || !user) return { 
      myTasks: [], 
      teamTasks: [], 
      myTasksFiltered: [],
      teamTasksFiltered: [],
      myTasksPaginated: [],
      teamTasksPaginated: [],
      myTasksTotalPages: 0,
      teamTasksTotalPages: 0
    }
    
    // Separate tasks
    const my: typeof tasks = []
    const team: typeof tasks = []
    
    tasks.forEach(task => {
      if (task.assignee && task.assignee.id === user.id) {
        my.push(task)
      } else {
        team.push(task)
      }
    })
    
    // Filter my tasks
    const myFiltered = myTasksFilter === 'all' 
      ? my 
      : my.filter(task => task.status === myTasksFilter)
    
    // Filter team tasks
    const teamFiltered = teamTasksFilter === 'all'
      ? team
      : team.filter(task => task.status === teamTasksFilter)
    
    // Paginate my tasks
    const myStart = (myTasksPage - 1) * tasksPerPage
    const myEnd = myStart + tasksPerPage
    const myPaginated = myFiltered.slice(myStart, myEnd)
    const myTotal = Math.ceil(myFiltered.length / tasksPerPage)
    
    // Paginate team tasks
    const teamStart = (teamTasksPage - 1) * tasksPerPage
    const teamEnd = teamStart + tasksPerPage
    const teamPaginated = teamFiltered.slice(teamStart, teamEnd)
    const teamTotal = Math.ceil(teamFiltered.length / tasksPerPage)
    
    return { 
      myTasks: my, 
      teamTasks: team,
      myTasksFiltered: myFiltered,
      teamTasksFiltered: teamFiltered,
      myTasksPaginated: myPaginated,
      teamTasksPaginated: teamPaginated,
      myTasksTotalPages: myTotal,
      teamTasksTotalPages: teamTotal
    }
  }, [tasks, user, myTasksFilter, teamTasksFilter, myTasksPage, teamTasksPage, tasksPerPage])

  useEffect(() => {
    fetchProjectDetails()
    fetchProjectTasks()
  }, [projectId])

  const fetchProjectDetails = async () => {
    try {
      const url = `/api/teamwork/projects/${projectId}?includeComments=true&includeTeamMembers=true`
      console.log('GET', url)
      console.time('fetchProjectDetails')
      const response = await fetch(url)
      console.timeEnd('fetchProjectDetails')
      console.log('Status:', response.status)
      if (response.ok) {
        const data = await response.json()
        console.log('Project details payload:', data)
        setProject(data)
      }
    } catch (error) {
      console.error('Error fetching project details:', error)
    } finally {
      setLoading(false)
    }
  }

  const fetchProjectTasks = async () => {
    setTasksLoading(true)
    try {
      const url = `/api/teamwork/projects/${projectId}/tasks`
      console.log('GET', url)
      console.time('fetchProjectTasks')
      const response = await fetch(url)
      console.timeEnd('fetchProjectTasks')
      console.log('Status:', response.status)
      if (response.ok) {
        const data = await response.json()
        console.log('Tasks payload:', data)
        setTasks(data.tasks || [])
      }
    } catch (error) {
      console.error('Error fetching project tasks:', error)
    } finally {
      setTasksLoading(false)
    }
  }

  const addComment = async (taskId: string) => {
    const comment = newComments[taskId]
    if (!comment?.trim() || !user) return

    try {
      console.log('[addComment] POST /api/teamwork/tasks', {
        taskId,
        authorId: user.teamworkUserId || user.id,
        preview: comment.slice(0, 120),
      })
      const response = await fetch(`/api/teamwork/tasks/${taskId}/comments`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          content: comment,
          authorId: user.teamworkUserId || user.id
        }),
      })

      if (response.ok) {
        const data = await response.json()
        console.log('Comment added successfully:', data)
        
        // Clear the input immediately for better UX
        setNewComments(prev => ({ ...prev, [taskId]: '' }))
        
        // Refetch tasks to get the latest comments from Teamwork
        await fetchProjectTasks()
      } else {
        const errorText = await response.text()
        console.error('Failed to add comment:', response.status, errorText)
        alert('Failed to add comment. Please try again.')
      }
    } catch (error) {
      console.error('Error adding comment:', error)
      alert('Error adding comment. Please check the console for details.')
    }
  }

  const getProjectDocuments = () => {
    // Find the project plan that matches this project
    const projectPlan = plans.find(plan => plan.name === project?.name)
    if (!projectPlan) return []

    return [...DOCUMENT_TEMPLATES].sort((a, b) => a.order - b.order).map(template => {
      const docKey = template.type === 'requirements' ? 'requirements' :
                     template.type === 'technical-architecture' ? 'technicalArchitecture' :
                     template.type === 'work-breakdown' ? 'workBreakdown' :
                     template.type === 'research' ? 'research' : 'tasksList'
      
      const document = projectPlan.documents[docKey as keyof typeof projectPlan.documents]
      
      return {
        id: template.type,
        type: template.type,
        name: template.name,
        description: template.description,
        icon: template.icon,
        status: document?.status || 'not-started',
        content: document?.content || '',
        createdAt: document?.createdAt || null,
        version: document?.version || 0,
        order: template.order,
        requiredPreviousDoc: template.requiredPreviousDoc || null,
      }
    })
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return 'bg-green-100 text-green-800'
      case 'in-progress': return 'bg-blue-100 text-blue-800'
      case 'pending': return 'bg-yellow-100 text-yellow-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high': return 'bg-red-100 text-red-800'
      case 'medium': return 'bg-yellow-100 text-yellow-800'
      case 'low': return 'bg-green-100 text-green-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  // Helper function to get filter options
  const getFilterOptions = (tasks: typeof myTasks): FilterOption[] => {
    const allCount = tasks.length
    const pendingCount = tasks.filter(task => task.status === 'pending').length
    const inProgressCount = tasks.filter(task => task.status === 'in-progress').length
    const completedCount = tasks.filter(task => task.status === 'completed').length

    return [
      { id: 'all', label: 'All Tasks', value: 'all', count: allCount },
      { id: 'pending', label: 'Pending', value: 'pending', count: pendingCount },
      { id: 'in-progress', label: 'In Progress', value: 'in-progress', count: inProgressCount },
      { id: 'completed', label: 'Completed', value: 'completed', count: completedCount },
    ]
  }

  if (loading) {
    return (
      <div className="p-6">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/4 mb-4"></div>
          <div className="h-4 bg-gray-200 rounded w-1/2 mb-6"></div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-4">
              <div className="h-64 bg-gray-200 rounded"></div>
            </div>
            <div className="space-y-4">
              <div className="h-32 bg-gray-200 rounded"></div>
              <div className="h-48 bg-gray-200 rounded"></div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  if (!project) {
    return (
      <div className="p-6">
        <div className="text-center">
          <AlertCircle className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-gray-900 mb-2">Project not found</h2>
          <p className="text-gray-600">The project you're looking for doesn't exist or has been removed.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="p-6">
      {/* Project Header */}
      <div className="mb-8">
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center space-x-4 mb-3">
              <h1 className="text-4xl font-bold text-gray-900">{project.name}</h1>
              <button className="text-gray-400 hover:text-yellow-500 transition-colors">
                <Star className={`h-7 w-7 ${project.starred ? 'fill-current text-yellow-500' : ''}`} />
              </button>
            </div>
            <p className="text-gray-600 text-lg leading-relaxed max-w-3xl">{project.description}</p>
          </div>
          <div className="flex items-center space-x-4">
            <Badge className={`${getStatusColor(project.status)} text-sm font-medium px-4 py-2`}>
              {project.status}
            </Badge>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200 mb-8">
        <nav className="-mb-px flex space-x-8">
          {[
            { id: 'tasks', label: 'Tasks', icon: CheckSquare },
            { id: 'documents', label: 'Project Context', icon: FileText },
          ].map((tab) => {
            const Icon = tab.icon
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center py-3 px-1 border-b-2 font-medium text-sm transition-colors ${
                  activeTab === tab.id
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                <Icon className="h-5 w-5 mr-2" />
                {tab.label}
              </button>
            )
          })}
        </nav>
      </div>

      {/* Tab Content */}
      {activeTab === 'tasks' && (
        <div className="space-y-6">
          {/* Task View Tabs */}
          <div className="flex items-center justify-between">
            <div className="border-b border-gray-200">
              <nav className="-mb-px flex space-x-8">
                <button
                  onClick={() => setTaskView('my-tasks')}
                  className={`flex items-center py-3 px-1 border-b-2 font-medium text-sm transition-colors ${
                    taskView === 'my-tasks'
                      ? 'border-blue-500 text-blue-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
                >
                  <CheckSquare className="h-5 w-5 mr-2" />
                  My Tasks ({myTasks.length})
                </button>
                <button
                  onClick={() => setTaskView('team-tasks')}
                  className={`flex items-center py-3 px-1 border-b-2 font-medium text-sm transition-colors ${
                    taskView === 'team-tasks'
                      ? 'border-blue-500 text-blue-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
                >
                  <Users className="h-5 w-5 mr-2" />
                  Team Tasks ({teamTasks.length})
                </button>
              </nav>
            </div>
          </div>

          {/* My Tasks View */}
          {taskView === 'my-tasks' && (
            <>
              {tasksLoading ? (
                <Card>
                  <CardContent className="p-8 text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-3"></div>
                    <p className="text-gray-500">Loading tasks...</p>
                  </CardContent>
                </Card>
              ) : myTasks.length === 0 ? (
                <Card>
                  <CardContent className="p-8 text-center">
                    <CheckSquare className="h-12 w-12 text-gray-300 mx-auto mb-3" />
                    <p className="text-gray-500">No tasks assigned to you</p>
                  </CardContent>
                </Card>
              ) : (
                <>
                  {/* Filter Bar */}
                  <div className="flex items-center justify-between bg-gradient-to-r from-gray-50 to-gray-100 p-4 rounded-xl border border-gray-200">
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-medium text-gray-700">Filter:</span>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setShowMyTasksFilterModal(true)}
                        className="flex items-center gap-2 bg-white hover:bg-gray-50 border-gray-300"
                      >
                        <Filter className="h-4 w-4" />
                        {myTasksFilter === 'all' ? 'All Tasks' : myTasksFilter.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')}
                        <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">
                          {myTasksFiltered.length}
                        </span>
                      </Button>
                    </div>
                    <span className="text-sm text-gray-600 font-medium">
                      {myTasksFiltered.length} {myTasksFiltered.length === 1 ? 'task' : 'tasks'}
                    </span>
                  </div>

                  <div className="space-y-4">
                    {myTasksPaginated.map((task) => (
              <Card key={task.id} className="hover:shadow-lg transition-all duration-200 border-0 shadow-sm bg-white">
                <CardContent className="p-6">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center space-x-3 mb-3">
                        <h3 className="font-semibold text-gray-900 text-lg">{task.title}</h3>
                        <Badge className={`${getPriorityColor(task.priority)} font-medium px-3 py-1`}>
                          {task.priority}
                        </Badge>
                        <Badge className={`${getStatusColor(task.status)} font-medium px-3 py-1`}>
                          {task.status}
                        </Badge>
                      </div>
                      <p className="text-gray-600 mb-4 leading-relaxed">{task.description}</p>
                      <div className="flex items-center space-x-6 text-sm">
                        <div className="flex items-center text-gray-500">
                          <Calendar className="h-4 w-4 mr-2" />
                          <span className={formatDate(task.dueDate).includes('Overdue') ? 'text-red-600 font-semibold' : formatDate(task.dueDate).includes('Today') ? 'text-orange-600 font-semibold' : 'text-gray-600'}>
                            {formatDate(task.dueDate)}
                          </span>
                        </div>
                        <div className="flex items-center text-gray-500">
                          <MessageSquare className="h-4 w-4 mr-2" />
                          <span>{task.comments.length} comments</span>
                        </div>
                      </div>
                    </div>
                    {task.assignee && (
                      <div className="flex items-center space-x-3 ml-6">
                        <div className="w-10 h-10 bg-gradient-to-br from-blue-400 to-blue-600 rounded-full flex items-center justify-center text-white text-sm font-semibold shadow-md">
                          {task.assignee.avatar}
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-medium text-gray-900">{task.assignee.name}</p>
                          <p className="text-xs text-gray-500">Assignee</p>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Task Details with Comments */}
                  {(
                    <div className="mt-4 pt-4 border-t border-gray-200">
                      <div className="space-y-4">
                        {/* Comments Section */}
                        <div>
                          <h4 className="text-sm font-medium text-gray-900 mb-3">Comments</h4>
                          <div className="space-y-3">
                            {task.comments.map((comment) => (
                              <div key={comment.id} className="flex space-x-3">
                                <div className="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center text-white text-xs font-medium">
                                  {comment.author.avatar}
                                </div>
                                <div className="flex-1">
                                  <div className="flex items-center space-x-2 mb-1">
                                    <span className="text-sm font-medium text-gray-900">{comment.author.name}</span>
                                    <span className="text-xs text-gray-500">
                                      {comment.timestamp.toLocaleString()}
                                    </span>
                                  </div>
                                  <p className="text-sm text-gray-700">{comment.content}</p>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* Add Comment Section */}
                        <div className="border-t border-gray-200 pt-4">
                          <div className="flex space-x-2">
                            <Input
                              placeholder="Add a comment..."
                              value={newComments[task.id] || ''}
                              onChange={(e) => setNewComments(prev => ({ ...prev, [task.id]: e.target.value }))}
                              className="flex-1"
                            />
                            <Button 
                              size="sm" 
                              onClick={() => addComment(task.id)}
                              disabled={!newComments[task.id]?.trim()}
                            >
                              <Send className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
                  ))}
                </div>

                  {/* Pagination Controls */}
                  {myTasksTotalPages > 1 && (
                    <div className="mt-8">
                      <SmartPagination
                        currentPage={myTasksPage}
                        totalPages={myTasksTotalPages}
                        onPageChange={(page) => {
                          setMyTasksPage(page)
                          // Scroll to top of tasks list
                          window.scrollTo({ top: 0, behavior: 'smooth' })
                        }}
                        className="mb-4"
                      />
                      <div className="text-center text-sm text-gray-500">
                        Showing {((myTasksPage - 1) * tasksPerPage) + 1} to {Math.min(myTasksPage * tasksPerPage, myTasksFiltered.length)} of {myTasksFiltered.length} tasks
                      </div>
                    </div>
                  )}
                </>
              )}
            </>
          )}

          {/* Team Tasks View */}
          {taskView === 'team-tasks' && (
            <>
              {tasksLoading ? (
                <Card>
                  <CardContent className="p-8 text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-3"></div>
                    <p className="text-gray-500">Loading tasks...</p>
                  </CardContent>
                </Card>
              ) : teamTasks.length === 0 ? (
                <Card>
                  <CardContent className="p-8 text-center">
                    <Users className="h-12 w-12 text-gray-300 mx-auto mb-3" />
                    <p className="text-gray-500">No tasks assigned to team members</p>
                  </CardContent>
                </Card>
              ) : (
                <>
                  {/* Filter Bar */}
                  <div className="flex items-center justify-between bg-gradient-to-r from-gray-50 to-gray-100 p-4 rounded-xl border border-gray-200">
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-medium text-gray-700">Filter:</span>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setShowTeamTasksFilterModal(true)}
                        className="flex items-center gap-2 bg-white hover:bg-gray-50 border-gray-300"
                      >
                        <Filter className="h-4 w-4" />
                        {teamTasksFilter === 'all' ? 'All Tasks' : teamTasksFilter.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')}
                        <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">
                          {teamTasksFiltered.length}
                        </span>
                      </Button>
                    </div>
                    <span className="text-sm text-gray-600 font-medium">
                      {teamTasksFiltered.length} {teamTasksFiltered.length === 1 ? 'task' : 'tasks'}
                    </span>
                  </div>

                  <div className="space-y-4">
                    {teamTasksPaginated.map((task) => (
              <Card key={task.id} className="hover:shadow-lg transition-all duration-200 border-0 shadow-sm bg-white">
                <CardContent className="p-6">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center space-x-3 mb-3">
                        <h3 className="font-semibold text-gray-900 text-lg">{task.title}</h3>
                        <Badge className={`${getPriorityColor(task.priority)} font-medium px-3 py-1`}>
                          {task.priority}
                        </Badge>
                        <Badge className={`${getStatusColor(task.status)} font-medium px-3 py-1`}>
                          {task.status}
                        </Badge>
                      </div>
                      <p className="text-gray-600 mb-4 leading-relaxed">{task.description}</p>
                      <div className="flex items-center space-x-6 text-sm">
                        <div className="flex items-center text-gray-500">
                          <Calendar className="h-4 w-4 mr-2" />
                          <span className={formatDate(task.dueDate).includes('Overdue') ? 'text-red-600 font-semibold' : formatDate(task.dueDate).includes('Today') ? 'text-orange-600 font-semibold' : 'text-gray-600'}>
                            {formatDate(task.dueDate)}
                          </span>
                        </div>
                        <div className="flex items-center text-gray-500">
                          <MessageSquare className="h-4 w-4 mr-2" />
                          <span>{task.comments.length} comments</span>
                        </div>
                      </div>
                    </div>
                    {task.assignee && (
                      <div className="flex items-center space-x-3 ml-6">
                        <div className="w-10 h-10 bg-gradient-to-br from-blue-400 to-blue-600 rounded-full flex items-center justify-center text-white text-sm font-semibold shadow-md">
                          {task.assignee.avatar}
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-medium text-gray-900">{task.assignee.name}</p>
                          <p className="text-xs text-gray-500">Assignee</p>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Task Details with Comments */}
                  {(
                    <div className="mt-4 pt-4 border-t border-gray-200">
                      <div className="space-y-4">
                        {/* Comments Section */}
                        <div>
                          <h4 className="text-sm font-medium text-gray-900 mb-3">Comments</h4>
                          <div className="space-y-3">
                            {task.comments.map((comment) => (
                              <div key={comment.id} className="flex space-x-3">
                                <div className="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center text-white text-xs font-medium">
                                  {comment.author.avatar}
                                </div>
                                <div className="flex-1">
                                  <div className="flex items-center space-x-2 mb-1">
                                    <span className="text-sm font-medium text-gray-900">{comment.author.name}</span>
                                    <span className="text-xs text-gray-500">
                                      {comment.timestamp.toLocaleString()}
                                    </span>
                                  </div>
                                  <p className="text-sm text-gray-700">{comment.content}</p>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* Add Comment Section */}
                        <div className="border-t border-gray-200 pt-4">
                          <div className="flex space-x-2">
                            <Input
                              placeholder="Add a comment..."
                              value={newComments[task.id] || ''}
                              onChange={(e) => setNewComments(prev => ({ ...prev, [task.id]: e.target.value }))}
                              className="flex-1"
                            />
                            <Button 
                              size="sm" 
                              onClick={() => addComment(task.id)}
                              disabled={!newComments[task.id]?.trim()}
                            >
                              <Send className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
                  ))}
                </div>

                  {/* Pagination Controls */}
                  {teamTasksTotalPages > 1 && (
                    <div className="mt-8">
                      <SmartPagination
                        currentPage={teamTasksPage}
                        totalPages={teamTasksTotalPages}
                        onPageChange={(page) => {
                          setTeamTasksPage(page)
                          // Scroll to top of tasks list
                          window.scrollTo({ top: 0, behavior: 'smooth' })
                        }}
                        className="mb-4"
                      />
                      <div className="text-center text-sm text-gray-500">
                        Showing {((teamTasksPage - 1) * tasksPerPage) + 1} to {Math.min(teamTasksPage * tasksPerPage, teamTasksFiltered.length)} of {teamTasksFiltered.length} tasks
                      </div>
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </div>
      )}

      {activeTab === 'documents' && (
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <h2 className="text-xl font-semibold">Project Context</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {getProjectDocuments().map((doc) => {
              const getStatusColor = (status: string) => {
                switch (status) {
                  case 'approved': return 'bg-green-100 text-green-800'
                  case 'under-review': return 'bg-yellow-100 text-yellow-800'
                  case 'generating': return 'bg-blue-100 text-blue-800'
                  case 'rejected': return 'bg-red-100 text-red-800'
                  default: return 'bg-gray-100 text-gray-800'
                }
              }

              const getIcon = (iconName: string) => {
                switch (iconName) {
                  case 'FileText': return <FileText className="h-6 w-6 text-blue-600" />
                  case 'Code': return <Code className="h-6 w-6 text-green-600" />
                  case 'List': return <List className="h-6 w-6 text-purple-600" />
                  case 'CheckSquare': return <CheckSquare className="h-6 w-6 text-orange-600" />
                  case 'Book': return <FileText className="h-6 w-6 text-indigo-600" />
                  default: return <FileText className="h-6 w-6 text-gray-600" />
                }
              }

              return (
                <Card key={doc.id} className="hover:shadow-md transition-shadow">
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div className="flex items-center space-x-3">
                        {getIcon(doc.icon)}
                        <div>
                          <CardTitle className="text-lg">{doc.name}</CardTitle>
                          <CardDescription>{doc.description}</CardDescription>
                          {doc.order && (
                            <p className="text-xs text-gray-500 mt-1">
                              Step {doc.order}
                              {doc.requiredPreviousDoc ? ' • Requires previous document approval' : ''}
                            </p>
                          )}
                      </div>
                    </div>
                      <Badge className={getStatusColor(doc.status)}>
                        {doc.status.replace('-', ' ')}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      <div className="flex items-center justify-between text-sm text-gray-600">
                        <span>Version: {doc.version}</span>
                        {doc.createdAt && (
                          <span>Created {new Date(doc.createdAt).toLocaleDateString()}</span>
                        )}
                      </div>
                      
                      {doc.status === 'not-started' ? (
                        <div className="text-center py-4">
                          <p className="text-gray-500 mb-3">Not generated yet</p>
                          <Button 
                            size="sm" 
                            onClick={() => router.push('/workspace')}
                            variant="outline"
                          >
                            Create in Workspace
                          </Button>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <div className="flex space-x-2">
                            <Button 
                              size="sm" 
                              variant="outline"
                              onClick={() => router.push(`/workspace/document/${projectId}/${doc.type}`)}
                            >
                              <Eye className="h-4 w-4 mr-2" />
                              View
                            </Button>
                            {doc.status === 'under-review' && (
                              <Button size="sm" variant="outline">
                                <Edit className="h-4 w-4 mr-2" />
                                Review
                              </Button>
                            )}
                          </div>
                          {doc.content && (
                            <div className="text-xs text-gray-500">
                              {doc.content.length > 100 
                                ? `${doc.content.substring(0, 100)}...` 
                                : doc.content
                              }
            </div>
          )}
        </div>
      )}
                  </div>
                </CardContent>
              </Card>
              )
            })}
          </div>
        </div>
      )}

      {/* Filter Modals */}
      <FilterModal
        isOpen={showMyTasksFilterModal}
        onClose={() => setShowMyTasksFilterModal(false)}
        options={getFilterOptions(myTasks)}
        selectedFilter={myTasksFilter}
        onFilterChange={(filter) => {
          setMyTasksFilter(filter as any)
          setMyTasksPage(1) // Reset to first page
        }}
        title="Filter My Tasks"
      />

      <FilterModal
        isOpen={showTeamTasksFilterModal}
        onClose={() => setShowTeamTasksFilterModal(false)}
        options={getFilterOptions(teamTasks)}
        selectedFilter={teamTasksFilter}
        onFilterChange={(filter) => {
          setTeamTasksFilter(filter as any)
          setTeamTasksPage(1) // Reset to first page
        }}
        title="Filter Team Tasks"
      />
    </div>
  )
}


