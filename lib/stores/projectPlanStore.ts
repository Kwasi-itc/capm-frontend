import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { ProjectPlan, ProjectPlanDocument, DocumentType, DocumentStatus } from '@/types/project-plan'

interface ProjectPlanState {
  plans: ProjectPlan[]
  activePlanId: string | null
}

interface ProjectPlanActions {
  createPlan: (params: { name: string; description: string; supportingFiles?: any[] }) => ProjectPlan
  deletePlan: (planId: string) => void
  setActivePlan: (planId: string) => void
  addSupportingDocument: (planId: string, doc: any) => void
  removeSupportingDocument: (planId: string, docId: string) => void
  generateDocument: (planId: string, type: DocumentType, content: string) => void
  updateDocumentStatus: (planId: string, type: DocumentType, status: DocumentStatus, reason?: string) => void
  addModificationRequest: (planId: string, type: DocumentType, request: string) => void
  regenerateDocument: (planId: string, type: DocumentType) => void
  getActivePlan: () => ProjectPlan | null
  canGenerateDocument: (planId: string, type: DocumentType) => boolean
}

type ProjectPlanStore = ProjectPlanState & ProjectPlanActions

const mapDocumentTypeToKey = (type: DocumentType): keyof ProjectPlan['documents'] => {
  switch (type) {
    case 'requirements':
      return 'requirements'
    case 'technical-architecture':
      return 'technicalArchitecture'
    case 'work-breakdown':
      return 'workBreakdown'
    case 'tasks-list':
      return 'tasksList'
    case 'research':
      return 'research'
  }
}

