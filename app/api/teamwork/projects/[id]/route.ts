import { NextRequest, NextResponse } from 'next/server'

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const projectId = params.id
    const { searchParams } = new URL(request.url)
    const includeComments = searchParams.get('includeComments') === 'true'
    const includeTeamMembers = searchParams.get('includeTeamMembers') === 'true'

    // Get Teamwork API credentials
    const teamworkUrl = process.env.NEXT_PUBLIC_TEAMWORK_API_URL
    const apiKey = process.env.TEAMWORK_API_KEY

    if (!teamworkUrl || !apiKey) {
      // Return mock data if credentials not configured
      return NextResponse.json(getMockProjectDetails(projectId))
    }

    // Build API URLs with proper V3 endpoints and parameters
    const projectUrl = `${teamworkUrl}/projects/api/v3/projects/${projectId}.json`
    const tasksUrl = `${teamworkUrl}/projects/api/v3/projects/${projectId}/tasks.json`
    const teamUrl = `${teamworkUrl}/projects/api/v3/projects/${projectId}/people.json`

    // Add query parameters for enhanced data
    const projectParams = new URLSearchParams({
      'include': 'companies,projectOwners,projectCategories,tags,users,createdBy',
      'includeProjectUserInfo': 'true',
      'includeCounts': 'true',
      'includeStats': 'true'
    })

    const tasksParams = new URLSearchParams({
      'include': 'assignees,comments,tags,subtasks',
      'pageSize': '100',
      'orderBy': 'duedate',
      'orderMode': 'asc'
    })

    const teamParams = new URLSearchParams({
      'include': 'users',
      'pageSize': '50'
    })

    // Fetch data from Teamwork V3 API
    const [projectResponse, tasksResponse, teamResponse] = await Promise.all([
      fetch(`${projectUrl}?${projectParams}`, {
        headers: {
          'Authorization': `Basic ${Buffer.from(`${apiKey}:password`).toString('base64')}`,
          'Content-Type': 'application/json',
        },
      }),
      fetch(`${tasksUrl}?${tasksParams}`, {
        headers: {
          'Authorization': `Basic ${Buffer.from(`${apiKey}:password`).toString('base64')}`,
          'Content-Type': 'application/json',
        },
      }),
      includeTeamMembers ? fetch(`${teamUrl}?${teamParams}`, {
        headers: {
          'Authorization': `Basic ${Buffer.from(`${apiKey}:password`).toString('base64')}`,
          'Content-Type': 'application/json',
        },
      }) : Promise.resolve({ ok: false })
    ])

    if (!projectResponse.ok) {
      throw new Error(`Teamwork API error: ${projectResponse.status}`)
    }

    const projectData = await projectResponse.json()
    const tasksData = tasksResponse.ok ? await (tasksResponse as Response).json() : { todoItems: [] }
    const teamData = teamResponse.ok ? await (teamResponse as Response).json() : { people: [] }

    // Transform data to our format using V3 API structure
    const project = {
      id: projectData.project.id,
      name: projectData.project.name,
      description: projectData.project.description || '',
      status: projectData.project.status,
      startDate: projectData.project.startDate,
      endDate: projectData.project.endDate,
      company: projectData.included?.companies?.[projectData.project.company?.id]?.name || 'Unknown',
      owner: {
        id: projectData.project.createdBy?.id,
        name: `${projectData.included?.users?.[projectData.project.createdBy?.id]?.firstName || ''} ${projectData.included?.users?.[projectData.project.createdBy?.id]?.lastName || ''}`.trim(),
        avatar: `${projectData.included?.users?.[projectData.project.createdBy?.id]?.firstName?.[0] || ''}${projectData.included?.users?.[projectData.project.createdBy?.id]?.lastName?.[0] || ''}`,
      },
      workflow: projectData.included?.projectCategories?.[projectData.project.category?.id]?.name || 'General',
      tag: projectData.project.tags?.length > 0 ? projectData.project.tags[0] : 'Project',
      starred: projectData.project.isStarred || false,
      tasks: await transformTasks(tasksData, includeComments, teamworkUrl, apiKey),
      documents: [], // Will be populated from our workspace
      teamMembers: transformTeamMembers(teamData),
      stats: {
        totalTasks: projectData.project.taskCount || 0,
        completedTasks: projectData.project.completedTaskCount || 0,
        totalTime: projectData.project.totalTime || 0,
        estimatedTime: projectData.project.estimatedTime || 0,
      }
    }

    return NextResponse.json(project)

  } catch (error) {
    console.error('Error fetching project details from Teamwork:', error)
    
    // Return mock data on error
    return NextResponse.json(getMockProjectDetails(params.id))
  }
}

