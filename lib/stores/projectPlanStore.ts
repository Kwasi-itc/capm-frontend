import { create } from 'zustand'
import type { ProjectPlan, ProjectPlanDocument, DocumentType, DocumentStatus } from '@/types/project-plan'

interface ProjectPlanState {
  plans: ProjectPlan[]
  activePlanId: string | null
  /**
   * Epoch ms of the last successful fetchPlans call.
   * Used to determine if cached plans are stale.
   */
  lastFetched: number | null
}

interface ProjectPlanActions {
  /**
   * Create a project plan in the backend then store it locally.
   * Returns the created plan.
   */
  createPlan: (
    params: { name: string; description: string; supportingFiles?: any[] },
  ) => Promise<ProjectPlan>
  /**
   * Load project plans from backend.
   * Params match the public API: recent, limit, offset.
   */
  fetchPlans: (params?: { recent?: boolean; limit?: number; offset?: number }) => Promise<void>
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
  /**
   * Fetch or generate a research document for the given plan and
   * return the markdown/plain-text content.
   *
   * – If the research artefact hasn’t been generated yet, a POST request is
   *   issued to /generate/research.
   * – Otherwise, a GET request is issued to /artefact/research to fetch the
   *   previously generated (and possibly approved) content.
   */
  fetchResearchDocument: (planId: string) => Promise<string>
  fetchTechnicalArchitectureDocument: (planId: string) => Promise<string>
  fetchRequirementsDocument: (planId: string) => Promise<string>
  fetchWorkBreakdownDocument: (planId: string) => Promise<string>
  approveDocument: (planId: string, type: DocumentType) => Promise<void>
  /**
   * If cached plans are older than `ttl` (ms) or not fetched yet,
   * automatically calls fetchPlans().
   * Default ttl = 5 minutes.
   */
  refreshPlansIfStale: (ttl?: number) => Promise<void>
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
  (set, get) => ({
      // Initial state
      plans: [],
      activePlanId: null,
      lastFetched: null,

      // Actions
      // Create plan in backend (JSON or multipart) then persist in store
      createPlan: async ({ name, description, supportingFiles = [] }) => {
        // Resolve auth token
        let accessToken: string | null = null
        if (typeof window !== 'undefined') {
          accessToken =
            localStorage.getItem('accessToken') ??
            (() => {
              try {
                const persisted = JSON.parse(localStorage.getItem('auth-storage') || '{}')
                return persisted?.state?.accessToken || persisted?.state?.token || null
              } catch {
                return null
              }
            })()
        }

        // Decide payload type
        let body: BodyInit
        let headers: Record<string, string> = {}
        if (supportingFiles.length > 0) {
          const form = new FormData()
          form.append('name', name)
          form.append('description', description)
          supportingFiles.forEach((f: any) => form.append('files[]', new File([f.content], f.name)))
          body = form
          // fetch will set multipart headers automatically
        } else {
          body = JSON.stringify({ name, description })
          headers['Content-Type'] = 'application/json'
        }

        if (accessToken) headers['Authorization'] = `Bearer ${accessToken}`

        console.log('[ProjectPlanStore] Creating project plan', { name, hasFiles: supportingFiles.length > 0 })

        const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/project-plans`, {
          method: 'POST',
          body,
          headers,
          credentials: 'include',
        })

        if (!res.ok) {
          const msg = await res.text()
          console.error('Failed to create project plan', msg)
          throw new Error(msg)
        }

        const p = await res.json()

        // Map response to internal model
        const toPlan = (): ProjectPlan => ({
          id: p.id,
          name: p.name,
          description: p.description ?? '',
          supportingDocuments: (p.supporting_files ?? []).map((file: string) => ({
            id: file,
            name: file.split(/[\\/]/).pop() || file,
            path: file,
          })),
          documents: {
            research: null,
            requirements: null,
            technicalArchitecture: null,
            workBreakdown: null,
            tasksList: null,
          },
          createdAt: new Date(p.created_at ?? Date.now()),
          updatedAt: new Date(p.updated_at ?? Date.now()),
        })

        const newPlan = toPlan()

        set((state) => ({
          plans: [...state.plans, newPlan],
          activePlanId: newPlan.id,
        }))

        return newPlan
      },

      // Public helper: refetch plans when stale (default 5 min)
      refreshPlansIfStale: async (ttl: number = 5 * 60 * 1000) => {
        const { lastFetched, fetchPlans } = get()
        if (!lastFetched || Date.now() - lastFetched > ttl) {
          console.log('[ProjectPlanStore] Cache stale – refetching project plans')
          await fetchPlans()
        }
      },

      // Fetch plans from backend with pagination
      fetchPlans: async ({ recent = false, limit = 20, offset = 0 } = {}) => {
        try {
          const params = new URLSearchParams()
          if (recent) params.append('recent', 'true')
          if (limit) params.append('limit', limit.toString())
          if (offset) params.append('offset', offset.toString())

          // Retrieve saved access token (set at login)
          let accessToken: string | null = null
          if (typeof window !== 'undefined') {
            // 1. Direct key (new workflow)
            accessToken = localStorage.getItem('accessToken')

            // 2. Persisted zustand auth store (fallback)
            if (!accessToken) {
              const persistedAuth = localStorage.getItem('auth-storage')
              if (persistedAuth) {
                try {
                  const parsed = JSON.parse(persistedAuth)
                  accessToken =
                    parsed?.state?.accessToken ||
                    parsed?.state?.token ||
                    null
                } catch {
                  /* ignore parse errors */
                }
              }
            }
          }

          // Logging request details
          console.log('[ProjectPlanStore] Fetching project plans', {
            recent,
            limit,
            offset,
            url: `${process.env.NEXT_PUBLIC_API_URL}/project-plans?${params.toString()}`,
          })

          const res = await fetch(
            `${process.env.NEXT_PUBLIC_API_URL}/project-plans?${params.toString()}`,
            {
              method: 'GET',
              headers: {
                'Content-Type': 'application/json',
                ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
              },
              credentials: 'include',
            },
          )

          if (!res.ok) {
            console.error('Failed to fetch project plans', await res.text())
            return
          }

          const data = await res.json()

          // Logging response size
          console.log(
            '[ProjectPlanStore] Received',
            Array.isArray(data) ? data.length : 0,
            'project plans from API',
          )

          const mappedPlans: ProjectPlan[] = data.map((p: any) => {
            // Helper to map doc fields coming from backend
            const mapDoc = (
              type: DocumentType,
              generated: boolean,
              approved: boolean,
              content: string | null,
            ): ProjectPlanDocument | null => {
              if (!generated && !content) return null

              const status: DocumentStatus = approved
                ? 'approved'
                : generated
                ? 'under-review'
                : 'not-started'

              return {
                id: `${p.id}-${type}`,
                type,
                title: `${type.replace(/-/g, ' ')} Document`,
                content: content ?? '',
                status,
                createdAt: new Date(p.created_at),
                version: 1,
                changeLog: [
                  {
                    id: `${p.id}-${type}-import`,
                    timestamp: new Date(p.created_at),
                    action: 'generated',
                    description: 'Imported from server',
                  },
                ],
              }
            }

            return {
              id: p.id,
              name: p.name,
              description: p.description ?? '',
              supportingDocuments: (p.supporting_files ?? []).map((file: string) => ({
                id: file,
                name: file.split(/[\\/]/).pop() || file,
                path: file,
              })),
              documents: {
                research: mapDoc('research', p.research_generated, p.research_approved, p.research),
                requirements: mapDoc(
                  'requirements',
                  p.requirements_generated,
                  p.requirements_approved,
                  p.requirements,
                ),
                technicalArchitecture: mapDoc(
                  'technical-architecture',
                  p.architecture_generated,
                  p.architecture_approved,
                  p.architecture,
                ),
                workBreakdown: mapDoc(
                  'work-breakdown',
                  p.work_breakdown_generated,
                  p.work_breakdown_approved,
                  p.work_breakdown,
                ),
                tasksList: null, // Not yet returned by backend
              },
              createdAt: new Date(p.created_at),
              updatedAt: new Date(p.updated_at),
            }
          })

          set(() => ({
            plans: mappedPlans,
            activePlanId: mappedPlans[0]?.id ?? null,
            lastFetched: Date.now(),
          }))
        } catch (err) {
          console.error('Error fetching project plans', err)
        }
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

      // Fetch (or generate) research document from backend and persist to store
      fetchResearchDocument: async (planId: string): Promise<string> => {
        const { plans } = get()
        const plan = plans.find(p => p.id === planId)
        if (!plan) {
          throw new Error('Project plan not found')
        }

        const alreadyGenerated = !!plan.documents.research

        // Resolve access token (same logic used elsewhere in this store)
        let accessToken: string | null = null
        if (typeof window !== 'undefined') {
          accessToken =
            localStorage.getItem('accessToken') ??
            (() => {
              try {
                const persisted = JSON.parse(localStorage.getItem('auth-storage') || '{}')
                return persisted?.state?.accessToken || persisted?.state?.token || null
              } catch {
                return null
              }
            })()
        }

        const baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'
        const endpoint = `${baseUrl}/project-plans/${planId}/artefact/research`

        const res = await fetch(endpoint, {
          method: 'GET',
          headers: {
            ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
            'Content-Type': 'application/json',
          },
          credentials: 'include',
        })

        if (!res.ok) {
          const msg = await res.text()
          console.error('[ProjectPlanStore] Failed to fetch/generate research document', msg)
          throw new Error(msg || 'Failed to fetch research document')
        }

        const data = await res.json()

        // Response shape: { artefact, content, generated, approved, changelog }
        const content: string =
          typeof data.content === 'string' && data.content
            ? data.content
            : typeof data.artefact === 'string'
            ? data.artefact
            : ''
        
        const status: DocumentStatus = data.approved
          ? 'approved'
          : data.generated
          ? 'under-review'
          : 'not-started'

        // Persist the retrieved document in the zustand store
        set((state) => ({
          plans: state.plans.map(p => {
            if (p.id !== planId) return p

            const prevDoc = p.documents.research
            const version = prevDoc ? prevDoc.version : 1

            const newDoc: ProjectPlanDocument = {
              id: `${planId}-research`,
              type: 'research',
              title: 'Research Document',
              content,
              status,
              createdAt: prevDoc?.createdAt || new Date(),
              version,
              changeLog: [
                ...(prevDoc?.changeLog || []),
                {
                  id: Date.now().toString(),
                  timestamp: new Date(),
                  action: alreadyGenerated ? 'fetched' : 'generated',
                  description: alreadyGenerated
                    ? 'Fetched existing research document'
                    : 'Research document generated',
                },
              ],
            }

            return {
              ...p,
              documents: {
                ...p.documents,
                research: newDoc,
              },
              updatedAt: new Date(),
            }
          }),
        }))

        return content
      },

      // Fetch technical architecture document from backend and persist to store
      fetchTechnicalArchitectureDocument: async (planId: string): Promise<string> => {
        const { plans } = get()
        const plan = plans.find(p => p.id === planId)
        if (!plan) throw new Error('Project plan not found')

        const alreadyGenerated = !!plan.documents.technicalArchitecture

        // Resolve access token
        let accessToken: string | null = null
        if (typeof window !== 'undefined') {
          accessToken =
            localStorage.getItem('accessToken') ??
            (() => {
              try {
                const persisted = JSON.parse(localStorage.getItem('auth-storage') || '{}')
                return persisted?.state?.accessToken || persisted?.state?.token || null
              } catch {
                return null
              }
            })()
        }

        const baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'
        const endpoint = `${baseUrl}/project-plans/${planId}/artefact/architecture`

        const res = await fetch(endpoint, {
          method: 'GET',
          headers: {
            ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
            'Content-Type': 'application/json',
          },
          credentials: 'include',
        })

        if (!res.ok) throw new Error(await res.text())

        const data = await res.json()
        const content: string = data.content ?? data.artefact ?? ''
        const status: DocumentStatus = data.approved
          ? 'approved'
          : data.generated
          ? 'under-review'
          : 'not-started'

        set((state) => ({
          plans: state.plans.map(p => {
            if (p.id !== planId) return p
            const prevDoc = p.documents.technicalArchitecture
            const version = prevDoc ? prevDoc.version : 1

            const newDoc: ProjectPlanDocument = {
              id: `${planId}-technical-architecture`,
              type: 'technical-architecture',
              title: 'Technical Architecture Document',
              content,
              status,
              createdAt: prevDoc?.createdAt || new Date(),
              version,
              changeLog: [
                ...(prevDoc?.changeLog || []),
                {
                  id: Date.now().toString(),
                  timestamp: new Date(),
                  action: alreadyGenerated ? 'fetched' : 'generated',
                  description: alreadyGenerated
                    ? 'Fetched existing technical architecture document'
                    : 'Technical architecture document generated',
                },
              ],
            }

            return {
              ...p,
              documents: {
                ...p.documents,
                technicalArchitecture: newDoc,
              },
              updatedAt: new Date(),
            }
          }),
        }))

        return content
      },

      // Fetch requirements document from backend and persist to store
      fetchRequirementsDocument: async (planId: string): Promise<string> => {
        const { plans } = get()
        const plan = plans.find(p => p.id === planId)
        if (!plan) throw new Error('Project plan not found')

        const alreadyGenerated = !!plan.documents.requirements

        // Resolve access token
        let accessToken: string | null = null
        if (typeof window !== 'undefined') {
          accessToken =
            localStorage.getItem('accessToken') ??
            (() => {
              try {
                const persisted = JSON.parse(localStorage.getItem('auth-storage') || '{}')
                return persisted?.state?.accessToken || persisted?.state?.token || null
              } catch {
                return null
              }
            })()
        }

        const baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'
        const endpoint = `${baseUrl}/project-plans/${planId}/artefact/requirements`

        const res = await fetch(endpoint, {
          method: 'GET',
          headers: {
            ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
            'Content-Type': 'application/json',
          },
          credentials: 'include',
        })

        if (!res.ok) throw new Error(await res.text())

        const data = await res.json()
        const content: string = data.content ?? data.artefact ?? ''
        const status: DocumentStatus = data.approved
          ? 'approved'
          : data.generated
          ? 'under-review'
          : 'not-started'

        set((state) => ({
          plans: state.plans.map(p => {
            if (p.id !== planId) return p
            const prevDoc = p.documents.requirements
            const version = prevDoc ? prevDoc.version : 1

            const newDoc: ProjectPlanDocument = {
              id: `${planId}-requirements`,
              type: 'requirements',
              title: 'Requirements Document',
              content,
              status,
              createdAt: prevDoc?.createdAt || new Date(),
              version,
              changeLog: [
                ...(prevDoc?.changeLog || []),
                {
                  id: Date.now().toString(),
                  timestamp: new Date(),
                  action: alreadyGenerated ? 'fetched' : 'generated',
                  description: alreadyGenerated
                    ? 'Fetched existing requirements document'
                    : 'Requirements document generated',
                },
              ],
            }

            return {
              ...p,
              documents: {
                ...p.documents,
                requirements: newDoc,
              },
              updatedAt: new Date(),
            }
          }),
        }))

        return content
      },

      // Fetch work breakdown document from backend and persist to store
      fetchWorkBreakdownDocument: async (planId: string): Promise<string> => {
        const { plans } = get()
        const plan = plans.find(p => p.id === planId)
        if (!plan) throw new Error('Project plan not found')

        const alreadyGenerated = !!plan.documents.workBreakdown

        // Resolve access token
        let accessToken: string | null = null
        if (typeof window !== 'undefined') {
          accessToken =
            localStorage.getItem('accessToken') ??
            (() => {
              try {
                const persisted = JSON.parse(localStorage.getItem('auth-storage') || '{}')
                return persisted?.state?.accessToken || persisted?.state?.token || null
              } catch {
                return null
              }
            })()
        }

        const baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'
        const endpoint = `${baseUrl}/project-plans/${planId}/artefact/work-breakdown`

        const res = await fetch(endpoint, {
          method: 'GET',
          headers: {
            ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
            'Content-Type': 'application/json',
          },
          credentials: 'include',
        })

        if (!res.ok) throw new Error(await res.text())

        const data = await res.json()
        const content: string = data.content ?? data.artefact ?? ''
        const status: DocumentStatus = data.approved
          ? 'approved'
          : data.generated
          ? 'under-review'
          : 'not-started'

        set((state) => ({
          plans: state.plans.map(p => {
            if (p.id !== planId) return p
            const prevDoc = p.documents.workBreakdown
            const version = prevDoc ? prevDoc.version : 1

            const newDoc: ProjectPlanDocument = {
              id: `${planId}-work-breakdown`,
              type: 'work-breakdown',
              title: 'Work Breakdown Document',
              content,
              status,
              createdAt: prevDoc?.createdAt || new Date(),
              version,
              changeLog: [
                ...(prevDoc?.changeLog || []),
                {
                  id: Date.now().toString(),
                  timestamp: new Date(),
                  action: alreadyGenerated ? 'fetched' : 'generated',
                  description: alreadyGenerated
                    ? 'Fetched existing work breakdown document'
                    : 'Work breakdown document generated',
                },
              ],
            }

            return {
              ...p,
              documents: {
                ...p.documents,
                workBreakdown: newDoc,
              },
              updatedAt: new Date(),
            }
          }),
        }))

        return content
      },

      // Approve a document by calling backend and update local store
      approveDocument: async (planId: string, type: DocumentType): Promise<void> => {
        // Resolve auth token
        let accessToken: string | null = null
        if (typeof window !== 'undefined') {
          accessToken =
            localStorage.getItem('accessToken') ??
            (() => {
              try {
                const persisted = JSON.parse(localStorage.getItem('auth-storage') || '{}')
                return persisted?.state?.accessToken || persisted?.state?.token || null
              } catch {
                return null
              }
            })()
        }

        const baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'
        const res = await fetch(
          `${baseUrl}/project-plans/${planId}/approve/${type}`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
            },
            credentials: 'include',
          },
        )

        if (!res.ok) {
          const msg = await res.text()
          console.error('[ProjectPlanStore] Failed to approve document', msg)
          throw new Error(msg || 'Failed to approve document')
        }

        // Update local status
        get().updateDocumentStatus(planId, type, 'approved')
      },

      // Public helper: refetch plans when stale (default 5 min)
      refreshPlansIfStale: async (ttl: number = 5 * 60 * 1000) => {
