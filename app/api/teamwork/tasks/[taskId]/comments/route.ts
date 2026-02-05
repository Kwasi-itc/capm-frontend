import { NextRequest, NextResponse } from 'next/server'

// GET - Fetch comments for a specific task
export async function GET(
  request: NextRequest,
  { params }: { params: { taskId: string } }
) {
  try {
    const taskId = params.taskId

    // Get Teamwork API credentials
    const teamworkUrl = process.env.NEXT_PUBLIC_TEAMWORK_API_URL
    const apiKey = process.env.TEAMWORK_API_KEY

    if (!teamworkUrl || !apiKey) {
      return NextResponse.json({ error: 'API credentials not configured' }, { status: 500 })
    }

    // Use Teamwork V3 API endpoint
    const commentsUrl = `${teamworkUrl}/projects/api/v3/tasks/${taskId}/comments.json`
    
    // Add query parameters for enhanced data
    const queryParams = new URLSearchParams({
      'include': 'users,reactions',
      'pageSize': '100',
      'orderBy': 'date',
      'orderMode': 'asc'
    })

    const response = await fetch(`${commentsUrl}?${queryParams}`, {
      headers: {
        'Authorization': `Basic ${Buffer.from(`${apiKey}:password`).toString('base64')}`,
        'Content-Type': 'application/json',
      },
    })

    if (!response.ok) {
      throw new Error(`Teamwork API error: ${response.status}`)
    }

    const commentsData = await response.json()
    console.log(
      'Comments API fetched',
      (commentsData.comments || []).length,
      'comments for task',
      taskId
    )

    // Local person cache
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
          const name = `${p.firstName || ''} ${p.lastName || ''}`.trim() || 'Unknown User'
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

    const comments = await Promise.all(
      (commentsData.comments || []).map(async (comment: any) => {
        const authorId = comment.postedByUserId || comment.userId || comment.authorId
        // Prefer data directly on the comment payload
        let authorData: any = {
          firstName: comment['author-firstname'] || comment.authorFirstName,
          lastName: comment['author-lastname'] || comment.authorLastName,
          avatarUrl: comment['author-avatar-url'] || comment.authorAvatarUrl,
        }
        if (!authorData.firstName && !authorData.lastName) {
          authorData = commentsData.included?.users?.[authorId]
        }

        if (!authorData || (!authorData.firstName && !authorData.lastName)) {
          authorData = await getPerson(authorId)
        }

        return {
          id: comment.id?.toString() || '',
          content: comment.body || comment.text || '',
          author: {
            id: authorId?.toString() || '',
            name:
              authorData?.name ||
              `${authorData?.firstName || authorData?.['first-name'] || ''} ${
                authorData?.lastName || authorData?.['last-name'] || ''
              }`.trim() ||
              'Unknown User',
            avatar:
              authorData?.avatar ||
              `${
                authorData?.firstName?.[0] || authorData?.['first-name']?.[0] || ''
              }${
                authorData?.lastName?.[0] || authorData?.['last-name']?.[0] || ''
              }` ||
              'U',
          },
          timestamp: new Date(
            comment.postedOn || comment.createdAt || comment.datetime || Date.now()
          ),
        }
      })
    )

    return NextResponse.json({ comments })

  } catch (error) {
    console.error('Error fetching task comments:', error)
    return NextResponse.json({ error: 'Failed to fetch comments' }, { status: 500 })
  }
}

// POST - Add a new comment to a task
export async function POST(
  request: NextRequest,
  { params }: { params: { taskId: string } }
) {
  try {
    const taskId = params.taskId
    const { content, authorId, authorName, authorAvatar } = await request.json()
    console.log('[AddComment] Incoming payload', {
      taskId,
      authorId,
      authorName,
      contentPreview: content?.slice(0, 120) || '',
    })

    if (!content?.trim()) {
      return NextResponse.json({ error: 'Comment content is required' }, { status: 400 })
    }

    // Get Teamwork API credentials
    const teamworkUrl = process.env.NEXT_PUBLIC_TEAMWORK_API_URL
    const apiKey = process.env.TEAMWORK_API_KEY

    if (!teamworkUrl || !apiKey) {
      return NextResponse.json({ error: 'API credentials not configured' }, { status: 500 })
    }

    // Use Teamwork V1 API endpoint for creating comments (as per documentation)
    const commentsUrl = `${teamworkUrl}/tasks/${taskId}/comments.json`
    
    const response = await fetch(commentsUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${Buffer.from(`${apiKey}:password`).toString('base64')}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        comment: {
          body: content,
          notify: 'true', // Notify assignees and followers
          'content-type': 'text', // text or html
          ...(authorId && { 'author-id': authorId })
        }
      }),
    })

    if (!response.ok) {
      const errorText = await response.text()
      console.error('Failed to add comment:', response.status, errorText)
      throw new Error(`Teamwork API error: ${response.status}`)
    }

    const commentData = await response.json()
    console.log(
      'Add Comment API Response: id',
      commentData.commentId || commentData.id || commentData.comment?.id
    )
    
    // Fetch the newly created comment to get full details
    // V1 API returns the comment ID in commentId field
    const newCommentId = commentData.commentId || commentData.id || commentData.comment?.id
    console.log('New Comment ID:', newCommentId)
    
    if (newCommentId) {
      try {
        const getCommentsUrl = `${teamworkUrl}/tasks/${taskId}/comments.json`
        const getParams = new URLSearchParams({
          'include': 'users',
          'pageSize': '1',
          'orderBy': 'date',
          'orderMode': 'desc' // Get latest comment
        })
        
        const getResponse = await fetch(`${getCommentsUrl}?${getParams}`, {
          headers: {
            'Authorization': `Basic ${Buffer.from(`${apiKey}:password`).toString('base64')}`,
            'Content-Type': 'application/json',
          },
        })
        
        if (getResponse.ok) {
          const getCommentsData = await getResponse.json()
          console.log('Fetched latest comment for task', taskId)
          const latestComment = getCommentsData.comments?.[0]
          
          if (latestComment) {
            const authorId = latestComment.postedByUserId || latestComment.userId
            const authorData = getCommentsData.included?.users?.[authorId]
            
            const newComment = {
              id: latestComment.id?.toString() || newCommentId.toString(),
              content: latestComment.body || content,
              author: {
                id: authorId?.toString() || '',
                name: authorData 
                  ? `${authorData.firstName || ''} ${authorData.lastName || ''}`.trim()
                  : 'You',
                avatar: authorData
                  ? `${authorData.firstName?.[0] || ''}${authorData.lastName?.[0] || ''}`
                  : 'Y',
              },
              timestamp: new Date(latestComment.postedOn || latestComment.createdAt || Date.now())
            }
            
            return NextResponse.json({ comment: newComment })
          }
        }
      } catch (fetchError) {
        console.error('Error fetching new comment details:', fetchError)
      }
    }
    
    // Fallback if we can't fetch the full comment details
    // Use the provided author info from the frontend instead of placeholder
    const newComment = {
      id: newCommentId?.toString() || Date.now().toString(),
      content: content,
      author: {
        id: authorId || 'current-user',
        name: authorName || 'You',
        avatar: authorAvatar || 'Y',
      },
      timestamp: new Date()
    }

    return NextResponse.json({ comment: newComment })

  } catch (error) {
    console.error('Error adding task comment:', error)
    return NextResponse.json({ error: 'Failed to add comment' }, { status: 500 })
  }
}