// Helper function to transform tasks with comments
async function transformTasks(tasksData: any, includeComments: boolean, teamworkUrl: string, apiKey: string) {
  if (!tasksData.todoItems || !Array.isArray(tasksData.todoItems)) {
    console.log('No todoItems found in tasks data:', tasksData)
    return []
  }

  console.log(`Transforming ${tasksData.todoItems.length} tasks, includeComments: ${includeComments}`)

  const tasks = await Promise.all(tasksData.todoItems.map(async (task: any) => {
    try {
      const transformedTask = {
        id: task.id?.toString() || `task-${Date.now()}`,
        title: task.content || task.title || 'Untitled Task',
        description: task.description || '',
        status: mapTaskStatus(task),
        assignee: mapAssignee(task.assignees),
        dueDate: task.dueDate || task.dueDateTime || '',
        priority: mapPriority(task.priority),
        tags: mapTags(task.tags),
        comments: includeComments ? await fetchTaskComments(task.id, teamworkUrl, apiKey) : []
      }
      
      console.log(`Transformed task ${transformedTask.id}:`, {
        title: transformedTask.title,
        status: transformedTask.status,
        assignee: transformedTask.assignee?.name,
        commentsCount: transformedTask.comments.length
      })
      
      return transformedTask
    } catch (error) {
      console.error(`Error transforming task ${task.id}:`, error)
      return {
        id: task.id?.toString() || `task-${Date.now()}`,
        title: task.content || 'Error loading task',
        description: '',
        status: 'pending',
        assignee: null,
        dueDate: '',
        priority: 'normal',
        tags: [],
        comments: []
      }
    }
  }))

  return tasks
}

// Helper function to fetch comments for a task
async function fetchTaskComments(taskId: string, teamworkUrl: string, apiKey: string) {
  try {
    const commentsUrl = `${teamworkUrl}/tasks/${taskId}/comments.json`
    console.log(`Fetching comments for task ${taskId} from: ${commentsUrl}`)
    
    const response = await fetch(commentsUrl, {
      headers: {
        'Authorization': `Basic ${Buffer.from(`${apiKey}:password`).toString('base64')}`,
        'Content-Type': 'application/json',
      },
    })

    if (!response.ok) {
      console.log(`Comments API returned ${response.status} for task ${taskId}`)
      return []
    }

    const commentsData = await response.json()
    console.log(`Found ${commentsData.comments?.length || 0} comments for task ${taskId}`)
    
    return commentsData.comments?.map((comment: any) => ({
      id: comment.id?.toString() || `comment-${Date.now()}`,
      content: comment.body || comment.content || '',
      author: {
        id: comment.authorId?.toString() || comment.author?.id?.toString() || 'unknown',
        name: `${comment.authorFirstname || comment.author?.firstName || ''} ${comment.authorLastname || comment.author?.lastName || ''}`.trim() || 'Unknown',
        avatar: `${comment.authorFirstname?.[0] || comment.author?.firstName?.[0] || ''}${comment.authorLastname?.[0] || comment.author?.lastName?.[0] || ''}` || 'U'
      },
      timestamp: new Date(comment.datetime || comment.createdAt || comment.dateCreated || Date.now())
    })) || []
  } catch (error) {
    console.error(`Error fetching task comments for task ${taskId}:`, error)
    return []
  }
}

