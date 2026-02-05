'use client'

import { useState, useEffect } from 'react'
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { useRouter, useSearchParams } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useProjectPlanStore } from '@/lib/stores/projectPlanStore'
import { Plus, Upload, X, Loader2 } from 'lucide-react'
import { toast } from 'sonner'

function InnerPlansIndexPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { plans, createPlan, fetchPlans } = useProjectPlanStore()

  const [showNewPlanModal, setShowNewPlanModal] = useState(false)
  const [newPlanName, setNewPlanName] = useState('')
  const [newPlanDescription, setNewPlanDescription] = useState('')
  const [supportingFiles, setSupportingFiles] = useState<any[]>([])
  const [isCreating, setIsCreating] = useState(false)

  // Keep project plans fresh with React-Query (only fetch plans not in Teamwork)
  useQuery({
    queryKey: ['project-plans'],
    queryFn: async () => {
      await fetchPlans({ limit: 20, offset: 0, in_teamwork: false })
      return { success: true }
    },
    refetchOnWindowFocus: false, // Prevent excessive refetches
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000, // Keep in cache for 10 minutes
  })

  useEffect(() => {
    const action = searchParams.get('action')
    
    if (action === 'create') {
      setShowNewPlanModal(true)
      // Clean up URL
      router.replace('/workspace/plans', { scroll: false })
    } else if (plans.length === 0) {
      // If no plans exist, show create modal
      setShowNewPlanModal(true)
    }
  }, [plans, searchParams, router, showNewPlanModal])

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files) return

    const newFiles = []
    for (let i = 0; i < files.length; i++) {
      const file = files[i]
      
      // Store the original File object directly - this preserves all file data
      newFiles.push({
        id: Date.now().toString() + i,
        name: file.name,
        type: file.type,
        size: file.size,
        file: file, // Store the original File object
        uploadedAt: new Date(),
      })
    }

    setSupportingFiles([...supportingFiles, ...newFiles])
  }

  const removeFile = (fileId: string) => {
    setSupportingFiles(supportingFiles.filter(f => f.id !== fileId))
  }

  const handleCreatePlan = async () => {
    if (!newPlanName.trim()) {
      toast.error('Please enter a project name')
      return
    }
    setIsCreating(true)
    try {
      const newPlan = await createPlan({
        name: newPlanName,
        description: newPlanDescription,
        supportingFiles,
      })

      toast.success('Project plan created successfully!')

      // Reset form
      setNewPlanName('')
      setNewPlanDescription('')
      setSupportingFiles([])
      setShowNewPlanModal(false)

      // Navigate directly to the new plan’s detail page
      router.push(`/workspace/plans/${newPlan.id}`)
    } catch (e: any) {
      toast.error(e?.message || 'Failed to create project plan')
    } finally {
      setIsCreating(false)
    }
  }

  return (
    <div className="p-6">
      {/* Create New Plan Modal */}
      {showNewPlanModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <Card className="w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <CardHeader>
              <CardTitle>Create New Project Plan</CardTitle>
              <CardDescription>
                Start a new project by providing a name and description. You can also upload supporting files.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col h-full">
              <div className="space-y-4 overflow-y-auto pr-1">
              <div className="space-y-2">
                <label className="text-sm font-medium">Project Name *</label>
                <Input
                  placeholder="e.g., E-commerce Platform"
                  value={newPlanName}
                  onChange={(e) => setNewPlanName(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Description</label>
                <textarea
                  className="w-full min-h-[100px] p-3 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Describe your project..."
                  value={newPlanDescription}
                  onChange={(e) => setNewPlanDescription(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Supporting Files (Optional)</label>
                <div className="flex items-center gap-2">
                  <input
                    type="file"
                    multiple
                    onChange={handleFileUpload}
                    className="hidden"
                    id="file-upload"
                  />
                  <label htmlFor="file-upload" className="flex-1">
                    <Button type="button" variant="outline" size="sm" className="w-full" onClick={() => document.getElementById('file-upload')?.click()}>
                      <Upload className="h-4 w-4 mr-2" />
                      Choose Files
                    </Button>
                  </label>
                </div>

                {supportingFiles.length > 0 && (
                  <div className="space-y-1.5 mt-2">
                    {supportingFiles.map((file) => (
                      <div
                        key={file.id}
                        className="flex items-center justify-between px-2 py-1.5 bg-gray-50 rounded text-sm"
                      >
                        <div className="flex-1 min-w-0">
                          <p className="text-sm text-gray-900 truncate">
                            {file.name}
                          </p>
                          <p className="text-xs text-gray-500">
                            {(file.size / 1024).toFixed(1)} KB
                          </p>
                        </div>
                        <button
                          onClick={() => removeFile(file.id)}
                          className="ml-2 text-red-500 hover:text-red-700 p-1"
                          aria-label="Remove file"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              </div>
              <div className="flex space-x-3 pt-4 sticky bottom-0 bg-white border-t border-gray-200">
                <Button
                  onClick={handleCreatePlan}
                  className="flex-1"
                  disabled={!newPlanName.trim() || isCreating}
                  aria-busy={isCreating}
                >
                  {isCreating ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Creating project plan...
                    </>
                  ) : (
                    <>
                      <Plus className="h-4 w-4 mr-2" />
                      Create Project Plan
                    </>
                  )}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    if (plans.length > 0) {
                      setShowNewPlanModal(false)
                      router.push(`/workspace/plans/${plans[0].id}`)
                    } else {
                      toast.error('Please create a project plan to continue')
                    }
                  }}
                >
                  Cancel
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {plans.length === 0 ? (
        <div className="flex items-center justify-center h-[80vh]">
          <div className="text-center">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">No Project Plans</h2>
            <p className="text-gray-600 mb-6">Create your first project plan to get started</p>
            <Button onClick={() => setShowNewPlanModal(true)}>
              <Plus className="h-4 w-4 mr-2" />
              Create Project Plan
            </Button>
          </div>
        </div>
      ) : (
        <div>
          <div className="flex items-center justify-between mb-6">
            <h1 className="text-2xl font-bold">Project Plans</h1>
            <div className="flex items-center gap-2">
              <Button onClick={() => setShowNewPlanModal(true)}>
                <Plus className="h-4 w-4 mr-2" />
                New Plan
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {plans.map((plan) => (
              <Card
                key={plan.id}
                className="cursor-pointer hover:border-blue-500 transition"
                onClick={() => router.push(`/workspace/plans/${plan.id}`)}
              >
                <CardHeader>
                  <CardTitle>{plan.name}</CardTitle>
                  {plan.description && (
                    <CardDescription>{plan.description}</CardDescription>
                  )}
                </CardHeader>
                <CardContent>
                  <p className="text-xs text-gray-500">
                    Last updated {new Date(plan.updatedAt).toLocaleDateString()}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* Query Client wrapper so React-Query hooks have context                      */
/* -------------------------------------------------------------------------- */

export default function PlansIndexPage() {
  const [queryClient] = useState(() => new QueryClient())

  return (
    <QueryClientProvider client={queryClient}>
      <InnerPlansIndexPage />
    </QueryClientProvider>
  )
}
