import { NextRequest, NextResponse } from 'next/server'

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const projectId = params.id

    // Get Teamwork API credentials
    const teamworkUrl = process.env.NEXT_PUBLIC_TEAMWORK_API_URL
    const apiKey = process.env.TEAMWORK_API_KEY

    if (!teamworkUrl || !apiKey) {
      // Return mock data if credentials not configured
      return NextResponse.json(getMockProjectDetails(projectId))
    }

    // Build API URLs with proper V3 endpoints and parameters
    const projectUrl = `${teamworkUrl}/projects/api/v3/projects/${projectId}.json`

    // Add query parameters for enhanced data
    const projectParams = new URLSearchParams({      'includeProjectUserInfo': 'true',
      'includeCounts': 'true',
      'includeStats': 'true'
    })



    // Fetch data from Teamwork V3 API
    const [projectResponse] = await Promise.all([
      fetch(`${projectUrl}?${projectParams}`, {
        headers: {
          'Authorization': `Basic ${Buffer.from(`${apiKey}:password`).toString('base64')}`,
          'Content-Type': 'application/json',
        },
        }),
        
    ])

    if (!projectResponse.ok) {
      throw new Error(`Teamwork API error: ${projectResponse.status}`)
    }

    const projectData = await projectResponse.json()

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
