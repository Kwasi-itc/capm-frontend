import { NextRequest, NextResponse } from 'next/server'

export async function POST(request: NextRequest) {
  try {
    const { type, description } = await request.json()

    if (!type || !description) {
      return NextResponse.json(
        { error: 'Type and description are required' },
        { status: 400 }
      )
    }

    // Get AI provider from environment
    const aiProvider = process.env.NEXT_PUBLIC_DEFAULT_AI_PROVIDER || 'openai'

    let content = ''
    let title = ''

    if (aiProvider === 'openai') {
      const result = await generateWithOpenAI(type, description)
      content = result.content
      title = result.title
    } else if (aiProvider === 'anthropic') {
      const result = await generateWithAnthropic(type, description)
      content = result.content
      title = result.title
    } else {
      // Fallback to mock response
      const result = generateMockDocument(type, description)
      content = result.content
      title = result.title
    }

    return NextResponse.json({
      content,
      title,
      type,
    })
  } catch (error) {
    console.error('Error generating document:', error)
    return NextResponse.json(
      { error: 'Failed to generate document' },
      { status: 500 }
    )
  }
}

async function generateWithOpenAI(type: string, description: string) {
  const openai = require('openai')
  const client = new openai.OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
  })

  const prompt = getPromptForType(type, description)

  const response = await client.chat.completions.create({
    model: 'gpt-4',
    messages: [
      {
        role: 'system',
        content: 'You are an expert project manager and technical writer. Generate comprehensive, professional documents based on the user\'s requirements.',
      },
      {
        role: 'user',
        content: prompt,
      },
    ],
    temperature: 0.7,
  })

  return {
    content: response.choices[0].message.content,
    title: `${type.replace('-', ' ')} Document`,
  }
}

async function generateWithAnthropic(type: string, description: string) {
  const Anthropic = require('@anthropic-ai/sdk')
  const anthropic = new Anthropic({
    apiKey: process.env.ANTHROPIC_API_KEY,
  })

  const prompt = getPromptForType(type, description)

  const response = await anthropic.messages.create({
    model: 'claude-3-sonnet-20240229',
    max_tokens: 4000,
    messages: [
      {
        role: 'user',
        content: prompt,
      },
    ],
  })

  return {
    content: response.content[0].text,
    title: `${type.replace('-', ' ')} Document`,
  }
}

