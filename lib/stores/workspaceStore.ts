import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { ChatMessage, DocumentType, GeneratedDocument } from '@/types/workspace'

interface WorkspaceState {
  messages: ChatMessage[]
  documents: GeneratedDocument[]
  isLoading: boolean
  selectedDocumentType: DocumentType | null
}

interface WorkspaceActions {
  addMessage: (message: Omit<ChatMessage, 'id' | 'timestamp'>) => void
  generateDocument: (type: DocumentType, projectDescription: string) => Promise<void>
  setLoading: (loading: boolean) => void
  setSelectedDocumentType: (type: DocumentType | null) => void
  clearMessages: () => void
  saveDocument: (document: Omit<GeneratedDocument, 'id' | 'createdAt'>) => void
}

type WorkspaceStore = WorkspaceState & WorkspaceActions

export const useWorkspaceStore = create<WorkspaceStore>()(
  persist(
    (set, get) => ({
      // Initial state
      messages: [],
      documents: [],
      isLoading: false,
      selectedDocumentType: null,

      // Actions
      addMessage: (message) => {
        const newMessage: ChatMessage = {
          ...message,
          id: Date.now().toString(),
          timestamp: new Date(),
        }
        
        set((state) => ({
          messages: [...state.messages, newMessage]
        }))
      },

      generateDocument: async (type: DocumentType, projectDescription: string) => {
        set({ isLoading: true })
        
        // Add user message
        get().addMessage({
          role: 'user',
          content: `Generate a ${type.replace('-', ' ')} document for: ${projectDescription}`,
          documentType: type,
        })

        try {
          // Call AI API
          const response = await fetch('/api/ai/generate-document', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              type,
              description: projectDescription,
            }),
          })

          if (!response.ok) {
            throw new Error('Failed to generate document')
          }

          const data = await response.json()
          
          // Add AI response
          get().addMessage({
            role: 'assistant',
            content: data.content,
            documentType: type,
          })

          // Save generated document
          get().saveDocument({
            type,
            title: data.title || `${type.replace('-', ' ')} Document`,
            content: data.content,
          })

        } catch (error) {
          get().addMessage({
            role: 'assistant',
            content: 'Sorry, I encountered an error while generating the document. Please try again.',
          })
        } finally {
          set({ isLoading: false })
        }
      },

      setLoading: (loading) => set({ isLoading: loading }),
      setSelectedDocumentType: (type) => set({ selectedDocumentType: type }),
      clearMessages: () => set({ messages: [] }),

      saveDocument: (document) => {
        const newDocument: GeneratedDocument = {
          ...document,
          id: Date.now().toString(),
          createdAt: new Date(),
        }
        
        set((state) => ({
          documents: [...state.documents, newDocument]
        }))
      },
    }),
    {
      name: 'workspace-storage',
      partialize: (state) => ({
        messages: state.messages,
        documents: state.documents,
      }),
    }
  )
)


