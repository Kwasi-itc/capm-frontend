import { NextResponse } from 'next/server'

export async function GET() {
  const teamworkUrl = process.env.NEXT_PUBLIC_TEAMWORK_API_URL
  const apiKey = process.env.TEAMWORK_API_KEY

  if (!teamworkUrl || !apiKey) {
    return NextResponse.json(
      { error: 'Teamwork credentials not configured' },
      { status: 500 }
    )
  }

  try {
    // Fetch current user information from Teamwork API
    const response = await fetch(`${teamworkUrl}/me.json`, {
      headers: {
        'Authorization': `Basic ${Buffer.from(`${apiKey}:password`).toString('base64')}`,
        'Content-Type': 'application/json',
      },
    })

    if (!response.ok) {
      console.error('Teamwork Me API Error:', response.status, response.statusText)
      return NextResponse.json(
        { error: 'Failed to fetch user information' },
        { status: response.status }
      )
    }

    const data = await response.json()
    console.log('Teamwork Me API Response:', JSON.stringify(data, null, 2).substring(0, 500))

    // Transform the response to match our User type
    const person = data.person
    if (!person) {
      return NextResponse.json(
        { error: 'Invalid response from Teamwork API' },
        { status: 500 }
      )
    }

    const user = {
      id: person.id?.toString() || person['user-id']?.toString() || '',
      name: `${person['first-name'] || person.firstName || ''} ${person['last-name'] || person.lastName || ''}`.trim() || person['user-name'] || person.userName || 'Unknown User',
      email: person['email-address'] || person.emailAddress || person.email || '',
      avatar: (person['first-name']?.[0] || person.firstName?.[0] || '') + (person['last-name']?.[0] || person.lastName?.[0] || ''),
      teamworkUserId: person.id?.toString() || person['user-id']?.toString() || '',
      companyId: person['company-id']?.toString() || person.companyId?.toString() || '',
      companyName: person['company-name'] || person.companyName || '',
      userType: person['user-type'] || person.userType || '',
      role: person.title || person['user-type'] || 'Member',
    }

    return NextResponse.json({ user })
  } catch (error) {
    console.error('Error fetching Teamwork user info:', error)
    return NextResponse.json(
      { error: 'Failed to fetch user information' },
      { status: 500 }
    )
  }
}






