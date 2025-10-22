export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: Date
  documentType?: DocumentType
}

export type DocumentType = 
  | 'requirements'
  | 'technical-architecture'
  | 'work-breakdown'
  | 'tasks-list'
  | 'research'

export interface DocumentTemplate {
  type: DocumentType
  name: string
  description: string
  icon: string
}

export interface GeneratedDocument {
  id: string
  type: DocumentType
  title: string
  content: string
  createdAt: Date
  projectId?: string
}


