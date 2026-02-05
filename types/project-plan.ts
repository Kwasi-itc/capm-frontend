export type DocumentStatus = 'not-started' | 'generating' | 'under-review' | 'approved' | 'rejected'

export type DocumentType = 
  | 'requirements'
  | 'technical-architecture'
  | 'work-breakdown'
  | 'tasks-list'
  | 'research'

export interface ChangeLogEntry {
  id: string
  timestamp: Date
  action: 'generated' | 'fetched' | 'modification-requested' | 'approved' | 'rejected' | 'regenerated'
  description: string
  user?: string
}

export interface ProjectPlanDocument {
  id: string
  type: DocumentType
  title: string
  content: string
  status: DocumentStatus
  createdAt: Date
  approvedAt?: Date
  approvedBy?: string
  rejectedReason?: string
  version: number
  changeLog: ChangeLogEntry[]
}

export interface SupportingDocument {
  id: string
  name: string
  type: string
  size: number
  content: string
  uploadedAt: Date
}

export interface ProjectPlan {
  id: string
  name: string
  description: string
  supportingDocuments: SupportingDocument[]
  documents: {
    requirements: ProjectPlanDocument | null
    technicalArchitecture: ProjectPlanDocument | null
    workBreakdown: ProjectPlanDocument | null
    tasksList: ProjectPlanDocument | null
    research: ProjectPlanDocument | null
  }
  teamworkProjectId?: string | null
  isCreatedInTeamwork?: boolean
  createdAt: Date
  updatedAt: Date
}

export interface DocumentTemplate {
  type: DocumentType
  name: string
  description: string
  icon: string
  requiredPreviousDoc?: DocumentType
  order: number
}

export const DOCUMENT_TEMPLATES: DocumentTemplate[] = [
  {
    type: 'requirements',
    name: 'Requirements Document',
    description: 'Comprehensive project requirements and specifications',
    icon: 'FileText',
    requiredPreviousDoc: 'research',
    order: 2,
  },
  {
    type: 'technical-architecture',
    name: 'Technical Architecture',
    description: 'System architecture and technical design specifications',
    icon: 'Code',
    requiredPreviousDoc: 'requirements',
    order: 3,
  },
  {
    type: 'work-breakdown',
    name: 'Work Breakdown Structure',
    description: 'Project tasks, milestones, and deliverables breakdown',
    icon: 'List',
    requiredPreviousDoc: 'technical-architecture',
    order: 4,
  },
  {
    type: 'research',
    name: 'Research Document',
    description: 'Market research, technical analysis, and references',
    icon: 'Book',
    order: 1,
  },
]