function generateMockDocument(type: string, description: string) {
  const templates = {
    requirements: {
      title: 'Project Requirements Document',
      content: `# Project Requirements Document

## Project Overview
${description}

## Functional Requirements

### 1. Core Features
- Feature 1: Description of the first core feature
- Feature 2: Description of the second core feature
- Feature 3: Description of the third core feature

### 2. User Interface Requirements
- Responsive design for desktop and mobile
- Intuitive navigation
- Accessibility compliance (WCAG 2.1)

### 3. Performance Requirements
- Page load time: < 3 seconds
- Support for concurrent users: 1000+
- Uptime: 99.9%

## Non-Functional Requirements

### Security
- Data encryption in transit and at rest
- User authentication and authorization
- Regular security audits

### Scalability
- Horizontal scaling capability
- Database optimization
- Caching strategies

## Technical Constraints
- Technology stack requirements
- Browser compatibility
- Integration requirements

## Acceptance Criteria
- All core features implemented and tested
- Performance benchmarks met
- Security requirements satisfied
- Documentation completed`,
    },
    'technical-architecture': {
      title: 'Technical Architecture Document',
      content: `# Technical Architecture Document

## Project Overview
${description}

## System Architecture

### High-Level Architecture
- Frontend: React/Next.js application
- Backend: Node.js/Express API
- Database: PostgreSQL with Redis caching
- Infrastructure: Cloud-based deployment

### Component Diagram
\`\`\`
[Frontend] <-> [API Gateway] <-> [Backend Services] <-> [Database]
                    |
                [Authentication]
                    |
                [External APIs]
\`\`\`

## Technology Stack

### Frontend
- Framework: Next.js 14 with App Router
- Styling: Tailwind CSS
- State Management: Zustand
- UI Components: Shadcn/ui

### Backend
- Runtime: Node.js
- Framework: Express.js
- Authentication: JWT
- Validation: Joi/Zod

### Database
- Primary: PostgreSQL
- Cache: Redis
- ORM: Prisma

### Infrastructure
- Hosting: Vercel/AWS
- CI/CD: GitHub Actions
- Monitoring: Sentry

## API Design
- RESTful API design
- GraphQL for complex queries
- Rate limiting and throttling
- API versioning strategy

## Security Architecture
- JWT-based authentication
- Role-based access control
- Data encryption
- Input validation and sanitization

## Deployment Strategy
- Containerization with Docker
- Blue-green deployment
- Database migrations
- Environment management`,
    },
    'work-breakdown': {
      title: 'Work Breakdown Structure',
      content: `# Work Breakdown Structure

## Project Overview
${description}

## Phase 1: Project Setup and Planning (Weeks 1-2)

### 1.1 Project Initiation
- [ ] Define project scope and objectives
- [ ] Set up development environment
- [ ] Create project repository and branching strategy
- [ ] Establish communication protocols

### 1.2 Requirements Analysis
- [ ] Gather and analyze requirements
- [ ] Create user stories and acceptance criteria
- [ ] Design system architecture
- [ ] Plan database schema

## Phase 2: Core Development (Weeks 3-8)

### 2.1 Backend Development
- [ ] Set up API infrastructure
- [ ] Implement authentication system
- [ ] Create core business logic
- [ ] Develop database models and migrations

### 2.2 Frontend Development
- [ ] Set up frontend application
- [ ] Implement user interface components
- [ ] Integrate with backend APIs
- [ ] Add responsive design

### 2.3 Integration
- [ ] API integration testing
- [ ] Frontend-backend integration
- [ ] Third-party service integration
- [ ] Performance optimization

## Phase 3: Testing and Quality Assurance (Weeks 9-10)

### 3.1 Testing
- [ ] Unit testing
- [ ] Integration testing
- [ ] End-to-end testing
- [ ] Performance testing

### 3.2 Quality Assurance
- [ ] Code review and refactoring
- [ ] Security testing
- [ ] Accessibility testing
- [ ] Documentation review

## Phase 4: Deployment and Launch (Weeks 11-12)

### 4.1 Deployment Preparation
- [ ] Production environment setup
- [ ] Database migration scripts
- [ ] Deployment automation
- [ ] Monitoring setup

### 4.2 Launch
- [ ] Soft launch with limited users
- [ ] Bug fixes and improvements
- [ ] Full production deployment
- [ ] Post-launch monitoring

## Deliverables
- Functional application
- Technical documentation
- User documentation
- Deployment guide
- Maintenance procedures`,
    },
    'tasks-list': {
      title: 'Tasks List',
      content: `# Project Tasks List

## Project Overview
${description}

## High Priority Tasks

### Backend Development
- [ ] Set up Express.js server with TypeScript
- [ ] Implement JWT authentication middleware
- [ ] Create user registration and login endpoints
- [ ] Design and implement database schema
- [ ] Build API endpoints for core functionality
- [ ] Add input validation and error handling
- [ ] Implement rate limiting and security measures

### Frontend Development
- [ ] Set up Next.js project with TypeScript
- [ ] Implement authentication flow
- [ ] Create reusable UI components
- [ ] Build responsive layouts
- [ ] Integrate with backend APIs
- [ ] Add form validation and error handling
- [ ] Implement state management

### Database & Infrastructure
- [ ] Set up PostgreSQL database
- [ ] Create database migrations
- [ ] Implement data models and relationships
- [ ] Set up Redis for caching
- [ ] Configure environment variables
- [ ] Set up CI/CD pipeline
- [ ] Configure production deployment

## Medium Priority Tasks

### Features Implementation
- [ ] User profile management
- [ ] Project creation and management
- [ ] Task assignment and tracking
- [ ] File upload functionality
- [ ] Search and filtering capabilities
- [ ] Real-time notifications
- [ ] Export and reporting features

### Testing & Quality
- [ ] Write unit tests for backend
- [ ] Write unit tests for frontend
- [ ] Implement integration tests
- [ ] Add end-to-end testing
- [ ] Performance testing and optimization
- [ ] Security testing
- [ ] Accessibility testing

### Documentation
- [ ] API documentation
- [ ] User manual
- [ ] Developer documentation
- [ ] Deployment guide
- [ ] Troubleshooting guide

## Low Priority Tasks

### Enhancement Features
- [ ] Advanced search functionality
- [ ] Bulk operations
- [ ] Advanced reporting
- [ ] Mobile app development
- [ ] Third-party integrations
- [ ] Advanced analytics
- [ ] Custom themes and branding

## Completed Tasks
- [x] Project planning and setup
- [x] Technology stack selection
- [x] Initial project structure`,
    },
  }

  return templates[type as keyof typeof templates] || {
    title: 'Document',
    content: `# Generated Document\n\n${description}\n\nThis is a generated document based on your project description.`,
  }
}

function getPromptForType(type: string, description: string): string {
  const prompts = {
    requirements: `Generate a comprehensive project requirements document for the following project: "${description}". Include functional requirements, non-functional requirements, technical constraints, and acceptance criteria. Make it detailed and professional.`,
    'technical-architecture': `Create a detailed technical architecture document for: "${description}". Include system architecture, technology stack, API design, security considerations, and deployment strategy.`,
    'work-breakdown': `Generate a work breakdown structure (WBS) for the project: "${description}". Break it down into phases, tasks, and deliverables with realistic timelines.`,
    'tasks-list': `Create a detailed task list for the project: "${description}". Include high, medium, and low priority tasks with clear descriptions and dependencies.`,
  }

  return prompts[type as keyof typeof prompts] || `Generate a document for: "${description}"`
}