// Helper function to transform team members
function transformTeamMembers(teamData: any) {
  if (!teamData.people) return []

  return teamData.people.map((member: any) => ({
    id: member.id,
    name: `${member.firstName} ${member.lastName}`,
    email: member.email,
    role: member.projectRole || 'Member',
    avatar: `${member.firstName?.[0] || ''}${member.lastName?.[0] || ''}`,
  }))
}

// Helper function to map task status
function mapTaskStatus(task: any): string {
  if (task.completed === true || task.completed === 'true') return 'completed'
  if (task.status === 'in-progress' || task.status === 'inprogress') return 'in-progress'
  if (task.status === 'pending' || task.status === 'new') return 'pending'
  if (task.status === 'completed') return 'completed'
  return 'pending'
}

// Helper function to map assignee
function mapAssignee(assignees: any): any {
  if (!assignees || !Array.isArray(assignees) || assignees.length === 0) return null
  
  const assignee = assignees[0]
  return {
    id: assignee.id?.toString() || '',
    name: `${assignee.firstName || ''} ${assignee.lastName || ''}`.trim() || 'Unknown',
    avatar: `${assignee.firstName?.[0] || ''}${assignee.lastName?.[0] || ''}` || 'U'
  }
}

// Helper function to map tags
function mapTags(tags: any): string[] {
  if (!tags) return []
  if (Array.isArray(tags)) {
    return tags.map(tag => typeof tag === 'string' ? tag : tag.name || tag.content || '').filter(Boolean)
  }
  if (typeof tags === 'string') {
    return tags.split(',').map(tag => tag.trim()).filter(Boolean)
  }
  return []
}

// Helper function to map priority values
function mapPriority(priority: string) {
  switch (priority?.toLowerCase()) {
    case 'high': return 'high'
    case 'medium': return 'medium'
    case 'low': return 'low'
    default: return 'normal'
  }
}

