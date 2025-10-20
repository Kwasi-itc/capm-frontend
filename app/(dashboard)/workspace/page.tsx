'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { JumpToModal, JumpToOption } from '@/components/ui/jump-to-modal'
import { toast } from 'sonner'
import { useProjectPlanStore } from '@/lib/stores/projectPlanStore'
import { DOCUMENT_TEMPLATES } from '@/types/project-plan'
import type { DocumentType, DocumentStatus } from '@/types/project-plan'
import { 
  FileText, 
  Code, 
  List, 
  CheckSquare, 
  Plus,
  Download,
  Copy,
  Check,
  X,
  RefreshCw,
  Lock,
  AlertCircle,
  Sparkles,
  Upload,
  Send
} from 'lucide-react'

const iconMap = {
  FileText,
  Code,
  List,
  CheckSquare,
}

const statusConfig = {
  'not-started': { label: 'Not Started', color: 'bg-gray-100 text-gray-800', icon: AlertCircle },
  'generating': { label: 'Generating...', color: 'bg-blue-100 text-blue-800', icon: Sparkles },
  'under-review': { label: 'Under Review', color: 'bg-yellow-100 text-yellow-800', icon: AlertCircle },
  'approved': { label: 'Approved', color: 'bg-green-100 text-green-800', icon: Check },
  'rejected': { label: 'Rejected', color: 'bg-red-100 text-red-800', icon: X },
}

