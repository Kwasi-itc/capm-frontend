'use client'

import { useState, useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { useProjectPlanStore } from '@/lib/stores/projectPlanStore'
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
  Plus,
  MessageSquare,
  Eye,
  Edit,
  Trash2,
  Send,
  ChevronDown,
  ChevronRight,
  Code,
  List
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
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<'overview' | 'tasks' | 'documents' | 'team'>('overview')
  const [expandedTasks, setExpandedTasks] = useState<Set<string>>(new Set())
  const [newComments, setNewComments] = useState<Record<string, string>>({})
  
  const { plans } = useProjectPlanStore()

  useEffect(() => {
    fetchProjectDetails()
  }, [projectId])

  const fetchProjectDetails = async () => {
    try {
      const response = await fetch(`/api/teamwork/projects/${projectId}?includeComments=true&includeTeamMembers=true`)
      if (response.ok) {
        const data = await response.json()
        setProject(data)
      }
    } catch (error) {
      console.error('Error fetching project details:', error)
    } finally {
      setLoading(false)
    }
  }

  const toggleTaskExpansion = (taskId: string) => {
    const newExpanded = new Set(expandedTasks)
    if (newExpanded.has(taskId)) {
      newExpanded.delete(taskId)
    } else {
      newExpanded.add(taskId)
    }
    setExpandedTasks(newExpanded)
  }

  const addComment = async (taskId: string) => {
    const comment = newComments[taskId]
    if (!comment?.trim()) return

    try {
      const response = await fetch(`/api/teamwork/tasks/${taskId}/comments`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          content: comment,
          authorId: 'current-user' // In a real app, this would come from auth context
        }),
      })

      if (response.ok) {
        const data = await response.json()
        const newComment = data.comment

        setProject(prev => {
          if (!prev) return prev
          return {
            ...prev,
            tasks: prev.tasks.map(task => 
              task.id === taskId 
                ? { ...task, comments: [...task.comments, newComment] }
                : task
            )
          }
        })

        setNewComments(prev => ({ ...prev, [taskId]: '' }))
      } else {
        console.error('Failed to add comment')
      }
    } catch (error) {
      console.error('Error adding comment:', error)
    }
  }

  const getProjectDocuments = () => {
    // Find the project plan that matches this project
    const projectPlan = plans.find(plan => plan.name === project?.name)
    if (!projectPlan) return []

    return DOCUMENT_TEMPLATES.map(template => {
      const docKey = template.type === 'requirements' ? 'requirements' :
                     template.type === 'technical-architecture' ? 'technicalArchitecture' :
                     template.type === 'work-breakdown' ? 'workBreakdown' : 'tasksList'
      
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
        version: document?.version || 0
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
      <div className="mb-6">
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center space-x-3 mb-2">
              <h1 className="text-3xl font-bold text-gray-900">{project.name}</h1>
              <button className="text-gray-400 hover:text-yellow-500 transition-colors">
                <Star className={`h-6 w-6 ${project.starred ? 'fill-current text-yellow-500' : ''}`} />
              </button>
            </div>
            <p className="text-gray-600 text-lg">{project.description}</p>
          </div>
          <div className="flex items-center space-x-3">
            <Badge className={getStatusColor(project.status)}>
              {project.status}
            </Badge>
            <Button variant="outline">
              <Download className="h-4 w-4 mr-2" />
              Export
            </Button>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200 mb-6">
        <nav className="-mb-px flex space-x-8">
          {[
            { id: 'overview', label: 'Overview', icon: FileText },
            { id: 'tasks', label: 'Tasks', icon: CheckSquare },
            { id: 'documents', label: 'Documents', icon: FileText },
            { id: 'team', label: 'Team', icon: Users },
          ].map((tab) => {
            const Icon = tab.icon
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center py-2 px-1 border-b-2 font-medium text-sm ${
                  activeTab === tab.id
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                <Icon className="h-4 w-4 mr-2" />
                {tab.label}
              </button>
            )
          })}
        </nav>
      </div>

      {/* Tab Content */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Project Info */}
          <div className="lg:col-span-2">
            <Card>
              <CardHeader>
                <CardTitle>Project Information</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-gray-500">Company</label>
                    <p className="text-gray-900">{project.company}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-500">Workflow</label>
                    <p className="text-gray-900">{project.workflow}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-500">Start Date</label>
                    <p className="text-gray-900">{project.startDate}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-500">End Date</label>
                    <p className="text-gray-900">{project.endDate}</p>
                  </div>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-500">Tags</label>
                  <div className="mt-1">
                    <Badge variant="secondary">{project.tag}</Badge>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Quick Stats */}
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Quick Stats</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-600">Total Tasks</span>
                    <span className="font-semibold">{project.stats?.totalTasks || project.tasks.length}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-600">Completed</span>
                    <span className="font-semibold text-green-600">
                      {project.stats?.completedTasks || project.tasks.filter(t => t.status === 'completed').length}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-600">Team Members</span>
                    <span className="font-semibold">{project.teamMembers.length}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-600">Documents</span>
                    <span className="font-semibold">{getProjectDocuments().length}</span>
                  </div>
                  {project.stats && (
                    <>
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-gray-600">Total Time</span>
                        <span className="font-semibold">{project.stats.totalTime}h</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-gray-600">Estimated Time</span>
                        <span className="font-semibold">{project.stats.estimatedTime}h</span>
                      </div>
                    </>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Project Owner</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 bg-blue-500 rounded-full flex items-center justify-center text-white font-medium">
                    {project.owner.avatar}
                  </div>
                  <div>
                    <p className="font-medium">{project.owner.name}</p>
                    <p className="text-sm text-gray-600">Project Owner</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {activeTab === 'tasks' && (
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <h2 className="text-xl font-semibold">Tasks</h2>
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              Add Task
            </Button>
          </div>

          <div className="space-y-4">
            {project.tasks.map((task) => (
              <Card key={task.id}>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center space-x-2 mb-2">
                        <h3 className="font-medium text-gray-900">{task.title}</h3>
                        <button
                          onClick={() => toggleTaskExpansion(task.id)}
                          className="text-gray-400 hover:text-gray-600"
                        >
                          {expandedTasks.has(task.id) ? 
                            <ChevronDown className="h-4 w-4" /> : 
                            <ChevronRight className="h-4 w-4" />
                          }
                        </button>
                        <Badge className={getPriorityColor(task.priority)}>
                          {task.priority}
                        </Badge>
                        <Badge className={getStatusColor(task.status)}>
                          {task.status}
                        </Badge>
                      </div>
                      <p className="text-sm text-gray-600 mb-3">{task.description}</p>
                      <div className="flex items-center space-x-4 text-sm text-gray-500">
                        <div className="flex items-center">
                          <Calendar className="h-4 w-4 mr-1" />
                          {task.dueDate}
                        </div>
                        <div className="flex items-center">
                          <MessageSquare className="h-4 w-4 mr-1" />
                          {task.comments.length} comments
                        </div>
                      </div>
                    </div>
                    {task.assignee && (
                      <div className="flex items-center space-x-2 ml-4">
                        <div className="w-8 h-8 bg-green-500 rounded-full flex items-center justify-center text-white text-xs font-medium">
                          {task.assignee.avatar}
                        </div>
                        <span className="text-sm text-gray-600">{task.assignee.name}</span>
                      </div>
                    )}
                  </div>

                  {/* Expanded Task Details with Comments */}
                  {expandedTasks.has(task.id) && (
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
        </div>
      )}

      {activeTab === 'documents' && (
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <h2 className="text-xl font-semibold">Project Documents</h2>
            <Button onClick={() => router.push('/workspace')}>
              <Plus className="h-4 w-4 mr-2" />
              Create Document
            </Button>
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
                          <p className="text-gray-500 mb-3">Document not created yet</p>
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

      {activeTab === 'team' && (
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <h2 className="text-xl font-semibold">Team Members</h2>
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              Invite Member
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {project.teamMembers.map((member) => (
              <Card key={member.id}>
                <CardContent className="p-4">
                  <div className="flex items-center space-x-3">
                    <div className="w-12 h-12 bg-blue-500 rounded-full flex items-center justify-center text-white font-medium">
                      {member.avatar}
                    </div>
                    <div className="flex-1">
                      <h3 className="font-medium text-gray-900">{member.name}</h3>
                      <p className="text-sm text-gray-600">{member.role}</p>
                      <p className="text-xs text-gray-500">{member.email}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}