function getMockProjectDetails(projectId: string) {
  const mockProjects = {
    '1': {
      id: '1',
      name: 'ChatBot & Intelligent Agent System',
      description: 'Development of an AI-powered chatbot system with intelligent response capabilities and natural language processing features.',
      status: 'active',
      startDate: '2024-01-15',
      endDate: '2024-06-30',
      company: 'IT Consortium',
      owner: {
        id: 'user1',
        name: 'KA',
        avatar: 'KA',
      },
      workflow: 'Development',
      tag: 'AI',
      starred: false,
      tasks: [
        {
          id: 'task1',
          title: 'Design chatbot architecture',
          description: 'Create the overall system architecture for the chatbot',
          status: 'completed',
          assignee: {
            id: 'user1',
            name: 'KA',
            avatar: 'KA',
          },
          dueDate: '2024-01-20',
          priority: 'high',
          tags: ['architecture', 'planning'],
          comments: [
            {
              id: 'comment1',
              content: 'This task looks good to me. I think we should prioritize the backend implementation first.',
              author: {
                id: 'user1',
                name: 'KA',
                avatar: 'KA'
              },
              timestamp: new Date('2024-01-20T10:30:00')
            },
            {
              id: 'comment2',
              content: 'Agreed! The architecture is solid. Let me know if you need any help with the implementation.',
              author: {
                id: 'user2',
                name: 'SO',
                avatar: 'SO'
              },
              timestamp: new Date('2024-01-20T14:15:00')
            }
          ]
        },
        {
          id: 'task2',
          title: 'Implement natural language processing',
          description: 'Integrate NLP capabilities for understanding user queries',
          status: 'in-progress',
          assignee: {
            id: 'user2',
            name: 'SO',
            avatar: 'SO',
          },
          dueDate: '2024-02-15',
          priority: 'high',
          tags: ['nlp', 'backend'],
          comments: [
            {
              id: 'comment3',
              content: 'Working on the NLP integration. Should be ready by next week.',
              author: {
                id: 'user2',
                name: 'SO',
                avatar: 'SO'
              },
              timestamp: new Date('2024-01-25T09:15:00')
            }
          ]
        },
        {
          id: 'task3',
          title: 'Create user interface',
          description: 'Design and implement the chat interface',
          status: 'pending',
          assignee: null,
          dueDate: '2024-03-01',
          priority: 'medium',
          tags: ['frontend', 'ui'],
          comments: []
        },
      ],
      documents: [],
      teamMembers: [
        {
          id: 'user1',
          name: 'Kwasi Addo',
          email: 'kwasi@example.com',
          role: 'Project Manager',
          avatar: 'KA',
        },
        {
          id: 'user2',
          name: 'Samuel Osei',
          email: 'samuel@example.com',
          role: 'Developer',
          avatar: 'SO',
        },
      ],
    },
    '2': {
      id: '2',
      name: 'Coding Assistant and Project Manager',
      description: 'AI-powered coding assistant with integrated project management features for enhanced developer productivity.',
      status: 'active',
      startDate: '2024-02-01',
      endDate: '2024-07-15',
      company: 'IT Consortium',
      owner: {
        id: 'user1',
        name: 'KA',
        avatar: 'KA',
      },
      workflow: 'Planning',
      tag: 'Productivity',
      starred: true,
      tasks: [
        {
          id: 'task4',
          title: 'Research AI coding models',
          description: 'Evaluate different AI models for code generation',
          status: 'completed',
          assignee: {
            id: 'user1',
            name: 'KA',
            avatar: 'KA',
          },
          dueDate: '2024-02-10',
          priority: 'high',
          tags: ['research', 'ai'],
        },
        {
          id: 'task5',
          title: 'Integrate with IDE',
          description: 'Create plugins for popular IDEs',
          status: 'in-progress',
          assignee: {
            id: 'user3',
            name: 'JD',
            avatar: 'JD',
          },
          dueDate: '2024-03-15',
          priority: 'high',
          tags: ['integration', 'plugins'],
        },
      ],
      documents: [],
      teamMembers: [
        {
          id: 'user1',
          name: 'Kwasi Addo',
          email: 'kwasi@example.com',
          role: 'Project Manager',
          avatar: 'KA',
        },
        {
          id: 'user3',
          name: 'John Doe',
          email: 'john@example.com',
          role: 'Developer',
          avatar: 'JD',
        },
      ],
    },
    '3': {
      id: '3',
      name: 'Fraud Detection System Updates',
      description: 'Enhancement and updates to existing fraud detection algorithms with machine learning improvements.',
      status: 'active',
      startDate: '2024-01-20',
      endDate: '2024-05-20',
      company: 'IT Consortium',
      owner: {
        id: 'user2',
        name: 'SO',
        avatar: 'SO',
      },
      workflow: 'Testing',
      tag: 'Security',
      starred: false,
      tasks: [
        {
          id: 'task6',
          title: 'Update ML algorithms',
          description: 'Improve fraud detection accuracy with new ML models',
          status: 'completed',
          assignee: {
            id: 'user2',
            name: 'SO',
            avatar: 'SO',
          },
          dueDate: '2024-02-01',
          priority: 'high',
          tags: ['ml', 'algorithms'],
        },
        {
          id: 'task7',
          title: 'Performance testing',
          description: 'Test system performance with updated algorithms',
          status: 'in-progress',
          assignee: {
            id: 'user4',
            name: 'AT',
            avatar: 'AT',
          },
          dueDate: '2024-03-01',
          priority: 'medium',
          tags: ['testing', 'performance'],
        },
      ],
      documents: [],
      teamMembers: [
        {
          id: 'user2',
          name: 'Samuel Osei',
          email: 'samuel@example.com',
          role: 'Lead Developer',
          avatar: 'SO',
        },
        {
          id: 'user4',
          name: 'Anna Taylor',
          email: 'anna@example.com',
          role: 'QA Engineer',
          avatar: 'AT',
        },
      ],
    },
  }

  return mockProjects[projectId as keyof typeof mockProjects] || mockProjects['1']
}
