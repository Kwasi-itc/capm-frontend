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

const iconMap = { FileText, Code, List, CheckSquare, Book }

function InnerPlanDetailsPage() {
  const params = useParams()
  const router = useRouter()
  const planId = params.id as string
  const { plans, deletePlan, fetchPlans } = useProjectPlanStore()

  // Keep project plans fresh with React-Query
  useQuery({
    queryKey: ['project-plans'],
    queryFn: async () => {
      await fetchPlans()
    },
    refetchOnWindowFocus: true,
    staleTime: 5 * 60 * 1000,
  })
  const [isCreating, setIsCreating] = useState(false)

  const plan = useMemo(() => plans.find(p => p.id === planId) || null, [plans, planId])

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

  // Check if all 3 required documents are approved
  const allDocumentsApproved = useMemo(() => {
    return (
      plan.documents.requirements?.status === 'approved' &&
      plan.documents.technicalArchitecture?.status === 'approved' &&
      plan.documents.workBreakdown?.status === 'approved'
    )
  }, [plan])

  const handleCreateProject = async () => {
    if (!allDocumentsApproved) return

    const confirmed = confirm(
      `Create "${plan.name}" as a project in Teamwork?\n\nThis will:\n• Create the project in Teamwork\n• Remove this plan from the Project Plans list\n\nContinue?`
    )

    if (!confirmed) return

    setIsCreating(true)
    try {
      const response = await fetch('/api/teamwork/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: plan.name,
          description: plan.description,
        }),
      })

      if (!response.ok) throw new Error('Failed to create project')

      const data = await response.json()
      console.log('Project created in Teamwork:', data)

      // Remove the plan from project plans
      deletePlan(planId)

      // Redirect to workspace with success message
      alert(`✅ Project "${plan.name}" successfully created in Teamwork!`)
      router.push('/workspace')
    } catch (error) {
      console.error('Error creating project:', error)
      alert('Failed to create project in Teamwork. Please try again.')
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
                    <div>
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
                      style={{ width: `${Math.round((DOCUMENT_TEMPLATES.filter(t => getStatus(t.type) === 'approved').length / DOCUMENT_TEMPLATES.length) * 100)}%` }}
                    />
                  </div>
                  <div className="text-xs text-gray-500 mt-1">
                    {DOCUMENT_TEMPLATES.filter(t => getStatus(t.type) === 'approved').length} of {DOCUMENT_TEMPLATES.length} approved
                  </div>
                </div>

                {allDocumentsApproved && (
                  <div className="pt-3 border-t">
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
                          Creating Project...
                        </>
                      ) : (
                        <>
                          <Rocket className="h-4 w-4 mr-2" />
                          Create Project in Teamwork
                        </>
                      )}
                    </Button>
                    <p className="text-xs text-gray-500 mt-2 text-center">
                      This will create the project in Teamwork and remove it from Project Plans
                    </p>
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
