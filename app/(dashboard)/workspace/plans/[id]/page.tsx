'use client'

import { useMemo, useState } from 'react'
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { useParams, useRouter } from 'next/navigation'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useProjectPlanStore } from '@/lib/stores/projectPlanStore'
import { DOCUMENT_TEMPLATES, type DocumentType } from '@/types/project-plan'
import { FileText, Code, List, CheckSquare, Book, Lock, Sparkles, Rocket, Loader2, Check } from 'lucide-react'
import { toast } from 'sonner'

const iconMap = { FileText, Code, List, CheckSquare, Book }

function InnerPlanDetailsPage() {
  const params = useParams()
  const router = useRouter()
  const planId = params.id as string
  const { plans, deletePlan, fetchPlans } = useProjectPlanStore()

  // Keep project plans fresh with React-Query (only fetch plans not in Teamwork)
  useQuery({
    queryKey: ['project-plans'],
    queryFn: async () => {
      await fetchPlans({ in_teamwork: false })
    },
    refetchOnWindowFocus: true,
    staleTime: 5 * 60 * 1000,
  })
  const [isCreating, setIsCreating] = useState(false)
  const [loadingMessage, setLoadingMessage] = useState('Creating in Teamwork...')

  const plan = useMemo(() => plans.find(p => p.id === planId) || null, [plans, planId])

  // Check if all 3 required documents are approved (before early return to avoid hook order issues)
  const allDocumentsApproved = useMemo(() => {
    if (!plan) return false
    return (
      plan.documents.requirements?.status === 'approved' &&
      plan.documents.technicalArchitecture?.status === 'approved' &&
      plan.documents.workBreakdown?.status === 'approved'
    )
  }, [plan])

  if (!plan) {
    return (
      <div className="p-6 max-w-6xl mx-auto">
        <h1 className="text-2xl font-bold">Plan not found</h1>
        <p className="text-gray-600 mt-2">The requested plan does not exist.</p>
      </div>
    )
  }

  const getDocumentByType = (type: DocumentType) => {
    switch (type) {
      case 'requirements':
        return plan.documents.requirements
      case 'technical-architecture':
        return plan.documents.technicalArchitecture
      case 'work-breakdown':
        return plan.documents.workBreakdown
      case 'tasks-list':
        return plan.documents.tasksList
      case 'research':
        return plan.documents.research
    }
  }

  const getStatus = (type: DocumentType) => getDocumentByType(type)?.status || 'not-started'

  // Handle click on a document card
  const handleCardClick = (type: DocumentType) => {
    router.push(`/workspace/document/${plan.id}/${type}`)
  }

  const handleCreateProject = async () => {
    if (!allDocumentsApproved) return

    setIsCreating(true)
    
    try {
      // Get access token
      let accessToken: string | null = null
      if (typeof window !== 'undefined') {
        accessToken = localStorage.getItem('accessToken') ?? 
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
      
      const response = await fetch(`${baseUrl}/project-plans/${planId}/create-teamwork`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
        credentials: 'include',
      })

      if (!response.ok) {
        const errorMsg = await response.text()
        throw new Error(errorMsg || 'Failed to create project in Teamwork')
      }
      
      const data = await response.json()
      console.log('Project created in Teamwork:', data)

      // Refresh the plans to get updated isCreatedInTeamwork status (fetch all to see the newly created one)
      // Note: We don't pass in_teamwork parameter to get all plans
      await fetchPlans()

      // Show success message
      toast.success('Project created in Teamwork!', {
        description: `"${plan.name}" has been created in Teamwork, documents and tasks have been attached`,
      })
      
      // Redirect to workspace plans
      router.push('/workspace/plans')
    } catch (error) {
      console.error('Error creating project:', error)
      toast.error('Failed to create project in Teamwork', {
        description: error instanceof Error ? error.message : 'Please try again.',
      })
    } finally {
      setIsCreating(false)
    }
  }

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900">{plan.name}</h1>
        <p className="text-gray-600 mt-1">{plan.description || 'No description provided'}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Documents */}
        <div className="space-y-4 lg:col-span-2">
          {[...DOCUMENT_TEMPLATES].sort((a, b) => a.order - b.order).map((t) => {
            const Icon = iconMap[t.icon as keyof typeof iconMap]
            const doc = getDocumentByType(t.type)
            const status = getStatus(t.type)
            return (
              <Card
                key={t.type}
                className="cursor-pointer hover:shadow-md transition-shadow"
                onClick={() => router.push(`/workspace/document/${plan.id}/${t.type}`)}
              >
                <CardHeader>
                  <div className="flex items-start space-x-3">
                    <div className="p-2 rounded-lg bg-blue-100">
                      <Icon className="h-6 w-6 text-blue-600" />
                    </div>
                    <div className="flex-1">
                      <CardTitle className="text-base">{t.name}</CardTitle>
                      <CardDescription className="text-xs mt-1">{t.description}</CardDescription>
                      {t.order > 1 && (
                        <p className="text-xs text-gray-400 mt-1">Step {t.order} • Requires previous document approval</p>
                      )}
                    </div>
                    <div className="ml-auto">
                      <Badge variant="secondary" className="capitalize">{status.replace('-', ' ')}</Badge>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  {!doc && (
                    <div className="text-sm text-gray-500 flex items-center">
                      <Sparkles className="h-4 w-4 mr-2" />
                      Not generated yet
                    </div>
                  )}
                </CardContent>
              </Card>
            )
          })}
        </div>

        {/* Summary */}
        <div>
          <Card>
            <CardHeader>
              <CardTitle>Plan Summary</CardTitle>
              <CardDescription>Overview</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4 text-sm text-gray-600">
                <div>
                  <div className="font-medium text-gray-900 mb-2">Progress</div>
                  <div className="h-2 rounded bg-gray-100 overflow-hidden">
                    <div
                      className="h-2 bg-blue-600 transition-all"
                      style={{ width: `${Math.round((DOCUMENT_TEMPLATES.filter(t => t.type !== 'research' && getStatus(t.type) === 'approved').length / DOCUMENT_TEMPLATES.filter(t => t.type !== 'research').length) * 100)}%` }}
                    />
                  </div>
                  <div className="text-xs text-gray-500 mt-1">
                    {DOCUMENT_TEMPLATES.filter(t => t.type !== 'research' && getStatus(t.type) === 'approved').length} of {DOCUMENT_TEMPLATES.filter(t => t.type !== 'research').length} approved
                  </div>
                </div>

                {allDocumentsApproved && (
                  <div className="pt-3 border-t">
                    {plan.isCreatedInTeamwork ? (
                      <>
                        <div className="flex items-center space-x-2 text-blue-600 bg-blue-50 p-3 rounded-lg mb-3">
                          <Check className="h-5 w-5" />
                          <span className="text-sm font-semibold">Project created in Teamwork</span>
                        </div>
                        <Button
                          disabled={true}
                          className="w-full bg-gray-400 text-gray-700 cursor-not-allowed"
                        >
                          <Rocket className="h-4 w-4 mr-2" />
                          Project created in Teamwork
                        </Button>
                        <p className="text-xs text-gray-500 mt-2 text-center">
                          This project has already been created in Teamwork
                        </p>
                      </>
                    ) : (
                      <>
                        <div className="flex items-center space-x-2 text-green-600 bg-green-50 p-3 rounded-lg mb-3">
                          <Check className="h-5 w-5" />
                          <span className="text-sm font-semibold">All Documents Approved!</span>
                        </div>
                        <Button
                          onClick={handleCreateProject}
                          disabled={isCreating}
                          className="w-full bg-blue-600 hover:bg-blue-700"
                        >
                          {isCreating ? (
                            <>
                              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                              {loadingMessage}
                            </>
                          ) : (
                            <>
                              <Rocket className="h-4 w-4 mr-2" />
                              Create Project in Teamwork
                            </>
                          )}
                        </Button>
                        <p className="text-xs text-gray-500 mt-2 text-center">
                          This will create the project in Teamwork, attach documents, and create tasks
                        </p>
                      </>
                    )}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}


/* -------------------------------------------------------------------------- */
/* Query Client wrapper so React-Query hooks have context                      */
/* -------------------------------------------------------------------------- */

export default function PlanDetailsPage() {
  const [queryClient] = useState(() => new QueryClient())

  return (
    <QueryClientProvider client={queryClient}>
      <InnerPlanDetailsPage />
    </QueryClientProvider>
  )
}
