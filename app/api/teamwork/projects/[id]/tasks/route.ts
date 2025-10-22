import { NextRequest, NextResponse } from 'next/server'

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const projectId = params.id
  const teamworkUrl = process.env.NEXT_PUBLIC_TEAMWORK_API_URL
  const apiKey = process.env.TEAMWORK_API_KEY

  if (!teamworkUrl || !apiKey) {
    return NextResponse.json(
      { error: 'Teamwork credentials not configured' },
      { status: 500 }
    )
  }

  try {
    // Fetch tasks for the project using Teamwork V3 API
    const tasksUrl = `${teamworkUrl}/projects/api/v3/projects/${projectId}/tasks.json`
    
    // Build query parameters for tasks
    const tasksParams = new URLSearchParams({
      pageSize: '200',
      page: '1',
      includeCompletedTasks: 'true',
      includeCompletedSubtasks: 'true',
      // Ask Teamwork to embed related entities so each task comes
      // with its comments, tags and users in a single response
      include: 'tags,users',
    })

    const tasksResponse = await fetch(`${tasksUrl}?${tasksParams}`, {
      headers: {
        'Authorization': `Basic ${Buffer.from(`${apiKey}:password`).toString('base64')}`,
        'Content-Type': 'application/json',
      },
    })

    if (!tasksResponse.ok) {
      console.error('Tasks API Error:', tasksResponse.status, tasksResponse.statusText)
      return NextResponse.json({ tasks: [] })
    }

    const tasksData = await tasksResponse.json()
    console.log('Tasks API Response: total tasks', (tasksData.tasks || []).length)

    // -----------------------------------------------------------
    //  Helper to resolve a Teamwork user → { name, avatar }
    //  (cache results so we only hit the API once per person)
    // -----------------------------------------------------------
    const personCache = new Map<string, { name: string; avatar: string }>()
    const getPerson = async (personId: string | number) => {
      const id = personId?.toString()
      if (!id) return null
      if (personCache.has(id)) return personCache.get(id)

      try {
        const personRes = await fetch(`${teamworkUrl}/people/${id}.json`, {
          headers: {
            Authorization: `Basic ${Buffer.from(`${apiKey}:password`).toString('base64')}`,
            'Content-Type': 'application/json',
          },
        })
        if (personRes.ok) {
          const personJson = await personRes.json()
          const p = personJson.person || {}
          const name = `${p['first-name'] || ''} ${p['last-name'] || ''}`.trim() || 'Unknown User'
          const avatar =
            (p['first-name']?.[0] || p.firstName?.[0] || '') +
            (p['last-name']?.[0] || p.lastName?.[0] || '') ||
            'U'

          const data = { name, avatar }
          console.log('[getPerson] resolved user', id, data)
          personCache.set(id, data)
          return data
        }
      } catch (err) {
        console.error('Error fetching person', id, err)
      }
      return null
    }

    // Transform tasks data
    const tasks = await Promise.all((tasksData.tasks || []).map(async (task: any) => {
      // Get assignee from included data
      let assignee = null
      if (task.assigneeUserIds && task.assigneeUserIds.length > 0) {
        const assigneeId = task.assigneeUserIds[0]
        const assigneeData = tasksData.included?.users?.[assigneeId]
        if (assigneeData) {
          assignee = {
            id: assigneeData.id?.toString() || assigneeId.toString(),
            name: `${assigneeData.firstName || ''} ${assigneeData.lastName || ''}`.trim() || 'Unknown',
            avatar: (assigneeData.firstName?.[0] || '') + (assigneeData.lastName?.[0] || ''),
          }
        }
      }

      // Map status
      let status = 'pending'
      if (task.status === 'completed' || task.completedOn) {
        status = 'completed'
      } else if (task.status === 'new' || !task.status) {
        status = 'pending'
      } else {
        status = 'in-progress'
      }

      // Map priority
      let priority = 'medium'
      if (task.priority === 'high' || task.priority === 'urgent') {
        priority = 'high'
      } else if (task.priority === 'low') {
        priority = 'low'
      }

      // Fetch comments via Teamwork comments endpoint (V1)
      let comments: any[] = []
      try {
        const commentsUrl = `${teamworkUrl}/tasks/${task.id}/comments.json?page=1&pageSize=100`
        const commentsResponse = await fetch(commentsUrl, {
          headers: {
            'Authorization': `Basic ${Buffer.from(`${apiKey}:password`).toString('base64')}`,
            'Content-Type': 'application/json',
          },
        })

        if (commentsResponse.ok) {
          const commentsData = await commentsResponse.json()
          comments = await Promise.all(
            (commentsData.comments || []).map(async (comment: any) => {
              const authorId = comment.postedByUserId || comment.userId || comment.authorId
              // First, try to use the name data already present on the comment
              let authorData: any = {
                firstName: comment['author-firstname'] || comment.authorFirstName,
                lastName: comment['author-lastname'] || comment.authorLastName,
                avatarUrl: comment['author-avatar-url'] || comment.authorAvatarUrl,
              }
              // If those fields are empty, fall back to the users block included by Teamwork
              if (!authorData.firstName && !authorData.lastName) {
                authorData = commentsData.included?.users?.[authorId]
              }

              // Fallback – fetch person if not included
              if (!authorData) {
                authorData = await getPerson(authorId)
              }

              return {
                id: comment.id?.toString() || Math.random().toString(),
                content: comment.body || comment.content || comment.text || '',
                author: {
                  id: authorId?.toString() || '0',
                  name:
                    authorData?.name ||
                    `${authorData?.firstName || authorData?.['first-name'] || ''} ${
                      authorData?.lastName || authorData?.['last-name'] || ''
                    }`.trim() ||
                    'Unknown User',
                  avatar:
                    authorData?.avatar ||
                    `${
                      authorData?.firstName?.[0] ||
                      authorData?.['first-name']?.[0] ||
                      ''
                    }${
                      authorData?.lastName?.[0] ||
                      authorData?.['last-name']?.[0] ||
                      ''
                    }` ||
                    'U',
                },
                timestamp: new Date(
                  comment.postedOn || comment.createdAt || comment.createdOn || Date.now()
                ),
              }
            })
          )
        }
      } catch (err) {
        console.error('Error fetching comments for task', task.id, err)
      }

      // Get tags
      const tags: string[] = []
      if (task.tags && Array.isArray(task.tags)) {
        task.tags.forEach((tag: any) => {
          if (typeof tag === 'string') {
            tags.push(tag)
          } else if (tag.name) {
            tags.push(tag.name)
          }
        })
      } else if (task.tagIds && Array.isArray(task.tagIds)) {
        task.tagIds.forEach((tagId: any) => {
          const tagData = tasksData.included?.tags?.[tagId]
          if (tagData?.name) {
            tags.push(tagData.name)
          }
        })
      }

      return {
        id: task.id?.toString() || '',
        title: task.name || task.title || 'Untitled Task',
        description: task.description || '',
        status,
        assignee,
        dueDate: task.dueDate || task.dueAt || 'No due date',
        priority,
        tags,
        comments,
      }
    }))

    return NextResponse.json({ tasks })
  } catch (error) {
    console.error('Error fetching project tasks:', error)
    return NextResponse.json(
      { error: 'Failed to fetch project tasks', tasks: [] },
      { status: 500 }
    )
  }
}

