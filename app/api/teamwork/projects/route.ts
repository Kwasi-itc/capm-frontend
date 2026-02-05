import { NextRequest, NextResponse } from 'next/server'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { name, description, startDate, endDate } = body

    if (!name) {
      return NextResponse.json(
        { error: 'Project name is required' },
        { status: 400 }
      )
    }

    // Get Teamwork API credentials
    const teamworkUrl = process.env.NEXT_PUBLIC_TEAMWORK_API_URL
    const apiKey = process.env.TEAMWORK_API_KEY

    if (!teamworkUrl || !apiKey) {
      // Return mock success if credentials not configured
      console.log('Mock project creation - Teamwork credentials not configured')
      return NextResponse.json({
        success: true,
        project: {
          id: Date.now().toString(),
          name,
          description,
          status: 'active',
          startDate,
          endDate,
        }
      })
    }

    // Create project in Teamwork API V3
    // Reference: https://apidocs.teamwork.com/docs/teamwork/v3/projects/post-projects-api-v3-projects-json
    const apiUrl = `${teamworkUrl}/projects/api/v3/projects.json`

    const projectData = {
      project: {
        name,
        description: description || '',
        startDate: startDate || new Date().toISOString().split('T')[0],
        endDate: endDate || '',
        status: 'active',
      }
    }

    console.log('Creating project in Teamwork:', projectData)

    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${Buffer.from(`${apiKey}:password`).toString('base64')}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(projectData),
    })

    console.log('Teamwork API Create Response Status:', response.status)

    if (!response.ok) {
      const errorText = await response.text()
      console.error('Teamwork API Create Error:', {
        status: response.status,
        error: errorText.substring(0, 200)
      })
      throw new Error(`Teamwork API error: ${response.status}`)
    }

    const data = await response.json()
    console.log('Teamwork project created:', data)

    return NextResponse.json({
      success: true,
      project: data.project,
    })

  } catch (error) {
    console.error('Error creating project in Teamwork:', error)
    return NextResponse.json(
      { error: 'Failed to create project in Teamwork' },
      { status: 500 }
    )
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const page = searchParams.get('page') || '1'
    const limit = searchParams.get('limit') || '20'
    const status = searchParams.get('status') || 'all'
    const orderBy = searchParams.get('orderBy') || 'name' // Default to name
    const orderMode = searchParams.get('orderMode') || 'asc' // Default to ascending

    // Get Teamwork API credentials
    const teamworkUrl = process.env.NEXT_PUBLIC_TEAMWORK_API_URL
    const apiKey = process.env.TEAMWORK_API_KEY

    console.log('Teamwork API Config:', {
      hasUrl: !!teamworkUrl,
      hasKey: !!apiKey,
      url: teamworkUrl
    })

    if (!teamworkUrl || !apiKey) {
      // Return mock data if credentials not configured
      console.log('Using mock data - Teamwork credentials not configured')
      return NextResponse.json({
        projects: getMockProjects(),
        meta: {
          total: 3,
          page: parseInt(page),
          limit: parseInt(limit),
        }
      })
    }

    // Make request to Teamwork API V3
    // CURRENT: Using Basic Auth (API key as username, password as password)
    // Reference: https://apidocs.teamwork.com/docs/teamwork/v3/projects/get-projects-api-v3-projects-json
    
    // Build query parameters
    const queryParams = new URLSearchParams({
      page,
      pageSize: limit,
      orderBy,
      orderMode,
      includeProjectUserInfo: 'true', // Get starred status per user
      includeCounts: 'true', // Get task counts
      includeCustomFields: 'false', // Don't need custom fields for list view
    })

    // Add status filter if not 'all'
    if (status !== 'all') {
      queryParams.append('projectStatuses', status)
    }

    // Teamwork API V3 endpoint
    // Reference: https://apidocs.teamwork.com/docs/teamwork/v3/projects/get-projects-api-v3-projects-json
    // Endpoint format: GET /projects/api/v3/projects.json
    const apiUrl = `${teamworkUrl}/projects/api/v3/projects.json?${queryParams.toString()}`
    
    console.log('Fetching from Teamwork V3 API:', apiUrl)

    const response = await fetch(apiUrl, {
      headers: {
        'Authorization': `Basic ${Buffer.from(`${apiKey}:password`).toString('base64')}`,
        'Content-Type': 'application/json',
      },
    })

    // ALTERNATIVE: Bearer Token Auth (commented out for easy revert)
    // const response = await fetch(apiUrl, {
    //   headers: {
    //     'Authorization': `Bearer ${apiKey}`,
    //     'Content-Type': 'application/json',
    //   },
    // })

    console.log('Teamwork API Response Status:', response.status)

    if (!response.ok) {
      const errorText = await response.text()
      console.error('Teamwork API Error:', {
        status: response.status,
        url: apiUrl,
        error: errorText.substring(0, 200)
      })
      throw new Error(`Teamwork API error: ${response.status}`)
    }

    const data = await response.json()
    console.log('Teamwork API Data:', {
      projectCount: data.projects?.length,
      hasIncluded: !!data.included,
      hasMeta: !!data.meta
    })
    
    // Transform Teamwork V3 API data to our format
    const projects = data.projects.map((project: any) => {
      // Get company info from included data if available
      const companyId = project.company?.id
      const company = data.included?.companies?.[companyId]
      
      // Get project owner from included data
      const ownerId = project.createdBy?.id
      const owner = data.included?.users?.[ownerId]
      
      // Get category/workflow from included data
      const categoryId = project.category?.id
      const category = data.included?.projectCategories?.[categoryId]
      
      // Get tags from included data
      const tagIds = project.tags?.map((t: any) => t.id) || []
      const tags = tagIds.map((id: string) => data.included?.tags?.[id]?.name).filter(Boolean)

      return {
        id: project.id.toString(),
        name: project.name,
        description: project.description || '',
        status: project.status,
        startDate: project.startDate || '',
        endDate: project.endDate || '',
        company: company?.name || 'Unknown',
        owner: {
          id: ownerId?.toString() || '',
          name: owner ? `${owner.firstName} ${owner.lastName}` : 'Unknown',
          avatar: owner ? `${owner.firstName?.[0]}${owner.lastName?.[0]}` : 'U',
        },
        workflow: category?.name || 'General',
        tag: tags[0] || 'Project',
        starred: project.isStarred || false,
        tasks: {
          total: project.tasks?.total || 0,
          completed: project.tasks?.completed || 0,
          pending: (project.tasks?.total || 0) - (project.tasks?.completed || 0),
        },
        documents: [],
      }
    })

    return NextResponse.json({
      projects,
      meta: {
        total: data.meta?.page?.count || projects.length,
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: data.meta?.page?.totalPages || 1,
      }
    })

  } catch (error) {
    console.error('Error fetching projects from Teamwork:', error)
    
    // Return mock data on error
    return NextResponse.json({
      projects: getMockProjects(),
      meta: {
        total: 3,
        page: 1,
        limit: 20,
      }
    })
  }
}

function getMockProjects() {
  return [
    {
      id: '1',
      name: 'ChatBot & Intelligent Agent System',
      description: 'Development of an AI-powered chatbot system with intelligent response capabilities',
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
      tasks: {
        total: 15,
        completed: 8,
        pending: 7,
      },
      documents: [],
    },
    {
      id: '2',
      name: 'Coding Assistant and Project Manager',
      description: 'AI-powered coding assistant with integrated project management features',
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
      tasks: {
        total: 12,
        completed: 5,
        pending: 7,
      },
      documents: [],
    },
    {
      id: '3',
      name: 'Fraud Detection System Updates',
      description: 'Enhancement and updates to existing fraud detection algorithms',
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
      tasks: {
        total: 8,
        completed: 6,
        pending: 2,
      },
      documents: [],
    },
  ]
}