export default function WorkspacePage() {
  const router = useRouter()
  const {
    plans,
    activePlanId,
    createPlan,
    setActivePlan,
    generateDocument,
    updateDocumentStatus,
    canGenerateDocument,
    getActivePlan,
  } = useProjectPlanStore()

  const [showNewPlanModal, setShowNewPlanModal] = useState(false)
  const [showJumpToModal, setShowJumpToModal] = useState(false)
  const [newPlanName, setNewPlanName] = useState('')
  const [newPlanDescription, setNewPlanDescription] = useState('')
  const [supportingFiles, setSupportingFiles] = useState<any[]>([])
  const [generatingDoc, setGeneratingDoc] = useState<DocumentType | null>(null)

  const activePlan = getActivePlan()

  useEffect(() => {
    // If no plans exist, show create modal
    if (plans.length === 0) {
      setShowNewPlanModal(true)
    }
  }, [plans.length])

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files) return

    const newFiles = []
    for (let i = 0; i < files.length; i++) {
      const file = files[i]
      const content = await file.text()
      
      newFiles.push({
        id: Date.now().toString() + i,
        name: file.name,
        type: file.type,
        size: file.size,
        content,
        uploadedAt: new Date(),
      })
    }

    setSupportingFiles([...supportingFiles, ...newFiles])
  }

  const removeFile = (fileId: string) => {
    setSupportingFiles(supportingFiles.filter(f => f.id !== fileId))
  }

  const handleCreatePlan = () => {
    if (!newPlanName.trim()) {
      toast.error('Please enter a project plan name')
      return
    }

    createPlan(newPlanName, newPlanDescription, supportingFiles)
    setNewPlanName('')
    setNewPlanDescription('')
    setSupportingFiles([])
    setShowNewPlanModal(false)
    
    toast.success('Project plan created successfully!', {
      description: `"${newPlanName}" has been created and is now active.`,
    })
  }

  const handleGenerateDocument = async (type: DocumentType) => {
    if (!activePlan || !canGenerateDocument(activePlan.id, type)) {
      toast.error('Cannot generate document', {
        description: 'Please ensure all previous documents are approved.',
      })
      return
    }

    setGeneratingDoc(type)
    toast.loading(`Generating ${DOCUMENT_TEMPLATES.find(t => t.type === type)?.name}...`, {
      description: 'AI is creating your document. This may take a few moments.',
    })

    // Simulate AI generation with mock data
    setTimeout(() => {
      const mockContent = generateMockDocument(type, activePlan.name, activePlan.description)
      generateDocument(activePlan.id, type, mockContent)
      setGeneratingDoc(null)
      
      toast.success('Document generated successfully!', {
        description: `${DOCUMENT_TEMPLATES.find(t => t.type === type)?.name} has been created and is ready for review.`,
      })
      
      // Navigate to full document view
      router.push(`/workspace/document/${activePlan.id}/${type}`)
    }, 2000) // Simulate 2 second generation time
  }

  const generateMockDocument = (type: DocumentType, projectName: string, description: string): string => {
    const templates: Record<DocumentType, string> = {
      requirements: `# ${projectName} - Requirements Document

## 1. Executive Summary
${description || projectName} is designed to deliver a comprehensive solution that meets modern user expectations and business objectives.

## 2. Functional Requirements

### 2.1 Core Features
- **User Authentication & Authorization**
  - Secure login/logout functionality
  - Role-based access control (Admin, Manager, User)
  - Password reset and account recovery
  - Two-factor authentication support

- **Dashboard & Analytics**
  - Real-time data visualization
  - Customizable widgets and layouts
  - Export functionality (PDF, Excel, CSV)
  - Automated reporting capabilities

- **Data Management**
  - CRUD operations for all entities
  - Bulk import/export features
  - Advanced search and filtering
  - Data validation and integrity checks

### 2.2 User Interface Requirements
- Responsive design (Desktop, Tablet, Mobile)
- Intuitive navigation and user flow
- Accessibility compliance (WCAG 2.1 Level AA)
- Dark/Light theme support
- Multi-language support (i18n)

## 3. Non-Functional Requirements

### 3.1 Performance
- Page load time: < 2 seconds
- API response time: < 500ms for 95% of requests
- Support for 10,000+ concurrent users
- 99.9% uptime SLA

### 3.2 Security
- Data encryption at rest and in transit (AES-256, TLS 1.3)
- Regular security audits and penetration testing
- GDPR and data privacy compliance
- Secure API authentication (JWT, OAuth 2.0)
- SQL injection and XSS prevention

### 3.3 Scalability
- Horizontal scaling capability
- Load balancing across multiple servers
- Database replication and sharding
- CDN integration for static assets

## 4. Technical Constraints
- Must integrate with existing enterprise systems
- Backward compatibility with legacy data formats
- Cross-browser compatibility (Chrome, Firefox, Safari, Edge)
- API rate limiting: 1000 requests/minute per user

## 5. Acceptance Criteria
✓ All functional requirements implemented and tested
✓ Performance benchmarks met under load testing
✓ Security audit passed with no critical vulnerabilities
✓ User acceptance testing completed successfully
✓ Documentation completed (User Guide, API Docs, Admin Guide)

## 6. Out of Scope
- Mobile native applications (Phase 2)
- Advanced AI/ML features (Phase 2)
- Blockchain integration (Future consideration)

**Document Version:** 1.0  
**Last Updated:** ${new Date().toLocaleDateString()}  
**Status:** Under Review`,

      'technical-architecture': `# ${projectName} - Technical Architecture Document

## 1. System Overview
This document outlines the technical architecture for ${projectName}, designed with scalability, security, and maintainability as core principles.

## 2. Architecture Diagram

\`\`\`
┌─────────────────────────────────────────────────────────┐
│                     Client Layer                        │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐            │
│  │   Web    │  │  Mobile  │  │  Admin   │            │
│  │   App    │  │   App    │  │  Portal  │            │
│  └────┬─────┘  └────┬─────┘  └────┬─────┘            │
└───────┼────────────┼──────────────┼──────────────────┘
        │            │              │
        └────────────┼──────────────┘
                     │
        ┌────────────▼────────────────┐
        │     API Gateway / CDN       │
        │   (Load Balancer, Cache)    │
        └────────────┬────────────────┘
                     │
        ┌────────────▼────────────────┐
        │   Application Layer         │
        │  ┌──────────────────────┐   │
        │  │  Authentication      │   │
        │  │  Business Logic      │   │
        │  │  API Services        │   │
        │  └──────────────────────┘   │
        └────────────┬────────────────┘
                     │
        ┌────────────▼────────────────┐
        │     Data Layer              │
        │  ┌──────┐  ┌──────┐        │
        │  │ SQL  │  │ NoSQL│        │
        │  │  DB  │  │Cache │        │
        │  └──────┘  └──────┘        │
        └─────────────────────────────┘
\`\`\`

## 3. Technology Stack

### 3.1 Frontend
- **Framework:** Next.js 14 (React 18)
- **Language:** TypeScript 5.0+
- **Styling:** Tailwind CSS + CSS Modules
- **State Management:** Zustand / Redux Toolkit
- **UI Components:** Radix UI, Shadcn/ui
- **Forms:** React Hook Form + Zod validation
- **API Client:** Axios / TanStack Query

### 3.2 Backend
- **Runtime:** Node.js 20 LTS
- **Framework:** Express.js / NestJS
- **Language:** TypeScript
- **Authentication:** JWT + Refresh Tokens
- **API Documentation:** Swagger/OpenAPI 3.0
- **Validation:** Joi / Zod

### 3.3 Database
- **Primary Database:** PostgreSQL 15
- **Cache Layer:** Redis 7
- **Search Engine:** Elasticsearch 8
- **Object Storage:** AWS S3 / MinIO
- **ORM:** Prisma / TypeORM

### 3.4 Infrastructure
- **Cloud Provider:** AWS / Azure / GCP
- **Container Orchestration:** Kubernetes
- **CI/CD:** GitHub Actions / GitLab CI
- **Monitoring:** Datadog / New Relic
- **Logging:** ELK Stack (Elasticsearch, Logstash, Kibana)

## 4. Key Components

### 4.1 API Gateway
- Route management and request forwarding
- Rate limiting and throttling
- Authentication and authorization
- Request/Response transformation
- API versioning support

### 4.2 Microservices Architecture
- **User Service:** Authentication, user management
- **Content Service:** Data CRUD operations
- **Analytics Service:** Reporting and insights
- **Notification Service:** Email, SMS, push notifications
- **File Service:** Upload, storage, processing

### 4.3 Security Architecture
- **Authentication Flow:**
  1. User credentials → Authentication Service
  2. Validate credentials → Generate JWT
  3. Return access token (15 min) + refresh token (7 days)
  4. Client includes token in Authorization header
  5. API Gateway validates token on each request

- **Data Protection:**
  - Encryption at rest (AES-256)
  - Encryption in transit (TLS 1.3)
  - Secrets management (AWS Secrets Manager / Vault)
  - Regular security audits and penetration testing

### 4.4 Scalability Strategy
- **Horizontal Scaling:** Auto-scaling based on CPU/Memory metrics
- **Database Sharding:** Partition data across multiple databases
- **Caching Strategy:** 
  - Redis for session data and frequently accessed content
  - CDN for static assets
  - Application-level caching for computed results
- **Load Balancing:** Round-robin with health checks

## 5. Data Flow

### 5.1 Read Operations
1. Client request → API Gateway
2. Check Redis cache
3. If cache hit → return cached data
4. If cache miss → query database
5. Store result in cache → return to client

### 5.2 Write Operations
1. Client request → API Gateway
2. Validate input data
3. Write to primary database
4. Invalidate relevant cache entries
5. Replicate to read replicas
6. Return success response

## 6. Deployment Strategy

### 6.1 Environments
- **Development:** Feature branches, local testing
- **Staging:** Pre-production environment, integration testing
- **Production:** Live environment with blue-green deployment

### 6.2 CI/CD Pipeline
1. Code commit → trigger pipeline
2. Run linting and unit tests
3. Build Docker images
4. Run integration tests
5. Deploy to staging
6. Run E2E tests
7. Manual approval
8. Deploy to production
9. Run smoke tests

## 7. Monitoring & Logging
- **Application Monitoring:** Response times, error rates, throughput
- **Infrastructure Monitoring:** CPU, memory, disk, network
- **Log Aggregation:** Centralized logging with retention policies
- **Alerting:** PagerDuty integration for critical issues

**Document Version:** 1.0  
**Last Updated:** ${new Date().toLocaleDateString()}  
**Status:** Under Review`,

      'work-breakdown': `# ${projectName} - Work Breakdown Structure

## Phase 1: Project Initiation & Planning (Week 1-2)

### 1.1 Project Setup
- [ ] Kickoff meeting with stakeholders
- [ ] Define project scope and objectives
- [ ] Identify team members and roles
- [ ] Set up communication channels (Slack, Teams)
- [ ] Create project repository and branching strategy

### 1.2 Requirements Gathering
- [ ] Conduct stakeholder interviews
- [ ] Document functional requirements
- [ ] Document non-functional requirements
- [ ] Create user stories and acceptance criteria
- [ ] Prioritize features (MoSCoW method)

### 1.3 Technical Planning
- [ ] System architecture design
- [ ] Technology stack selection
- [ ] Database schema design
- [ ] API endpoint design
- [ ] Security and compliance review

## Phase 2: Infrastructure Setup (Week 3-4)

### 2.1 Development Environment
- [ ] Set up version control (Git)
- [ ] Configure local development environments
- [ ] Install and configure IDEs and tools
- [ ] Set up linting and code formatting rules
- [ ] Create project documentation templates

### 2.2 CI/CD Pipeline
- [ ] Configure CI/CD platform (GitHub Actions/GitLab CI)
- [ ] Set up automated testing pipeline
- [ ] Configure build and deployment scripts
- [ ] Implement code quality gates
- [ ] Set up staging and production environments

### 2.3 Cloud Infrastructure
- [ ] Provision cloud resources (compute, storage, networking)
- [ ] Configure database instances (PostgreSQL, Redis)
- [ ] Set up object storage (S3 buckets)
- [ ] Configure load balancers
- [ ] Implement monitoring and alerting

## Phase 3: Backend Development (Week 5-10)

### 3.1 Core API Development
- [ ] Set up Express.js/NestJS framework
- [ ] Implement authentication system (JWT)
- [ ] Create user management endpoints
- [ ] Implement authorization middleware
- [ ] Develop CRUD operations for main entities

### 3.2 Database Implementation
- [ ] Create database migrations
- [ ] Implement data models with ORM
- [ ] Set up database indexes for performance
- [ ] Implement data validation layer
- [ ] Create database backup strategy

### 3.3 Business Logic
- [ ] Implement core business rules
- [ ] Create service layer architecture
- [ ] Develop data processing workflows
- [ ] Implement error handling and logging
- [ ] Create API documentation (Swagger)

### 3.4 Integration Services
- [ ] Third-party API integrations
- [ ] Email service integration
- [ ] Payment gateway integration (if applicable)
- [ ] File upload and processing
- [ ] Notification system

## Phase 4: Frontend Development (Week 8-14)

### 4.1 UI Foundation
- [ ] Set up Next.js project structure
- [ ] Configure Tailwind CSS and design system
- [ ] Create reusable UI components
- [ ] Implement responsive layouts
- [ ] Set up routing and navigation

### 4.2 Authentication Flow
- [ ] Create login/register pages
- [ ] Implement protected routes
- [ ] Build password reset flow
- [ ] Add session management
- [ ] Create user profile pages

### 4.3 Core Features
- [ ] Build dashboard with analytics
- [ ] Implement data tables with sorting/filtering
- [ ] Create forms with validation
- [ ] Develop search functionality
- [ ] Build settings and configuration pages

### 4.4 Advanced Features
- [ ] Real-time updates (WebSockets)
- [ ] File upload with progress tracking
- [ ] Export functionality (PDF, Excel)
- [ ] Notification system (toast, alerts)
- [ ] Dark mode implementation

## Phase 5: Testing & Quality Assurance (Week 12-15)

### 5.1 Unit Testing
- [ ] Write backend unit tests (Jest)
- [ ] Write frontend unit tests (Jest, React Testing Library)
- [ ] Achieve 80%+ code coverage
- [ ] Set up test automation

### 5.2 Integration Testing
- [ ] API integration tests
- [ ] Database integration tests
- [ ] Third-party service mocking
- [ ] End-to-end API testing (Postman)

### 5.3 E2E Testing
- [ ] Set up E2E testing framework (Cypress/Playwright)
- [ ] Create test scenarios for critical flows
- [ ] Implement visual regression testing
- [ ] Cross-browser testing

### 5.4 Performance Testing
- [ ] Load testing (Apache JMeter, k6)
- [ ] Stress testing
- [ ] Database query optimization
- [ ] Frontend performance audit
- [ ] API response time optimization

## Phase 6: Security & Compliance (Week 14-16)

### 6.1 Security Implementation
- [ ] Implement input validation and sanitization
- [ ] SQL injection prevention
- [ ] XSS protection
- [ ] CSRF token implementation
- [ ] Rate limiting and DDoS protection

### 6.2 Security Auditing
- [ ] Vulnerability scanning
- [ ] Penetration testing
- [ ] Security code review
- [ ] OWASP compliance check
- [ ] Third-party security audit

### 6.3 Compliance
- [ ] GDPR compliance implementation
- [ ] Privacy policy and terms of service
- [ ] Data retention policies
- [ ] Cookie consent management
- [ ] Accessibility audit (WCAG 2.1)

## Phase 7: Deployment & Launch (Week 16-18)

### 7.1 Pre-Launch
- [ ] Final staging environment testing
- [ ] User acceptance testing (UAT)
- [ ] Performance optimization
- [ ] Documentation finalization
- [ ] Training materials preparation

### 7.2 Production Deployment
- [ ] Database migration to production
- [ ] Deploy backend services
- [ ] Deploy frontend application
- [ ] Configure DNS and SSL certificates
- [ ] Set up monitoring and alerting

### 7.3 Post-Launch
- [ ] Monitor system performance
- [ ] Address any critical issues
- [ ] Gather user feedback
- [ ] Plan for iterative improvements
- [ ] Celebrate launch! 🎉

## Phase 8: Maintenance & Support (Ongoing)

### 8.1 Ongoing Maintenance
- [ ] Regular security updates
- [ ] Dependency updates
- [ ] Performance monitoring
- [ ] Bug fixes and patches
- [ ] Database maintenance

### 8.2 Feature Enhancements
- [ ] Gather user feedback
- [ ] Prioritize new features
- [ ] Iterative development cycles
- [ ] A/B testing for improvements
- [ ] Continuous optimization

## Deliverables
- ✓ Functional application (frontend + backend)
- ✓ Technical documentation
- ✓ User documentation
- ✓ API documentation
- ✓ Deployment guides
- ✓ Testing reports
- ✓ Security audit report

**Total Estimated Duration:** 18 weeks  
**Team Size:** 6-8 members  
**Document Version:** 1.0  
**Last Updated:** ${new Date().toLocaleDateString()}  
**Status:** Under Review`,

      'tasks-list': `# ${projectName} - Detailed Tasks List

## 🔥 High Priority Tasks

### Backend Core
- [ ] **AUTH-001** - Implement JWT authentication system
  - Priority: High | Estimated: 3 days | Assignee: Backend Team
  - Dependencies: None
  - Description: Create secure authentication with access/refresh tokens

- [ ] **AUTH-002** - Build user registration endpoint
  - Priority: High | Estimated: 2 days | Assignee: Backend Team
  - Dependencies: AUTH-001
  - Description: Email validation, password hashing, account creation

- [ ] **DB-001** - Set up PostgreSQL database
  - Priority: High | Estimated: 1 day | Assignee: DevOps Team
  - Dependencies: None
  - Description: Configure production and staging databases

- [ ] **DB-002** - Create initial database schema
  - Priority: High | Estimated: 2 days | Assignee: Backend Team
  - Dependencies: DB-001
  - Description: User, roles, permissions tables with relationships

- [ ] **API-001** - Build RESTful API endpoints for core entities
  - Priority: High | Estimated: 5 days | Assignee: Backend Team
  - Dependencies: DB-002
  - Description: CRUD operations with validation and error handling

### Frontend Core
- [ ] **FE-001** - Set up Next.js project structure
  - Priority: High | Estimated: 1 day | Assignee: Frontend Team
  - Dependencies: None
  - Description: Configure TypeScript, Tailwind, ESLint

- [ ] **FE-002** - Create design system and component library
  - Priority: High | Estimated: 3 days | Assignee: Frontend Team
  - Dependencies: FE-001
  - Description: Buttons, inputs, cards, modals, etc.

- [ ] **FE-003** - Implement authentication pages
  - Priority: High | Estimated: 2 days | Assignee: Frontend Team
  - Dependencies: FE-002, AUTH-001
  - Description: Login, register, forgot password pages

- [ ] **FE-004** - Build main dashboard layout
  - Priority: High | Estimated: 3 days | Assignee: Frontend Team
  - Dependencies: FE-003
  - Description: Navigation, sidebar, header, content area

## ⚡ Medium Priority Tasks

### Backend Features
- [ ] **API-002** - Implement pagination and filtering
  - Priority: Medium | Estimated: 2 days | Assignee: Backend Team
  - Dependencies: API-001
  - Description: Query parameters for sort, filter, pagination

- [ ] **API-003** - Add file upload functionality
  - Priority: Medium | Estimated: 3 days | Assignee: Backend Team
  - Dependencies: API-001
  - Description: S3/MinIO integration with validation

- [ ] **CACHE-001** - Implement Redis caching layer
  - Priority: Medium | Estimated: 2 days | Assignee: Backend Team
  - Dependencies: API-001
  - Description: Cache frequently accessed data

- [ ] **NOTIF-001** - Email notification service
  - Priority: Medium | Estimated: 3 days | Assignee: Backend Team
  - Dependencies: AUTH-002
  - Description: SendGrid/AWS SES integration

### Frontend Features
- [ ] **FE-005** - Build data table component
  - Priority: Medium | Estimated: 3 days | Assignee: Frontend Team
  - Dependencies: FE-004
  - Description: Sortable, filterable, paginated table

- [ ] **FE-006** - Create form components with validation
  - Priority: Medium | Estimated: 2 days | Assignee: Frontend Team
  - Dependencies: FE-002
  - Description: React Hook Form + Zod integration

- [ ] **FE-007** - Implement search functionality
  - Priority: Medium | Estimated: 2 days | Assignee: Frontend Team
  - Dependencies: FE-004
  - Description: Global search with autocomplete

- [ ] **FE-008** - Add real-time notifications
  - Priority: Medium | Estimated: 3 days | Assignee: Frontend Team
  - Dependencies: FE-004
  - Description: Toast notifications and alert system

## 🔵 Low Priority Tasks

### Enhancements
- [ ] **ENH-001** - Dark mode implementation
  - Priority: Low | Estimated: 2 days | Assignee: Frontend Team
  - Dependencies: FE-002
  - Description: Theme switcher with localStorage persistence

- [ ] **ENH-002** - Multi-language support (i18n)
  - Priority: Low | Estimated: 3 days | Assignee: Frontend Team
  - Dependencies: FE-001
  - Description: React-i18next setup with language switcher

- [ ] **ENH-003** - Advanced analytics dashboard
  - Priority: Low | Estimated: 4 days | Assignee: Frontend Team
  - Dependencies: FE-004, API-001
  - Description: Charts, graphs, data visualization

- [ ] **ENH-004** - Export functionality (PDF, Excel)
  - Priority: Low | Estimated: 2 days | Assignee: Backend Team
  - Dependencies: API-001
  - Description: Generate reports in multiple formats

## 🧪 Testing Tasks

- [ ] **TEST-001** - Set up Jest for backend testing
  - Priority: High | Estimated: 1 day | Assignee: Backend Team
  - Dependencies: None
  - Description: Configure test environment and coverage

- [ ] **TEST-002** - Write unit tests for API endpoints
  - Priority: High | Estimated: 5 days | Assignee: Backend Team
  - Dependencies: API-001, TEST-001
  - Description: 80%+ code coverage target

- [ ] **TEST-003** - Set up Cypress for E2E testing
  - Priority: Medium | Estimated: 2 days | Assignee: QA Team
  - Dependencies: FE-004
  - Description: E2E test framework setup

- [ ] **TEST-004** - Create E2E test scenarios
  - Priority: Medium | Estimated: 4 days | Assignee: QA Team
  - Dependencies: TEST-003
  - Description: Critical user flows testing

- [ ] **TEST-005** - Performance testing
  - Priority: Medium | Estimated: 3 days | Assignee: DevOps Team
  - Dependencies: API-001
  - Description: Load testing with k6 or JMeter

## 🔒 Security Tasks

- [ ] **SEC-001** - Implement rate limiting
  - Priority: High | Estimated: 1 day | Assignee: Backend Team
  - Dependencies: API-001
  - Description: Protect against brute force attacks

- [ ] **SEC-002** - Add input validation and sanitization
  - Priority: High | Estimated: 2 days | Assignee: Backend Team
  - Dependencies: API-001
  - Description: Prevent SQL injection and XSS

- [ ] **SEC-003** - Security audit and penetration testing
  - Priority: High | Estimated: 5 days | Assignee: Security Team
  - Dependencies: API-001, FE-004
  - Description: Third-party security assessment

- [ ] **SEC-004** - GDPR compliance implementation
  - Priority: High | Estimated: 3 days | Assignee: Backend Team
  - Dependencies: AUTH-001
  - Description: Data privacy, consent, right to deletion

## 📚 Documentation Tasks

- [ ] **DOC-001** - API documentation (Swagger)
  - Priority: High | Estimated: 2 days | Assignee: Backend Team
  - Dependencies: API-001
  - Description: Complete API reference with examples

- [ ] **DOC-002** - User guide and tutorials
  - Priority: Medium | Estimated: 3 days | Assignee: Technical Writer
  - Dependencies: FE-004
  - Description: Step-by-step user documentation

- [ ] **DOC-003** - Developer documentation
  - Priority: Medium | Estimated: 2 days | Assignee: Tech Lead
  - Dependencies: FE-001, API-001
  - Description: Setup guide, architecture docs, conventions

- [ ] **DOC-004** - Deployment guide
  - Priority: High | Estimated: 1 day | Assignee: DevOps Team
  - Dependencies: None
  - Description: Production deployment procedures

## 🚀 DevOps Tasks

- [ ] **OPS-001** - Set up CI/CD pipeline
  - Priority: High | Estimated: 2 days | Assignee: DevOps Team
  - Dependencies: None
  - Description: GitHub Actions/GitLab CI configuration

- [ ] **OPS-002** - Configure production environment
  - Priority: High | Estimated: 3 days | Assignee: DevOps Team
  - Dependencies: None
  - Description: AWS/Azure infrastructure setup

- [ ] **OPS-003** - Implement monitoring and alerting
  - Priority: High | Estimated: 2 days | Assignee: DevOps Team
  - Dependencies: OPS-002
  - Description: Datadog/New Relic setup

- [ ] **OPS-004** - Database backup and recovery strategy
  - Priority: High | Estimated: 1 day | Assignee: DevOps Team
  - Dependencies: DB-001
  - Description: Automated backups with retention policy

## 📊 Task Summary

- **Total Tasks:** 44
- **High Priority:** 18 tasks
- **Medium Priority:** 14 tasks
- **Low Priority:** 4 tasks
- **Testing:** 5 tasks
- **Security:** 4 tasks
- **Documentation:** 4 tasks
- **DevOps:** 4 tasks

**Estimated Total Effort:** 120-140 person-days  
**Recommended Team Size:** 6-8 people  
**Estimated Duration:** 16-18 weeks  

**Document Version:** 1.0  
**Last Updated:** ${new Date().toLocaleDateString()}  
**Status:** Under Review`
    }

    return templates[type]
  }

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text)
  }

  const downloadDocument = (type: DocumentType, content: string) => {
    const blob = new Blob([content], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${type}-document.txt`
    a.click()
    URL.revokeObjectURL(url)
  }

  const getDocumentByType = (type: DocumentType) => {
    if (!activePlan) return null
    
    switch (type) {
      case 'requirements':
        return activePlan.documents.requirements
      case 'technical-architecture':
        return activePlan.documents.technicalArchitecture
      case 'work-breakdown':
        return activePlan.documents.workBreakdown
      case 'tasks-list':
        return activePlan.documents.tasksList
    }
  }

  const getDocumentStatus = (type: DocumentType): DocumentStatus => {
    const doc = getDocumentByType(type)
    return doc?.status || 'not-started'
  }

  const isDocumentLocked = (type: DocumentType): boolean => {
    if (!activePlan) return true
    return !canGenerateDocument(activePlan.id, type)
  }

  const areAllDocumentsApproved = (): boolean => {
    if (!activePlan) return false
    return DOCUMENT_TEMPLATES.every(template => 
      getDocumentStatus(template.type) === 'approved'
    )
  }

  const handleCreateTeamworkProject = () => {
    if (!areAllDocumentsApproved()) return
    
    // In production, this would create a real Teamwork project
    toast.success('🎉 Creating project in Teamwork.com!', {
      description: 'This will create a new project, upload all approved documents, set up initial tasks, and add team members.',
      duration: 4000,
    })
  }

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Project Plan</h1>
          <p className="text-gray-600">
            Create and manage your project planning documents with AI assistance
          </p>
        </div>
        <div className="flex items-center space-x-3">
          {activePlan && (
            <Button
              onClick={handleCreateTeamworkProject}
              disabled={!areAllDocumentsApproved()}
              variant={areAllDocumentsApproved() ? "default" : "outline"}
              className={areAllDocumentsApproved() ? "bg-green-600 hover:bg-green-700" : ""}
            >
              <CheckSquare className="h-4 w-4 mr-2" />
              Create Project in Teamwork
            </Button>
          )}
          <Button onClick={() => setShowNewPlanModal(true)}>
            <Plus className="h-4 w-4 mr-2" />
            New Project Plan
          </Button>
        </div>
      </div>

      {/* New Plan Modal */}
      {showNewPlanModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <Card className="w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <CardHeader>
              <CardTitle>Create New Project Plan</CardTitle>
              <CardDescription>
                Start a new project plan with AI-generated documents
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-sm font-medium mb-1 block">Project Name *</label>
                <Input
                  placeholder="e.g., E-commerce Platform"
                  value={newPlanName}
                  onChange={(e) => setNewPlanName(e.target.value)}
                />
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">Description</label>
                <textarea
                  className="w-full min-h-[100px] px-3 py-2 border rounded-md"
                  placeholder="Describe your project..."
                  value={newPlanDescription}
                  onChange={(e) => setNewPlanDescription(e.target.value)}
                />
              </div>
              
              {/* File Upload Section */}
              <div>
                <label className="text-sm font-medium mb-2 block">Supporting Documents (Optional)</label>
                <p className="text-xs text-gray-500 mb-2">
                  Upload relevant documents (.txt, .md, .pdf, etc.) to provide more context for AI generation
                </p>
                <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center">
                  <input
                    type="file"
                    id="file-upload"
                    className="hidden"
                    multiple
                    accept=".txt,.md,.pdf,.doc,.docx"
                    onChange={handleFileUpload}
                  />
                  <label
                    htmlFor="file-upload"
                    className="cursor-pointer flex flex-col items-center"
                  >
                    <Upload className="h-10 w-10 text-gray-400 mb-2" />
                    <span className="text-sm text-gray-600">
                      Click to upload or drag and drop
                    </span>
                    <span className="text-xs text-gray-500 mt-1">
                      TXT, MD, PDF up to 10MB each
                    </span>
                  </label>
                </div>

                {/* Uploaded Files List */}
                {supportingFiles.length > 0 && (
                  <div className="mt-3 space-y-2">
                    {supportingFiles.map((file) => (
                      <div
                        key={file.id}
                        className="flex items-center justify-between p-2 bg-gray-50 rounded border"
                      >
                        <div className="flex items-center space-x-2">
                          <FileText className="h-4 w-4 text-blue-600" />
                          <div>
                            <p className="text-sm font-medium">{file.name}</p>
                            <p className="text-xs text-gray-500">
                              {(file.size / 1024).toFixed(2)} KB
                            </p>
                          </div>
                        </div>
                        <button
                          onClick={() => removeFile(file.id)}
                          className="text-red-500 hover:text-red-700"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex space-x-3 pt-4">
                <Button 
                  onClick={handleCreatePlan} 
                  className="flex-1"
                  disabled={!newPlanName.trim()}
                >
                  Create Plan
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    setShowNewPlanModal(false)
                    setNewPlanName('')
                    setNewPlanDescription('')
                    setSupportingFiles([])
                  }}
                  className="flex-1"
                >
                  Cancel
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Plan Selector */}
      {plans.length > 0 && (
        <div className="mb-6">
          <label className="text-sm font-medium mb-2 block">Active Project Plan</label>
          <Button
            variant="outline"
            onClick={() => setShowJumpToModal(true)}
            className="max-w-md w-full justify-between bg-white hover:bg-gray-50 border-gray-300 text-gray-900 font-medium"
          >
            {activePlanId ? plans.find(p => p.id === activePlanId)?.name : "Select a project plan"}
            <svg className="ml-2 h-4 w-4 shrink-0 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </Button>
        </div>
      )}

      {activePlan ? (
        <div className="grid grid-cols-1 gap-6">
          {/* Document Cards */}
          <div className="space-y-4">
            {DOCUMENT_TEMPLATES.map((template) => {
              const Icon = iconMap[template.icon as keyof typeof iconMap]
              const status = getDocumentStatus(template.type)
              const statusInfo = statusConfig[status]
              const StatusIcon = statusInfo.icon
              const document = getDocumentByType(template.type)
              const isLocked = isDocumentLocked(template.type)
              const isGenerating = generatingDoc === template.type

              return (
                <Card key={template.type} className={isLocked ? 'opacity-60' : ''}>
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div className="flex items-start space-x-3">
                        <div className={`p-2 rounded-lg ${isLocked ? 'bg-gray-100' : 'bg-blue-100'}`}>
                          {isLocked ? (
                            <Lock className="h-6 w-6 text-gray-400" />
                          ) : (
                            <Icon className="h-6 w-6 text-blue-600" />
                          )}
                        </div>
                        <div>
                          <CardTitle className="flex items-center space-x-2 text-base">
                            <span>{template.name}</span>
                            <Badge className={statusInfo.color}>
                              <StatusIcon className="h-3 w-3 mr-1" />
                              {statusInfo.label}
                            </Badge>
                          </CardTitle>
                          <CardDescription className="text-xs mt-1">{template.description}</CardDescription>
                          {template.order > 1 && (
                            <p className="text-xs text-gray-400 mt-1">
                              Step {template.order} • Requires previous document approval
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="flex space-x-2">
                      {status === 'not-started' && !isLocked && (
                        <Button
                          onClick={() => handleGenerateDocument(template.type)}
                          disabled={isGenerating}
                          size="sm"
                        >
                          {isGenerating ? (
                            <>
                              <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                              Generating...
                            </>
                          ) : (
                            <>
                              <Sparkles className="h-4 w-4 mr-2" />
                              Generate
                            </>
                          )}
                        </Button>
                      )}

                      {status === 'under-review' && document && (
                        <>
                          <Button
                            onClick={() => router.push(`/workspace/document/${activePlan.id}/${template.type}`)}
                            variant="default"
                            size="sm"
                          >
                            <FileText className="h-4 w-4 mr-2" />
                            Review Document
                          </Button>
                        </>
                      )}

                      {status === 'approved' && document && (
                        <>
                          <Button
                            onClick={() => router.push(`/workspace/document/${activePlan.id}/${template.type}`)}
                            variant="outline"
                            size="sm"
                          >
                            <FileText className="h-4 w-4 mr-2" />
                            View
                          </Button>
                          <Button
                            onClick={() => copyToClipboard(document.content)}
                            variant="outline"
                            size="sm"
                          >
                            <Copy className="h-4 w-4 mr-2" />
                            Copy
                          </Button>
                          <Button
                            onClick={() => downloadDocument(template.type, document.content)}
                            variant="outline"
                            size="sm"
                          >
                            <Download className="h-4 w-4 mr-2" />
                            Download
                          </Button>
                        </>
                      )}

                      {status === 'rejected' && (
                        <Button
                          onClick={() => handleGenerateDocument(template.type)}
                          disabled={isGenerating || isLocked}
                          size="sm"
                        >
                          <RefreshCw className="h-4 w-4 mr-2" />
                          Regenerate
                        </Button>
                      )}

                      {isLocked && status === 'not-started' && (
                        <div className="text-sm text-gray-500 flex items-center">
                          <Lock className="h-4 w-4 mr-2" />
                          Locked - Complete previous step first
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>

        </div>
      ) : (
        <Card>
          <CardContent className="text-center py-12">
            <FileText className="h-16 w-16 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No Project Plans</h3>
            <p className="text-gray-600 mb-4">Create your first project plan to get started</p>
            <Button onClick={() => setShowNewPlanModal(true)}>
              <Plus className="h-4 w-4 mr-2" />
              Create Project Plan
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Jump to Modal */}
      <JumpToModal
        isOpen={showJumpToModal}
        onClose={() => setShowJumpToModal(false)}
        options={plans.map(plan => ({
          id: plan.id,
          title: plan.name,
          description: plan.description,
          type: "project" as const,
          starred: false
        }))}
        onSelect={(option) => {
          setActivePlan(option.id)
        }}
        selectedId={activePlanId || undefined}
      />
    </div>
  )
}