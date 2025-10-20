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

    const commentsUrl = `${teamworkUrl}/tasks/${taskId}/comments.json`
    const response = await fetch(commentsUrl, {
      headers: {
        'Authorization': `Basic ${Buffer.from(`${apiKey}:password`).toString('base64')}`,
        'Content-Type': 'application/json',
      },
    })

    if (!response.ok) {
      throw new Error(`Teamwork API error: ${response.status}`)
    }

    const commentsData = await response.json()
    const comments = commentsData.comments?.map((comment: any) => ({
      id: comment.id,
      content: comment.body,
      author: {
        id: comment.authorId,
        name: `${comment.authorFirstname} ${comment.authorLastname}`,
        avatar: `${comment.authorFirstname?.[0] || ''}${comment.authorLastname?.[0] || ''}`,
      },
      timestamp: new Date(comment.datetime)
    })) || []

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
    const { content, authorId } = await request.json()

    if (!content?.trim()) {
      return NextResponse.json({ error: 'Comment content is required' }, { status: 400 })
    }

    // Get Teamwork API credentials
    const teamworkUrl = process.env.NEXT_PUBLIC_TEAMWORK_API_URL
    const apiKey = process.env.TEAMWORK_API_KEY

    if (!teamworkUrl || !apiKey) {
      return NextResponse.json({ error: 'API credentials not configured' }, { status: 500 })
    }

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
          notify: 'true'
        }
      }),
    })

    if (!response.ok) {
      throw new Error(`Teamwork API error: ${response.status}`)
    }

    const commentData = await response.json()
    const newComment = {
      id: commentData.comment.id,
      content: commentData.comment.body,
      author: {
        id: commentData.comment.authorId,
        name: `${commentData.comment.authorFirstname} ${commentData.comment.authorLastname}`,
        avatar: `${commentData.comment.authorFirstname?.[0] || ''}${commentData.comment.authorLastname?.[0] || ''}`,
      },
      timestamp: new Date(commentData.comment.datetime)
    }

    return NextResponse.json({ comment: newComment })

  } catch (error) {
    console.error('Error adding task comment:', error)
    return NextResponse.json({ error: 'Failed to add comment' }, { status: 500 })
  }
}
