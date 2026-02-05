'use client'

import { useState, useEffect, useMemo, useCallback } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useParams, useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { FilterModal, type FilterOption } from '@/components/ui/filter-modal'
import { SmartPagination } from '@/components/ui/smart-pagination'
import { useAuthStore } from '@/lib/stores/authStore'
import { DOCUMENT_TEMPLATES } from '@/types/project-plan'
import { 
  Calendar,
  Users,
  FileText,
  CheckSquare,
  AlertCircle,
  Star,
  Download,
  MessageSquare,
  Send,
  Code,
  List,
  Filter,
  Book,
  Sparkles,
  ChevronDown
} from 'lucide-react'

const iconMap = { FileText, Code, List, CheckSquare, Book }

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
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<'tasks' | 'documents'>('tasks')
  const [projectPlan, setProjectPlan] = useState<any>(null)
  const [projectPlanLoading, setProjectPlanLoading] = useState(false)
  const [taskView, setTaskView] = useState<'my-tasks' | 'team-tasks'>('my-tasks')
  const [newComments, setNewComments] = useState<Record<string, string>>({})
  const [isDescExpanded, setIsDescExpanded] = useState(false)
  const [expandedTasks, setExpandedTasks] = useState<Record<string, boolean>>({})
  const [commentsByTask, setCommentsByTask] = useState<Record<string, any[]>>({})
  const [commentsLoading, setCommentsLoading] = useState<Record<string, boolean>>({})
  
  // Pagination and filter states
  const [myTasksPage, setMyTasksPage] = useState(1)
  const [teamTasksPage, setTeamTasksPage] = useState(1)
  const [myTasksFilter, setMyTasksFilter] = useState<'all' | 'pending' | 'in-progress' | 'completed'>('all')
  const [teamTasksFilter, setTeamTasksFilter] = useState<'all' | 'pending' | 'in-progress' | 'completed'>('all')
  const tasksPerPage = 5
  
  // Filter modal states
  const [showMyTasksFilterModal, setShowMyTasksFilterModal] = useState(false)
  const [showTeamTasksFilterModal, setShowTeamTasksFilterModal] = useState(false)
  
  const { user } = useAuthStore()
  const queryClient = useQueryClient()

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

  const fetchProjectPlan = useCallback(async () => {
    setProjectPlanLoading(true)
    try {
      // Get access token
      let accessToken: string | null = null
      if (typeof window !== 'undefined') {
        accessToken = localStorage.getItem('accessToken') ?? 
          (() => {
            try {
              const persisted = JSON.parse(localStorage.getItem('auth-storage') || '{}')
              return persisted?.state?.accessToken || persisted?.state?.token || null
            } catch {
              return null
            }
          })()
      }

      const baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'
      const response = await fetch(`${baseUrl}/project-plans/by-teamwork/${projectId}`, {
        headers: {
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
      })

      if (response.ok) {
        const data = await response.json()
        setProjectPlan(data)
      } else if (response.status === 404) {
        // No project plan found, set to null
        setProjectPlan(null)
      }
    } catch (error) {
      console.error('Error fetching project plan:', error)
      setProjectPlan(null)
    } finally {
      setProjectPlanLoading(false)
    }
  }, [projectId])

  const fetchProjectDetails = useCallback(async () => {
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
  }, [projectId])

  useEffect(() => {
    fetchProjectDetails()
    fetchProjectPlan()
  }, [fetchProjectDetails, fetchProjectPlan])

  const fetchProjectTasks = async () => {
    const url = `/api/teamwork/projects/${projectId}/tasks`
    console.log('GET', url)
    console.time('fetchProjectTasks')
    const response = await fetch(url)
    console.timeEnd('fetchProjectTasks')
    console.log('Status:', response.status)
    if (response.ok) {
      const data = await response.json()
      console.log('Tasks response:', data)
      return data.tasks || []
    }
    return []
  }

  // Use React Query for fetching tasks
  const { data: tasks = [], isLoading: tasksLoading } = useQuery({
    queryKey: ['project-tasks', projectId],
    queryFn: fetchProjectTasks,
    enabled: !!projectId,
    staleTime: 1000 * 60 * 5,
    refetchOnWindowFocus: false,
    refetchOnMount: 'always',
    refetchOnReconnect: false,
  })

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
    
    tasks.forEach((task: any) => {
      if (task.assignee && task.assignee.id === user.id) {
        console.log('My task:', task)
        my.push(task)
      } else {
        team.push(task)
      }
    })
    
    // Filter my tasks
    const myFiltered = myTasksFilter === 'all' 
      ? my 
      : my.filter((task: any) => task.status === myTasksFilter)
    
    // Filter team tasks
    const teamFiltered = teamTasksFilter === 'all'
      ? team
      : team.filter((task: any) => task.status === teamTasksFilter)
    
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

  // Mutation for adding comments
  const addCommentMutation = useMutation({
    mutationFn: async ({ taskId, content, authorId, authorName, authorAvatar }: { taskId: string; content: string; authorId: string; authorName?: string; authorAvatar?: string }) => {
      console.log('[addComment] POST /api/teamwork/tasks', {
        taskId,
        authorId,
        authorName,
        preview: content.slice(0, 120),
      })
      const response = await fetch(`/api/teamwork/tasks/${taskId}/comments`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ content, authorId, authorName, authorAvatar }),
      })

      if (!response.ok) {
        const errorText = await response.text()
        console.error('Failed to add comment:', response.status, errorText)
        throw new Error(errorText)
      }

      const data = await response.json()
      console.log('Comment added successfully:', data)
      return data
    },
    onSuccess: () => {
      // Refetch to get the actual comment with proper author data from server
      queryClient.invalidateQueries({ 
        queryKey: ['project-tasks', projectId] 
      })
      console.log('Refreshing tasks to get updated comments')
    },
  })

  const addComment = async (taskId: string) => {
    const comment = newComments[taskId]
    if (!comment?.trim() || !user) return

    try {
      await addCommentMutation.mutateAsync({
        taskId,
        content: comment,
        authorId: user.teamworkUserId || user.id,
        authorName: user.name || 'Unknown User',
        authorAvatar: user.avatar || user.name?.[0] || 'U'
      })
      
      // Clear the input immediately for better UX
      setNewComments(prev => ({ ...prev, [taskId]: '' }))
      // Refresh comments for this task only
      loadComments(taskId)
    } catch (error) {
      console.error('Error adding comment:', error)
      alert('Error adding comment. Please try again.')
    }
  }

  const loadComments = async (taskId: string) => {
    try {
      setCommentsLoading(prev => ({ ...prev, [taskId]: true }))
      const res = await fetch(`/api/teamwork/tasks/${taskId}/comments`)
      if (res.ok) {
        const data = await res.json()
        setCommentsByTask(prev => ({ ...prev, [taskId]: data.comments || [] }))
      }
    } catch (e) {
      console.error('Failed to load comments for task', taskId, e)
    } finally {
      setCommentsLoading(prev => ({ ...prev, [taskId]: false }))
    }
  }

  const toggleTaskExpand = async (taskId: string) => {
    setExpandedTasks(prev => ({ ...prev, [taskId]: !prev[taskId] }))
    const willExpand = !expandedTasks[taskId]
    if (willExpand && !commentsByTask[taskId]) {
      await loadComments(taskId)
    }
  }

  const getProjectDocuments = () => {
    if (!projectPlan) return []

    return [...DOCUMENT_TEMPLATES]
      .filter(template => {
        // Filter out research if not generated
        if (template.type === 'research') {
          return projectPlan.research_generated || false
        }
        return true
      })
      .sort((a, b) => a.order - b.order).map(template => {
      // Map template type to API field names
      let content = ''
      let generated = false
      let approved = false

      switch (template.type) {
        case 'requirements':
          content = projectPlan.requirements || ''
          generated = projectPlan.requirements_generated || false
          approved = projectPlan.requirements_approved || false
          break
        case 'technical-architecture':
          content = projectPlan.architecture || ''
          generated = projectPlan.architecture_generated || false
          approved = projectPlan.architecture_approved || false
          break
        case 'work-breakdown':
          content = projectPlan.work_breakdown || ''
          generated = projectPlan.work_breakdown_generated || false
          approved = projectPlan.work_breakdown_approved || false
          break
        case 'research':
          content = projectPlan.research || ''
          generated = projectPlan.research_generated || false
          approved = projectPlan.research_approved || false
          break
      }

      // Determine status based on generated and approved flags
      const status = approved 
        ? 'approved' 
        : generated 
        ? 'under-review' 
        : 'not-started'

      return {
        id: template.type,
        type: template.type,
        name: template.name,
        description: template.description,
        icon: template.icon,
        status,
        content,
        createdAt: projectPlan.created_at || null,
        version: 1,
        order: template.order,
        requiredPreviousDoc: template.requiredPreviousDoc || null,
      }
    })
  }

  const getDocumentByType = (type: string) => {
    if (!projectPlan) return null
    
    let content = ''
    let generated = false
    let approved = false

    switch (type) {
      case 'requirements':
        content = projectPlan.requirements || ''
        generated = projectPlan.requirements_generated || false
        approved = projectPlan.requirements_approved || false
        break
      case 'technical-architecture':
        content = projectPlan.architecture || ''
        generated = projectPlan.architecture_generated || false
        approved = projectPlan.architecture_approved || false
        break
      case 'work-breakdown':
        content = projectPlan.work_breakdown || ''
        generated = projectPlan.work_breakdown_generated || false
        approved = projectPlan.work_breakdown_approved || false
        break
      case 'research':
        content = projectPlan.research || ''
        generated = projectPlan.research_generated || false
        approved = projectPlan.research_approved || false
        break
    }

    const status = approved 
      ? 'approved' 
      : generated 
      ? 'under-review' 
      : 'not-started'

    if (!content && !generated && !approved) return null

    return {
      type,
      status,
      content,
      version: 1,
    }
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
    const pendingCount = tasks.filter((task: any) => task.status === 'pending').length
    const inProgressCount = tasks.filter((task: any) => task.status === 'in-progress').length
    const completedCount = tasks.filter((task: any) => task.status === 'completed').length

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
          <p className="text-gray-600">The project you&apos;re looking for doesn&apos;t exist or has been removed.</p>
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
              <h1 className="text-2xl md:text-3xl font-bold text-gray-900">{project.name}</h1>
              <button className="text-gray-400 hover:text-yellow-500 transition-colors">
                <Star className={`h-7 w-7 ${project.starred ? 'fill-current text-yellow-500' : ''}`} />
              </button>
            </div>
            <div className="relative max-w-3xl">
              <p
                className={`text-gray-600 ${isDescExpanded ? 'text-sm md:text-base' : 'text-sm md:text-base'} leading-relaxed break-words`}
                style={
                  isDescExpanded
                    ? { overflowWrap: 'anywhere' }
                    : {
                        display: '-webkit-box',
                        WebkitLineClamp: 4,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                      }
                }
              >
                {project.description}
              </p>
              {/* Gradient fade removed per request */}
              {project.description && project.description.length > 160 && (
                <button
                  onClick={() => setIsDescExpanded(v => !v)}
                  className="mt-2 text-sm text-blue-600 hover:text-blue-700 focus:outline-none"
                  aria-expanded={isDescExpanded}
                >
                  {isDescExpanded ? 'Show less' : 'Show more'}
                </button>
              )}
            </div>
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
                    {myTasksPaginated.map((task: any) => (
              <Card key={task.id} className="transition-all duration-200 border border-gray-100 rounded-xl bg-white hover:shadow-md">
                <CardContent className="p-6">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center space-x-3">
                          <h3 className="font-semibold text-gray-900 text-base md:text-lg">{task.title}</h3>
                          <Badge className={`${getPriorityColor(task.priority)} font-medium px-3 py-1`}>
                            {task.priority}
                          </Badge>
                          <Badge className={`${getStatusColor(task.status)} font-medium px-3 py-1`}>
                            {task.status}
                          </Badge>
                        </div>
                        <button
                          onClick={() => toggleTaskExpand(task.id)}
                          className="inline-flex items-center gap-1 text-sm text-gray-600 hover:text-gray-800 ml-4"
                          aria-expanded={!!expandedTasks[task.id]}
                        >
                          <span>{expandedTasks[task.id] ? 'Hide details' : 'Show details'}</span>
                          <ChevronDown className={`h-4 w-4 transition-transform ${expandedTasks[task.id] ? 'rotate-180' : ''}`} />
                        </button>
                      </div>
                      <div className="flex items-center flex-wrap gap-4 text-sm">
                        <div className="flex items-center text-gray-500">
                          <Calendar className="h-4 w-4 mr-2" />
                          <span className={formatDate(task.dueDate).includes('Overdue') ? 'text-red-600 font-semibold' : formatDate(task.dueDate).includes('Today') ? 'text-orange-600 font-semibold' : 'text-gray-600'}>
                            {formatDate(task.dueDate)}
                          </span>
                        </div>
                        {task.assignee && (
                          <div className="flex items-center text-gray-500">
                            <div className="w-6 h-6 bg-blue-500 rounded-full flex items-center justify-center text-white text-xs font-medium mr-2">
                              {task.assignee.avatar}
                            </div>
                            <span>{task.assignee.name}</span>
                          </div>
                        )}
                      </div>
                    </div>
                    
                  </div>

                  {/* Expanded Details with Comments (loaded on demand) */}
                  {expandedTasks[task.id] && (
                    <div className="mt-4 pt-4 border-t border-gray-200">
                      <div className="flex items-center justify-between mb-3">
                        <h4 className="text-sm font-medium text-gray-900">Comments {commentsByTask[task.id] ? `(${commentsByTask[task.id].length})` : ''}</h4>
                        {commentsLoading[task.id] && (
                          <span className="text-xs text-gray-500">Loading…</span>
                        )}
                      </div>
                      <div className="space-y-3">
                        {(commentsByTask[task.id] || []).map((comment: any) => (
                          <div key={comment.id} className="flex space-x-3">
                            <div className="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center text-white text-xs font-medium">
                              {comment.author.avatar}
                            </div>
                            <div className="flex-1">
                              <div className="flex items-center space-x-2 mb-1">
                                <span className="text-sm font-medium text-gray-900">{comment.author.name}</span>
                                <span className="text-xs text-gray-500">
                                  {new Date(comment.timestamp).toLocaleString()}
                                </span>
                              </div>
                              <p className="text-sm text-gray-700">{comment.content}</p>
                            </div>
                          </div>
                        ))}
                        {(!commentsByTask[task.id] || commentsByTask[task.id].length === 0) && !commentsLoading[task.id] && (
                          <p className="text-sm text-gray-500">No comments yet.</p>
                        )}
                      </div>
                      {/* Add Comment Section */}
                      <div className="border-t border-gray-200 pt-4 mt-4">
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
                    {teamTasksPaginated.map((task: any) => (
              <Card key={task.id} className="transition-all duration-200 border border-gray-100 rounded-xl bg-white hover:shadow-md">
                <CardContent className="p-6">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center space-x-3">
                          <h3 className="font-semibold text-gray-900 text-base md:text-lg">{task.title}</h3>
                          <Badge className={`${getPriorityColor(task.priority)} font-medium px-3 py-1`}>
                            {task.priority}
                          </Badge>
                          <Badge className={`${getStatusColor(task.status)} font-medium px-3 py-1`}>
                            {task.status}
                          </Badge>
                        </div>
                        <button
                          onClick={() => toggleTaskExpand(task.id)}
                          className="inline-flex items-center gap-1 text-sm text-gray-600 hover:text-gray-800 ml-4"
                          aria-expanded={!!expandedTasks[task.id]}
                        >
                          <span>{expandedTasks[task.id] ? 'Hide details' : 'Show details'}</span>
                          <ChevronDown className={`h-4 w-4 transition-transform ${expandedTasks[task.id] ? 'rotate-180' : ''}`} />
                        </button>
                      </div>
                      <div className="flex items-center flex-wrap gap-4 text-sm">
                        <div className="flex items-center text-gray-500">
                          <Calendar className="h-4 w-4 mr-2" />
                          <span className={formatDate(task.dueDate).includes('Overdue') ? 'text-red-600 font-semibold' : formatDate(task.dueDate).includes('Today') ? 'text-orange-600 font-semibold' : 'text-gray-600'}>
                            {formatDate(task.dueDate)}
                          </span>
                        </div>
                        {task.assignee && (
                          <div className="flex items-center text-gray-500">
                            <div className="w-6 h-6 bg-blue-500 rounded-full flex items-center justify-center text-white text-xs font-medium mr-2">
                              {task.assignee.avatar}
                            </div>
                            <span>{task.assignee.name}</span>
                          </div>
                        )}
                      </div>
                    </div>
                    
                  </div>

                  {/* Expanded Details with Comments (loaded on demand) */}
                  {expandedTasks[task.id] && (
                    <div className="mt-4 pt-4 border-t border-gray-200">
                      <div className="flex items-center justify-between mb-3">
                        <h4 className="text-sm font-medium text-gray-900">Comments {commentsByTask[task.id] ? `(${commentsByTask[task.id].length})` : ''}</h4>
                        {commentsLoading[task.id] && (
                          <span className="text-xs text-gray-500">Loading…</span>
                        )}
                      </div>
                      <div className="space-y-3">
                        {(commentsByTask[task.id] || []).map((comment: any) => (
                          <div key={comment.id} className="flex space-x-3">
                            <div className="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center text-white text-xs font-medium">
                              {comment.author.avatar}
                            </div>
                            <div className="flex-1">
                              <div className="flex items-center space-x-2 mb-1">
                                <span className="text-sm font-medium text-gray-900">{comment.author.name}</span>
                                <span className="text-xs text-gray-500">
                                  {new Date(comment.timestamp).toLocaleString()}
                                </span>
                              </div>
                              <p className="text-sm text-gray-700">{comment.content}</p>
                            </div>
                          </div>
                        ))}
                        {(!commentsByTask[task.id] || commentsByTask[task.id].length === 0) && !commentsLoading[task.id] && (
                          <p className="text-sm text-gray-500">No comments yet.</p>
                        )}
                      </div>
                      {/* Add Comment Section */}
                      <div className="border-t border-gray-200 pt-4 mt-4">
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

          {projectPlanLoading ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            </div>
          ) : !projectPlan || getProjectDocuments().length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <FileText className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-gray-900 mb-2">No Project Documents Found</h3>
                <p className="text-gray-600 mb-4">This project doesn&apos;t have any associated project plan documents.</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {getProjectDocuments().map((doc) => {
                const Icon = iconMap[doc.icon as keyof typeof iconMap]
                const document = getDocumentByType(doc.type)
                const status = document?.status || doc.status

                const getStatusColor = (status: string) => {
                  switch (status) {
                    case 'approved': return 'bg-green-100 text-green-800'
                    case 'under-review': return 'bg-yellow-100 text-yellow-800'
                    case 'generating': return 'bg-blue-100 text-blue-800'
                    case 'rejected': return 'bg-red-100 text-red-800'
                    default: return 'bg-gray-100 text-gray-800'
                  }
                }

                return (
                  <Card
                    key={doc.id}
                    className="cursor-pointer hover:shadow-md transition-shadow"
                    onClick={() => router.push(`/workspace/document/${projectPlan?.id || projectId}/${doc.type}`)}
                  >
                    <CardHeader>
                      <div className="flex items-start space-x-3">
                        <div className="p-2 rounded-lg bg-blue-100">
                          <Icon className="h-6 w-6 text-blue-600" />
                        </div>
                        <div className="flex-1">
                          <CardTitle className="text-base">{doc.name}</CardTitle>
                          <CardDescription className="text-xs mt-1">{doc.description}</CardDescription>
                        </div>
                        <div className="ml-auto">
                          <Badge variant="secondary" className="capitalize">{status.replace('-', ' ')}</Badge>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      {!document && (
                        <div className="text-sm text-gray-500 flex items-center">
                          <Sparkles className="h-4 w-4 mr-2" />
                          Not generated yet
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          )}

          {/* Supporting Documents */}
          {projectPlan?.supporting_files && projectPlan.supporting_files.length > 0 && (
            <div className="mt-8">
              <h3 className="text-lg font-semibold mb-4">Supporting Documents</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {projectPlan.supporting_files.map((filePath: string, index: number) => {
                  const fileName = filePath.split(/[\\/]/).pop() || filePath
                  
                  // Create download URL
                  const baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'
                  const downloadUrl = `${baseUrl}/${filePath.replace(/\\/g, '/')}`
                  
                  const handleDownload = () => {
                    // Create a temporary anchor element to trigger download
                    const link = document.createElement('a')
                    link.href = downloadUrl
                    link.download = fileName
                    link.target = '_blank'
                    document.body.appendChild(link)
                    link.click()
                    document.body.removeChild(link)
                  }

                  return (
                    <Card key={index} className="hover:shadow-md transition-shadow">
                      <CardContent className="p-4">
                        <div className="flex items-center space-x-3">
                          <FileText className="h-8 w-8 text-blue-600" />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-gray-900 truncate">{fileName}</p>
                            <p className="text-xs text-gray-500">Supporting Document</p>
                          </div>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={(e) => {
                              e.stopPropagation()
                              handleDownload()
                            }}
                            className="ml-2"
                          >
                            <Download className="h-4 w-4" />
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  )
                })}
              </div>
            </div>
          )}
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