export const useProjectPlanStore = create<ProjectPlanStore>()(
  persist(
    (set, get) => ({
      // Initial state
      plans: [],
      activePlanId: null,

      // Actions
      createPlan: ({ name, description, supportingFiles = [] }) => {
        const newPlan: ProjectPlan = {
          id: Date.now().toString(),
          name,
          description,
          supportingDocuments: supportingFiles,
          documents: {
            requirements: null,
            technicalArchitecture: null,
            workBreakdown: null,
            tasksList: null,
            research: null,
          },
          createdAt: new Date(),
          updatedAt: new Date(),
        }

        set((state) => ({
          plans: [...state.plans, newPlan],
          activePlanId: newPlan.id,
        }))

        return newPlan
      },

      addSupportingDocument: (planId: string, doc: any) => {
        set((state) => ({
          plans: state.plans.map(plan => 
            plan.id === planId 
              ? { ...plan, supportingDocuments: [...plan.supportingDocuments, doc] }
              : plan
          )
        }))
      },

      removeSupportingDocument: (planId: string, docId: string) => {
        set((state) => ({
          plans: state.plans.map(plan =>
            plan.id === planId
              ? { ...plan, supportingDocuments: plan.supportingDocuments.filter(d => d.id !== docId) }
              : plan
          )
        }))
      },

      deletePlan: (planId: string) => {
        set((state) => ({
          plans: state.plans.filter(p => p.id !== planId),
          activePlanId: state.activePlanId === planId ? null : state.activePlanId,
        }))
      },

      setActivePlan: (planId: string) => {
        set({ activePlanId: planId })
      },

      generateDocument: (planId: string, type: DocumentType, content: string) => {
        set((state) => ({
          plans: state.plans.map(plan => {
            if (plan.id !== planId) return plan

            const docKey = mapDocumentTypeToKey(type)
            const version = plan.documents[docKey] ? plan.documents[docKey]!.version + 1 : 1
            const toTitleCase = (slug: string) =>
              slug
                .replace(/-/g, ' ')
                .replace(/\b\w/g, (c) => c.toUpperCase())
            const newDocument: ProjectPlanDocument = {
              id: Date.now().toString(),
              type,
              title: `${toTitleCase(type)} Document`,
              content,
              status: 'under-review',
              createdAt: new Date(),
              version,
              changeLog: [
                {
                  id: Date.now().toString(),
                  timestamp: new Date(),
                  action: version === 1 ? 'generated' : 'regenerated',
                  description: version === 1 ? 'Document generated' : 'Document regenerated',
                }
              ],
            }

            return {
              ...plan,
              documents: {
                ...plan.documents,
                [docKey]: newDocument,
              },
              updatedAt: new Date(),
            }
          })
        }))
      },

      updateDocumentStatus: (planId: string, type: DocumentType, status: DocumentStatus, reason?: string) => {
        set((state) => ({
          plans: state.plans.map(plan => {
            if (plan.id !== planId) return plan

            const docKey = mapDocumentTypeToKey(type)
            const doc = plan.documents[docKey]
            if (!doc) return plan

            // Create change log entry
            const logEntry: any = {
              id: Date.now().toString(),
              timestamp: new Date(),
              action: status,
              description: status === 'approved' 
                ? 'Document approved' 
                : status === 'rejected'
                ? `Document rejected: ${reason}`
                : 'Status updated',
            }

            const updatedDoc: ProjectPlanDocument = {
              ...doc,
              status,
              ...(status === 'approved' && { approvedAt: new Date() }),
              ...(status === 'rejected' && { rejectedReason: reason }),
              changeLog: [...(doc.changeLog || []), logEntry],
            }

            return {
              ...plan,
              documents: {
                ...plan.documents,
                [docKey]: updatedDoc,
              },
              updatedAt: new Date(),
            }
          })
        }))
      },

      addModificationRequest: (planId: string, type: DocumentType, request: string) => {
        set((state) => ({
          plans: state.plans.map(plan => {
            if (plan.id !== planId) return plan

            const docKey = mapDocumentTypeToKey(type)
            const doc = plan.documents[docKey]
            if (!doc) return plan

            const logEntry: any = {
              id: Date.now().toString(),
              timestamp: new Date(),
              action: 'modification-requested',
              description: request,
            }

            return {
              ...plan,
              documents: {
                ...plan.documents,
                [docKey]: {
                  ...doc,
                  changeLog: [...(doc.changeLog || []), logEntry],
                },
              },
              updatedAt: new Date(),
            }
          })
        }))
      },

      regenerateDocument: (planId: string, type: DocumentType) => {
        set((state) => ({
          plans: state.plans.map(plan => {
            if (plan.id !== planId) return plan

            const docKey = mapDocumentTypeToKey(type)
            const doc = plan.documents[docKey]
            if (!doc) return plan

            return {
              ...plan,
              documents: {
                ...plan.documents,
                [docKey]: {
                  ...doc,
                  status: 'generating',
                },
              },
              updatedAt: new Date(),
            }
          })
        }))
      },

      getActivePlan: () => {
        const { plans, activePlanId } = get()
        return plans.find(p => p.id === activePlanId) || null
      },

      canGenerateDocument: (planId: string, type: DocumentType): boolean => {
        const plan = get().plans.find(p => p.id === planId)
        if (!plan) return false

        // Research (first document) – only when not yet generated or after rejection
        if (type === 'research') {
          const status = plan.documents.research?.status
          return !status || status === 'not-started' || status === 'rejected'
        }

        // Requirements requires approved Research
        if (type === 'requirements') {
          return plan.documents.research?.status === 'approved'
        }

        // Technical Architecture requires approved Requirements
        if (type === 'technical-architecture') {
          return plan.documents.requirements?.status === 'approved'
        }

        // Work Breakdown requires approved Technical Architecture
        if (type === 'work-breakdown') {
          return plan.documents.technicalArchitecture?.status === 'approved'
        }

        // Tasks List still requires approved Technical Architecture
        if (type === 'tasks-list') {
          return plan.documents.technicalArchitecture?.status === 'approved'
        }

        return false
      },
    }),
    {
      name: 'project-plan-storage',
      partialize: (state) => ({
        plans: state.plans,
        activePlanId: state.activePlanId,
      }),
    }
  )
)
