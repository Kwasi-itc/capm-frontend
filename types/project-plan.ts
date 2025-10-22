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
  action: 'generated' | 'modification-requested' | 'approved' | 'rejected' | 'regenerated'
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
    description: 'Generate a comprehensive project requirements document',
    icon: 'FileText',
    order: 1,
  },
  {
    type: 'technical-architecture',
    name: 'Technical Architecture',
    description: 'Create a detailed technical architecture document',
    icon: 'Code',
    requiredPreviousDoc: 'requirements',
    order: 2,
  },
  {
    type: 'work-breakdown',
    name: 'Work Breakdown Structure',
    description: 'Generate a work breakdown structure for the project',
    icon: 'List',
    requiredPreviousDoc: 'technical-architecture',
    order: 3,
  },
  {
    type: 'research',
    name: 'Research Document',
    description: 'Compile relevant research, background information and references',
    icon: 'Book',
    requiredPreviousDoc: 'work-breakdown',
    order: 4,
  },
]
