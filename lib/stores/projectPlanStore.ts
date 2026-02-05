import { create } from 'zustand'
import type { ProjectPlan, ProjectPlanDocument, DocumentType, DocumentStatus } from '@/types/project-plan'

interface GenerationStatus {
  artefact: string | null
  status: string | null // "pending", "processing", "complete", "failed"
  message: string | null
}

interface ProjectPlanState {
  plans: ProjectPlan[]
  activePlanId: string | null
  /**
   * Epoch ms of the last successful fetchPlans call.
   * Used to determine if cached plans are stale.
   */
  lastFetched: number | null
  /**
   * Current generation status for displaying progress
   */
  generationStatus: GenerationStatus | null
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
   * Params match the public API: recent, limit, offset, in_teamwork.
   */
  fetchPlans: (params?: { recent?: boolean; limit?: number; offset?: number; in_teamwork?: boolean }) => Promise<void>
  deletePlan: (planId: string) => void
  setActivePlan: (planId: string) => void
  addSupportingDocument: (planId: string, doc: any) => void
  removeSupportingDocument: (planId: string, docId: string) => void
  generateDocument: (planId: string, type: DocumentType, content: string) => void
  updateDocumentStatus: (planId: string, type: DocumentType, status: DocumentStatus, reason?: string) => void
  addModificationRequest: (planId: string, type: DocumentType, request: string) => void
  submitFeedback: (planId: string, type: DocumentType, feedback: string) => Promise<void>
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

const mapDocumentTypeToArtefactSlug = (type: DocumentType): string => {
  switch (type) {
    case 'requirements':
      return 'requirements'
    case 'technical-architecture':
      return 'architecture'
    case 'work-breakdown':
      return 'work-breakdown'
    case 'tasks-list':
      return 'tasks-list'
    case 'research':
      return 'research'
    default:
      return type
  }
}

export const useProjectPlanStore = create<ProjectPlanStore>()(
  (set, get) => ({
      // Initial state
      plans: [],
      activePlanId: null,
      lastFetched: null,
      generationStatus: null,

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
          // Use the original File object directly - this preserves all file data and metadata
          supportingFiles.forEach((f: any) => {
            if (f.file instanceof File) {
              // Use the original File object if available
              form.append('files[]', f.file)
            } else if (f.content) {
              // Fallback: recreate File from content (less ideal but works for text files)
              form.append('files[]', new File([f.content], f.name, { type: f.type || 'application/octet-stream' }))
            }
          })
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
          teamworkProjectId: p.teamwork_project_id ?? null,
          isCreatedInTeamwork: p.is_created_in_teamwork ?? false,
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


      // Fetch plans from backend with pagination
      fetchPlans: async ({ recent = false, limit = 20, offset = 0, in_teamwork } = {}) => {
        try {
          const params = new URLSearchParams()
          if (recent) params.append('recent', 'true')
          if (limit) params.append('limit', limit.toString())
          if (offset) params.append('offset', offset.toString())
          if (in_teamwork !== undefined) params.append('in_teamwork', in_teamwork.toString())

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

              // Determine status based on document state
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
              teamworkProjectId: p.teamwork_project_id ?? null,
              isCreatedInTeamwork: p.is_created_in_teamwork ?? false,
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

      // Submit feedback to backend for document regeneration (async flow with polling)
      submitFeedback: async (planId: string, type: DocumentType, feedback: string) => {
        const stateBefore = get()
        const plan = stateBefore.plans.find(p => p.id === planId)
        if (!plan) {
          throw new Error('Project plan not found')
        }

        const docKey = mapDocumentTypeToKey(type)
        const existingDoc = plan.documents[docKey]
        if (!existingDoc) {
          throw new Error('Document not found for feedback submission')
        }

        const previousDocSnapshot: ProjectPlanDocument = {
          ...existingDoc,
          changeLog: existingDoc.changeLog ? [...existingDoc.changeLog] : [],
        }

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
        const artefactSlug = mapDocumentTypeToArtefactSlug(type)
        const feedbackEndpoint = `${baseUrl}/project-plans/${planId}/feedback/${artefactSlug}`
        const statusEndpointBase = `${baseUrl}/project-plans/${planId}/artefact/${artefactSlug}/status`
        const artefactEndpoint = `${baseUrl}/project-plans/${planId}/artefact/${artefactSlug}`

        // Update local state to reflect feedback submission & pending regeneration
        const feedbackLogEntry = {
          id: Date.now().toString(),
          timestamp: new Date(),
          action: 'feedback-submitted',
          description: feedback,
        }

        set((state) => ({
          plans: state.plans.map(currentPlan => {
            if (currentPlan.id !== planId) return currentPlan

            const doc = currentPlan.documents[docKey]
            if (!doc) return currentPlan

            return {
              ...currentPlan,
              documents: {
                ...currentPlan.documents,
                [docKey]: {
                  ...doc,
                  status: 'generating',
                  changeLog: [...(doc.changeLog || []), feedbackLogEntry],
                },
              },
              updatedAt: new Date(),
            }
          }),
        }))

        set({
          generationStatus: {
            artefact: type,
            status: 'pending',
            message: 'Submitting feedback and starting regeneration...',
          },
        })

        try {
          console.log('[ProjectPlanStore] Submitting feedback', { planId, type, artefact: artefactSlug })

          const res = await fetch(feedbackEndpoint, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
            },
            body: JSON.stringify({ feedback }),
            credentials: 'include',
          })

          if (!res.ok) {
            const msg = await res.text()
            console.error('[ProjectPlanStore] Failed to submit feedback', msg)
            throw new Error(msg || 'Failed to submit feedback')
          }

          const data = await res.json()
          const taskId: string | undefined = data?.task_id
          const responseChangelog: string | undefined = data?.changelog
          const responseArtefact: string = data?.artefact || artefactSlug

          set({
            generationStatus: {
              artefact: responseArtefact,
              status: 'processing',
              message: data?.message || 'Waiting for updated document...',
            },
          })

          const statusEndpoint = taskId
            ? `${statusEndpointBase}?task_id=${encodeURIComponent(taskId)}`
            : statusEndpointBase

          let attempts = 0
          const maxAttempts = 180 // Poll for up to 15 minutes (5s intervals)
          let status = 'processing'
          let statusData: any = null
          const activeStatuses = new Set(['processing', 'pending', 'queued', 'in-progress'])

          while (attempts < maxAttempts && activeStatuses.has(status)) {
            await new Promise(resolve => setTimeout(resolve, 5000))

            const statusRes = await fetch(statusEndpoint, {
              method: 'GET',
              headers: {
                'Content-Type': 'application/json',
                ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
              },
              credentials: 'include',
            })

            if (!statusRes.ok) {
              if (statusRes.status === 404 || statusRes.status === 410) {
                console.log('[ProjectPlanStore] Status endpoint returned 404/410, checking artefact content...')
                const checkRes = await fetch(artefactEndpoint, {
                  method: 'GET',
                  headers: {
                    'Content-Type': 'application/json',
                    ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
                  },
                  credentials: 'include',
                })

                if (checkRes.ok) {
                  const checkData = await checkRes.json()
                  if (checkData.content || checkData.generated) {
                    status = 'complete'
                    statusData = checkData
                    break
                  }
                }
              }

              const msg = await statusRes.text()
              console.error('[ProjectPlanStore] Error checking feedback regeneration status', statusRes.status, msg)
              set({ generationStatus: null })
              throw new Error(msg || `Error checking regeneration status: ${statusRes.status}`)
            }

            statusData = await statusRes.json()
            status = statusData.status || status
            if (!status || typeof status !== 'string') {
              status = 'processing'
            }
            status = status.toLowerCase()

            set({
              generationStatus: {
                artefact: statusData.artefact || responseArtefact,
                status,
                message: statusData.message || null,
              },
            })

            if (status === 'failed') {
              const errorMsg = statusData.error || statusData.message || 'Feedback regeneration failed'
              console.error('[ProjectPlanStore] Feedback regeneration failed', errorMsg)
              set({ generationStatus: null })
              throw new Error(errorMsg)
            }

            attempts++
          }

          if (status !== 'complete') {
            set({ generationStatus: null })
            throw new Error('Feedback regeneration timed out after 15 minutes')
          }

          set({
            generationStatus: {
              artefact: statusData?.artefact || responseArtefact,
              status: 'complete',
              message: 'Regeneration complete! Fetching updated document...',
            },
          })

          const artefactRes = await fetch(artefactEndpoint, {
            method: 'GET',
            headers: {
              'Content-Type': 'application/json',
              ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
            },
            credentials: 'include',
          })

          if (!artefactRes.ok) {
            const msg = await artefactRes.text()
            console.error('[ProjectPlanStore] Failed to fetch regenerated artefact', msg)
            throw new Error(msg || 'Failed to fetch regenerated artefact')
          }

          const artefactData = await artefactRes.json()
          const content: string = artefactData.content ?? ''

          const artefactGenerated =
            typeof artefactData.generated === 'boolean'
              ? artefactData.generated
              : !!artefactData.content

          const statusAfter: DocumentStatus = artefactData.approved
            ? 'approved'
            : artefactGenerated
            ? 'under-review'
            : 'not-started'

          const finalChangelogMessage: string | undefined =
            typeof artefactData.changelog === 'string' ? artefactData.changelog : undefined

          const changeLogTimestamp = Date.now()
          const regeneratedLog = {
            id: changeLogTimestamp.toString(),
            timestamp: new Date(),
            action: 'regenerated',
            description: `Feedback applied: ${feedback}`,
          }

          const backendChangelogEntry =
            responseChangelog && responseChangelog.trim().length > 0
              ? {
                  id: (changeLogTimestamp + 1).toString(),
                  timestamp: new Date(),
                  action: 'updated',
                  description: responseChangelog,
                }
              : null

          const artefactChangelogEntry =
            finalChangelogMessage &&
            (!responseChangelog || responseChangelog !== finalChangelogMessage)
              ? {
                  id: (changeLogTimestamp + 2).toString(),
                  timestamp: new Date(),
                  action: 'updated',
                  description: finalChangelogMessage,
                }
              : null

          set((state) => ({
            plans: state.plans.map(currentPlan => {
              if (currentPlan.id !== planId) return currentPlan

              const doc = currentPlan.documents[docKey]
              if (!doc) return currentPlan

              const currentVersion =
                typeof doc.version === 'number'
                  ? doc.version
                  : typeof previousDocSnapshot.version === 'number'
                  ? previousDocSnapshot.version
                  : 1

              const combinedChangeLog = [
                ...(doc.changeLog || []),
                regeneratedLog,
                ...(backendChangelogEntry ? [backendChangelogEntry] : []),
                ...(artefactChangelogEntry ? [artefactChangelogEntry] : []),
              ]

              return {
                ...currentPlan,
                documents: {
                  ...currentPlan.documents,
                  [docKey]: {
                    ...doc,
                    content,
                    status: statusAfter,
                    version: currentVersion + 1,
                    changeLog: combinedChangeLog,
                  },
                },
                updatedAt: new Date(),
              }
            }),
            generationStatus: null,
          }))
        } catch (error) {
          console.error('[ProjectPlanStore] submitFeedback failed', error)

          set((state) => ({
            plans: state.plans.map(currentPlan => {
              if (currentPlan.id !== planId) return currentPlan

              return {
                ...currentPlan,
                documents: {
                  ...currentPlan.documents,
                  [docKey]: {
                    ...previousDocSnapshot,
                    changeLog: previousDocSnapshot.changeLog
                      ? [...previousDocSnapshot.changeLog]
                      : [],
                  },
                },
                updatedAt: new Date(),
              }
            }),
            generationStatus: null,
          }))

          throw error
        }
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

        // Research and Requirements - can be generated anytime
        if (type === 'research' || type === 'requirements') {
          const docKey = type === 'research' ? 'research' : 'requirements'
          const document = plan.documents[docKey]
          const status = document?.status
          return !status || status === 'not-started' || status === 'rejected'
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
      // New pattern: POST generate → Poll status → GET artefact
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

        // First, check if document exists or generation is needed
        let res = await fetch(endpoint, {
          method: 'GET',
          headers: {
            ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
            'Content-Type': 'application/json',
          },
          credentials: 'include',
        })

        if (!res.ok) {
          const msg = await res.text()
          console.error('[ProjectPlanStore] Failed to fetch research document', msg)
          throw new Error(msg || 'Failed to fetch research document')
        }

        let data = await res.json()

        // If document doesn't exist and hasn't been generated yet, start generation
        if (!data.content && !data.generated) {
          // Initialize status
          set({
            generationStatus: {
              artefact: 'research',
              status: 'pending',
              message: 'Starting generation...',
            },
          })
          
          // Step 1: POST /generate/{artefact} → Returns 202 with task_id
          const generateRes = await fetch(
            `${baseUrl}/project-plans/${planId}/generate/research`,
            {
              method: 'POST',
              headers: {
                ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
                'Content-Type': 'application/json',
              },
              credentials: 'include',
            }
          )

          if (!generateRes.ok) {
            const msg = await generateRes.text()
            console.error('[ProjectPlanStore] Failed to start research generation', msg)
            throw new Error(msg || 'Failed to start generation')
          }

          // Expect 202 Accepted with task_id
          if (generateRes.status !== 202) {
            throw new Error(`Unexpected response status: ${generateRes.status}. Expected 202.`)
          }

          const generateData = await generateRes.json()
          const taskId = generateData.task_id

          // Step 2: Poll GET /artefact/{artefact}/status
          const statusEndpoint = `${baseUrl}/project-plans/${planId}/artefact/research/status`
          let attempts = 0
          const maxAttempts = 180 // Poll for up to 15 minutes (5s intervals)
          let status = 'processing'
          let statusData: any = null
          
          while (attempts < maxAttempts && status === 'processing') {
            await new Promise(resolve => setTimeout(resolve, 5000)) // Wait 5 seconds
            
            const statusRes = await fetch(statusEndpoint, {
              method: 'GET',
              headers: {
                ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
                'Content-Type': 'application/json',
              },
              credentials: 'include',
            })
            
            // If there's an error, check if it's a 404/410 (task cleaned up) - this might mean generation completed
            if (!statusRes.ok) {
              // If status endpoint returns 404/410, the task might be cleaned up because it completed
              // Try to fetch the document directly - if it exists, generation succeeded
              if (statusRes.status === 404 || statusRes.status === 410) {
                console.log('[ProjectPlanStore] Status endpoint returned 404/410, checking if document exists...')
                const checkRes = await fetch(endpoint, {
                  method: 'GET',
                  headers: {
                    ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
                    'Content-Type': 'application/json',
                  },
                  credentials: 'include',
                })
                
                if (checkRes.ok) {
                  // Document exists! Generation succeeded, break out of polling
                  const checkData = await checkRes.json()
                  if (checkData.content || checkData.generated) {
                    console.log('[ProjectPlanStore] Document found after status 404, generation succeeded')
                    status = 'complete'
                    statusData = checkData
                    break
                  }
                }
              }
              
              // If it's not a 404/410, or document doesn't exist, throw error
              const msg = await statusRes.text()
              console.error('[ProjectPlanStore] Error checking research generation status', statusRes.status, msg)
              set({ generationStatus: null }) // Clear status on error
              throw new Error(msg || `Error checking generation status: ${statusRes.status}`)
            }
            
            statusData = await statusRes.json()
            status = statusData.status || 'processing'
            
            // Update generation status for UI
            set({
              generationStatus: {
                artefact: statusData.artefact || 'research',
                status: status,
                message: statusData.message || null,
              },
            })
            
            // Step 3: Handle status
            if (status === 'complete') {
              // Status is complete, proceed to fetch document
              break
            } else if (status === 'failed') {
              // Generation failed, show error and stop polling
              const errorMsg = statusData.error || statusData.message || 'Document generation failed'
              console.error('[ProjectPlanStore] Research generation failed', errorMsg)
              set({ generationStatus: null }) // Clear status on failure
              throw new Error(errorMsg)
            }
            // If status is still "processing", continue polling
            
            attempts++
          }

          // Check if we timed out or didn't get complete status
          if (status !== 'complete') {
            set({ generationStatus: null }) // Clear on timeout
            throw new Error('Document generation timed out after 15 minutes')
          }
          
          // Update status to complete before fetching document
          set({
            generationStatus: {
              artefact: statusData?.artefact || 'research',
              status: 'complete',
              message: 'Generation complete! Fetching document...',
            },
          })

          // Step 4: GET /artefact/{artefact} - Only call this ONCE when complete!
          res = await fetch(endpoint, {
            method: 'GET',
            headers: {
              ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
              'Content-Type': 'application/json',
            },
            credentials: 'include',
          })

          if (!res.ok) {
            const msg = await res.text()
            console.error('[ProjectPlanStore] Failed to fetch research document after generation', msg)
            throw new Error(msg || 'Failed to fetch generated document')
          }

          data = await res.json()
        }

        // Response shape: { artefact, content, generated, approved, changelog }
        const content: string =
          typeof data.content === 'string' && data.content
            ? data.content
            : typeof data.artefact === 'string'
            ? data.artefact
            : ''
        
        // Determine status based on document state from backend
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

        // Clear status after successful completion
        set({ generationStatus: null })
        return content
      },

      // Fetch technical architecture document from backend and persist to store
      // Updated with new polling pattern: POST generate → Poll status → GET artefact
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

        // First, check if document exists or generation is needed
        let res = await fetch(endpoint, {
          method: 'GET',
          headers: {
            ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
            'Content-Type': 'application/json',
          },
          credentials: 'include',
        })

        if (!res.ok) {
          const msg = await res.text()
          console.error('[ProjectPlanStore] Failed to fetch technical architecture document', msg)
          throw new Error(msg || 'Failed to fetch technical architecture document')
        }

        let data = await res.json()

        // If document doesn't exist and hasn't been generated yet, start generation
        if (!data.content && !data.generated) {
          // Initialize status
          set({
            generationStatus: {
              artefact: 'technical-architecture',
              status: 'pending',
              message: 'Starting generation...',
            },
          })
          
          // Step 1: POST /generate/{artefact} → Returns 202 with task_id
          const generateRes = await fetch(
            `${baseUrl}/project-plans/${planId}/generate/architecture`,
            {
              method: 'POST',
              headers: {
                ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
                'Content-Type': 'application/json',
              },
              credentials: 'include',
            }
          )

          if (!generateRes.ok) {
            const msg = await generateRes.text()
            console.error('[ProjectPlanStore] Failed to start architecture generation', msg)
            throw new Error(msg || 'Failed to start generation')
          }

          // Expect 202 Accepted with task_id
          if (generateRes.status !== 202) {
            throw new Error(`Unexpected response status: ${generateRes.status}. Expected 202.`)
          }

          const generateData = await generateRes.json()
          const taskId = generateData.task_id

          // Step 2: Poll GET /artefact/{artefact}/status
          const statusEndpoint = `${baseUrl}/project-plans/${planId}/artefact/architecture/status`
          let attempts = 0
          const maxAttempts = 180 // Poll for up to 15 minutes (5s intervals)
          let status = 'processing'
          let statusData: any = null
          
          while (attempts < maxAttempts && status === 'processing') {
            await new Promise(resolve => setTimeout(resolve, 5000)) // Wait 5 seconds
            
            const statusRes = await fetch(statusEndpoint, {
              method: 'GET',
              headers: {
                ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
                'Content-Type': 'application/json',
              },
              credentials: 'include',
            })
            
            // If there's an error, check if it's a 404/410 (task cleaned up) - this might mean generation completed
            if (!statusRes.ok) {
              // If status endpoint returns 404/410, the task might be cleaned up because it completed
              // Try to fetch the document directly - if it exists, generation succeeded
              if (statusRes.status === 404 || statusRes.status === 410) {
                console.log('[ProjectPlanStore] Status endpoint returned 404/410, checking if document exists...')
                const checkRes = await fetch(endpoint, {
                  method: 'GET',
                  headers: {
                    ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
                    'Content-Type': 'application/json',
                  },
                  credentials: 'include',
                })
                
                if (checkRes.ok) {
                  // Document exists! Generation succeeded, break out of polling
                  const checkData = await checkRes.json()
                  if (checkData.content || checkData.generated) {
                    console.log('[ProjectPlanStore] Document found after status 404, generation succeeded')
                    status = 'complete'
                    statusData = checkData
                    break
                  }
                }
              }
              
              // If it's not a 404/410, or document doesn't exist, throw error
              const msg = await statusRes.text()
              console.error('[ProjectPlanStore] Error checking architecture generation status', statusRes.status, msg)
              set({ generationStatus: null }) // Clear status on error
              throw new Error(msg || `Error checking generation status: ${statusRes.status}`)
            }
            
            statusData = await statusRes.json()
            status = statusData.status || 'processing'
            
            // Update generation status for UI
            set({
              generationStatus: {
                artefact: statusData.artefact || 'technical-architecture',
                status: status,
                message: statusData.message || null,
              },
            })
            
            // Step 3: Handle status
            if (status === 'complete') {
              // Status is complete, proceed to fetch document
              break
            } else if (status === 'failed') {
              // Generation failed, show error and stop polling
              const errorMsg = statusData.error || statusData.message || 'Document generation failed'
              console.error('[ProjectPlanStore] Architecture generation failed', errorMsg)
              set({ generationStatus: null }) // Clear status on failure
              throw new Error(errorMsg)
            }
            // If status is still "processing", continue polling
            
            attempts++
          }

          // Check if we timed out or didn't get complete status
          if (status !== 'complete') {
            set({ generationStatus: null }) // Clear on timeout
            throw new Error('Document generation timed out after 15 minutes')
          }
          
          // Update status to complete before fetching document
          set({
            generationStatus: {
              artefact: statusData?.artefact || 'technical-architecture',
              status: 'complete',
              message: 'Generation complete! Fetching document...',
            },
          })

          // Step 4: GET /artefact/{artefact} - Only call this ONCE when complete!
          res = await fetch(endpoint, {
            method: 'GET',
            headers: {
              ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
              'Content-Type': 'application/json',
            },
            credentials: 'include',
          })

          if (!res.ok) {
            const msg = await res.text()
            console.error('[ProjectPlanStore] Failed to fetch architecture document after generation', msg)
            throw new Error(msg || 'Failed to fetch generated document')
          }

          data = await res.json()
        }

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

        // Clear status after successful completion
        set({ generationStatus: null })
        return content
      },

      // Fetch requirements document from backend and persist to store
      // New pattern: POST generate → Poll status → GET artefact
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

        // First, check if document exists or generation is needed
        let res = await fetch(endpoint, {
          method: 'GET',
          headers: {
            ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
            'Content-Type': 'application/json',
          },
          credentials: 'include',
        })

        if (!res.ok) {
          const msg = await res.text()
          console.error('[ProjectPlanStore] Failed to fetch requirements document', msg)
          throw new Error(msg || 'Failed to fetch requirements document')
        }

        let data = await res.json()

        // If document doesn't exist and hasn't been generated yet, start generation
        if (!data.content && !data.generated) {
          // Initialize status
          set({
            generationStatus: {
              artefact: 'requirements',
              status: 'pending',
              message: 'Starting generation...',
            },
          })
          
          // Step 1: POST /generate/{artefact} → Returns 202 with task_id
          const generateRes = await fetch(
            `${baseUrl}/project-plans/${planId}/generate/requirements`,
            {
              method: 'POST',
              headers: {
                ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
                'Content-Type': 'application/json',
              },
              credentials: 'include',
            }
          )

          if (!generateRes.ok) {
            const msg = await generateRes.text()
            console.error('[ProjectPlanStore] Failed to start requirements generation', msg)
            throw new Error(msg || 'Failed to start generation')
          }

          // Expect 202 Accepted with task_id
          if (generateRes.status !== 202) {
            throw new Error(`Unexpected response status: ${generateRes.status}. Expected 202.`)
          }

          const generateData = await generateRes.json()
          const taskId = generateData.task_id

          // Step 2: Poll GET /artefact/{artefact}/status
          const statusEndpoint = `${baseUrl}/project-plans/${planId}/artefact/requirements/status`
          let attempts = 0
          const maxAttempts = 180 // Poll for up to 15 minutes (5s intervals)
          let status = 'processing'
          let statusData: any = null
          
          while (attempts < maxAttempts && status === 'processing') {
            await new Promise(resolve => setTimeout(resolve, 5000)) // Wait 5 seconds
            
            const statusRes = await fetch(statusEndpoint, {
              method: 'GET',
              headers: {
                ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
                'Content-Type': 'application/json',
              },
              credentials: 'include',
            })
            
            // If there's an error, check if it's a 404/410 (task cleaned up) - this might mean generation completed
            if (!statusRes.ok) {
              // If status endpoint returns 404/410, the task might be cleaned up because it completed
              // Try to fetch the document directly - if it exists, generation succeeded
              if (statusRes.status === 404 || statusRes.status === 410) {
                console.log('[ProjectPlanStore] Status endpoint returned 404/410, checking if document exists...')
                const checkRes = await fetch(endpoint, {
                  method: 'GET',
                  headers: {
                    ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
                    'Content-Type': 'application/json',
                  },
                  credentials: 'include',
                })
                
                if (checkRes.ok) {
                  // Document exists! Generation succeeded, break out of polling
                  const checkData = await checkRes.json()
                  if (checkData.content || checkData.generated) {
                    console.log('[ProjectPlanStore] Document found after status 404, generation succeeded')
                    status = 'complete'
                    statusData = checkData
                    break
                  }
                }
              }
              
              // If it's not a 404/410, or document doesn't exist, throw error
              const msg = await statusRes.text()
              console.error('[ProjectPlanStore] Error checking requirements generation status', statusRes.status, msg)
              set({ generationStatus: null }) // Clear status on error
              throw new Error(msg || `Error checking generation status: ${statusRes.status}`)
            }
            
            statusData = await statusRes.json()
            status = statusData.status || 'processing'
            
            // Update generation status for UI
            set({
              generationStatus: {
                artefact: statusData.artefact || 'requirements',
                status: status,
                message: statusData.message || null,
              },
            })
            
            // Step 3: Handle status
            if (status === 'complete') {
              // Status is complete, proceed to fetch document
              break
            } else if (status === 'failed') {
              // Generation failed, show error and stop polling
              const errorMsg = statusData.error || statusData.message || 'Document generation failed'
              console.error('[ProjectPlanStore] Requirements generation failed', errorMsg)
              set({ generationStatus: null }) // Clear status on failure
              throw new Error(errorMsg)
            }
            // If status is still "processing", continue polling
            
            attempts++
          }

          // Check if we timed out or didn't get complete status
          if (status !== 'complete') {
            set({ generationStatus: null }) // Clear on timeout
            throw new Error('Document generation timed out after 15 minutes')
          }
          
          // Update status to complete before fetching document
          set({
            generationStatus: {
              artefact: statusData?.artefact || 'requirements',
              status: 'complete',
              message: 'Generation complete! Fetching document...',
            },
          })

          // Step 4: GET /artefact/{artefact} - Only call this ONCE when complete!
          res = await fetch(endpoint, {
            method: 'GET',
            headers: {
              ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
              'Content-Type': 'application/json',
            },
            credentials: 'include',
          })

          if (!res.ok) {
            const msg = await res.text()
            console.error('[ProjectPlanStore] Failed to fetch requirements document after generation', msg)
            throw new Error(msg || 'Failed to fetch generated document')
          }

          data = await res.json()
        }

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

        // Clear status after successful completion
        set({ generationStatus: null })
        return content
      },

      // Fetch work breakdown document from backend and persist to store
      // New pattern: POST generate → Poll status → GET artefact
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

        // First, check if document exists or generation is needed
        let res = await fetch(endpoint, {
          method: 'GET',
          headers: {
            ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
            'Content-Type': 'application/json',
          },
          credentials: 'include',
        })

        if (!res.ok) {
          const msg = await res.text()
          console.error('[ProjectPlanStore] Failed to fetch work breakdown document', msg)
          throw new Error(msg || 'Failed to fetch work breakdown document')
        }

        let data = await res.json()

        // If document doesn't exist and hasn't been generated yet, start generation
        if (!data.content && !data.generated) {
          // Initialize status
          set({
            generationStatus: {
              artefact: 'work-breakdown',
              status: 'pending',
              message: 'Starting generation...',
            },
          })
          
          // Step 1: POST /generate/{artefact} → Returns 202 with task_id
          const generateRes = await fetch(
            `${baseUrl}/project-plans/${planId}/generate/work-breakdown`,
            {
              method: 'POST',
              headers: {
                ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
                'Content-Type': 'application/json',
              },
              credentials: 'include',
            }
          )

          if (!generateRes.ok) {
            const msg = await generateRes.text()
            console.error('[ProjectPlanStore] Failed to start work breakdown generation', msg)
            throw new Error(msg || 'Failed to start generation')
          }

          // Expect 202 Accepted with task_id
          if (generateRes.status !== 202) {
            throw new Error(`Unexpected response status: ${generateRes.status}. Expected 202.`)
          }

          const generateData = await generateRes.json()
          const taskId = generateData.task_id

          // Step 2: Poll GET /artefact/{artefact}/status
          const statusEndpoint = `${baseUrl}/project-plans/${planId}/artefact/work-breakdown/status`
          let attempts = 0
          const maxAttempts = 180 // Poll for up to 15 minutes (5s intervals)
          let status = 'processing'
          let statusData: any = null
          
          while (attempts < maxAttempts && status === 'processing') {
            await new Promise(resolve => setTimeout(resolve, 5000)) // Wait 5 seconds
            
            const statusRes = await fetch(statusEndpoint, {
              method: 'GET',
              headers: {
                ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
                'Content-Type': 'application/json',
              },
              credentials: 'include',
            })
            
            // If there's an error, check if it's a 404/410 (task cleaned up) - this might mean generation completed
            if (!statusRes.ok) {
              // If status endpoint returns 404/410, the task might be cleaned up because it completed
              // Try to fetch the document directly - if it exists, generation succeeded
              if (statusRes.status === 404 || statusRes.status === 410) {
                console.log('[ProjectPlanStore] Status endpoint returned 404/410, checking if document exists...')
                const checkRes = await fetch(endpoint, {
                  method: 'GET',
                  headers: {
                    ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
                    'Content-Type': 'application/json',
                  },
                  credentials: 'include',
                })
                
                if (checkRes.ok) {
                  // Document exists! Generation succeeded, break out of polling
                  const checkData = await checkRes.json()
                  if (checkData.content || checkData.generated) {
                    console.log('[ProjectPlanStore] Document found after status 404, generation succeeded')
                    status = 'complete'
                    statusData = checkData
                    break
                  }
                }
              }
              
              // If it's not a 404/410, or document doesn't exist, throw error
              const msg = await statusRes.text()
              console.error('[ProjectPlanStore] Error checking work breakdown generation status', statusRes.status, msg)
              set({ generationStatus: null }) // Clear status on error
              throw new Error(msg || `Error checking generation status: ${statusRes.status}`)
            }
            
            statusData = await statusRes.json()
            status = statusData.status || 'processing'
            
            // Update generation status for UI
            set({
              generationStatus: {
                artefact: statusData.artefact || 'work-breakdown',
                status: status,
                message: statusData.message || null,
              },
            })
            
            // Step 3: Handle status
            if (status === 'complete') {
              // Status is complete, proceed to fetch document
              break
            } else if (status === 'failed') {
              // Generation failed, show error and stop polling
              const errorMsg = statusData.error || statusData.message || 'Document generation failed'
              console.error('[ProjectPlanStore] Work breakdown generation failed', errorMsg)
              set({ generationStatus: null }) // Clear status on failure
              throw new Error(errorMsg)
            }
            // If status is still "processing", continue polling
            
            attempts++
          }

          // Check if we timed out or didn't get complete status
          if (status !== 'complete') {
            set({ generationStatus: null }) // Clear on timeout
            throw new Error('Document generation timed out after 15 minutes')
          }
          
          // Update status to complete before fetching document
          set({
            generationStatus: {
              artefact: statusData?.artefact || 'work-breakdown',
              status: 'complete',
              message: 'Generation complete! Fetching document...',
            },
          })

          // Step 4: GET /artefact/{artefact} - Only call this ONCE when complete!
          res = await fetch(endpoint, {
            method: 'GET',
            headers: {
              ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
              'Content-Type': 'application/json',
            },
            credentials: 'include',
          })

          if (!res.ok) {
            const msg = await res.text()
            console.error('[ProjectPlanStore] Failed to fetch work breakdown document after generation', msg)
            throw new Error(msg || 'Failed to fetch generated document')
          }

          data = await res.json()
        }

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
        const { lastFetched } = get()
        if (lastFetched === null || Date.now() - lastFetched > ttl) {
          await get().fetchPlans()
        }
      },
  })
)
