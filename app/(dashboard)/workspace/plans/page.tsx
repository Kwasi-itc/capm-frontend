'use client'

import { useState, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useProjectPlanStore } from '@/lib/stores/projectPlanStore'
import { Plus, Upload, X, Search } from 'lucide-react'
import JumpToModal from '@/components/ui/jump-to-modal'
import { toast } from 'sonner'

export default function PlansIndexPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { plans, createPlan, fetchPlans } = useProjectPlanStore()

  const [showNewPlanModal, setShowNewPlanModal] = useState(false)
  const [newPlanName, setNewPlanName] = useState('')
  const [newPlanDescription, setNewPlanDescription] = useState('')
  const [supportingFiles, setSupportingFiles] = useState<any[]>([])
    const [showPlansSheet, setShowPlansSheet] = useState(false)

  // Load plans from backend on first render
  useEffect(() => {
    fetchPlans({ limit: 20, offset: 0 })
  }, [fetchPlans])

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
      const content = await file.text()
      
      newFiles.push({
        id: Date.now().toString() + i,
        name: file.name,
        type: file.type,
        size: file.size,
        content,
        uploadedAt: new Date(),
      })
    }

    setSupportingFiles([...supportingFiles, ...newFiles])
  }

  const removeFile = (fileId: string) => {
    setSupportingFiles(supportingFiles.filter(f => f.id !== fileId))
  }

  const handleCreatePlan = () => {
    if (!newPlanName.trim()) {
      toast.error('Please enter a project name')
      return
    }

    const newPlan = createPlan({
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
                <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center">
                  <Upload className="h-8 w-8 text-gray-400 mx-auto mb-2" />
                  <p className="text-sm text-gray-600 mb-2">
                    Upload documents, specs, or requirements
                  </p>
                  <input
                    type="file"
                    multiple
                    onChange={handleFileUpload}
                    className="hidden"
                    id="file-upload"
                  />
                  <label htmlFor="file-upload">
                    <Button type="button" variant="outline" size="sm" onClick={() => document.getElementById('file-upload')?.click()}>
                      Choose Files
                    </Button>
                  </label>
                </div>

                {supportingFiles.length > 0 && (
                  <div className="space-y-2 mt-3">
                    {supportingFiles.map((file) => (
                      <div
                        key={file.id}
                        className="flex items-center justify-between p-2 bg-gray-50 rounded border border-gray-200"
                      >
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-gray-900 truncate">
                            {file.name}
                          </p>
                          <p className="text-xs text-gray-500">
                            {(file.size / 1024).toFixed(1)} KB
                          </p>
                        </div>
                        <button
                          onClick={() => removeFile(file.id)}
                          className="ml-2 text-red-500 hover:text-red-700"
                        >
                          <X className="h-4 w-4" />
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
                  disabled={!newPlanName.trim()}
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Create Project Plan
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
              <Button
                variant="outline"
                onClick={() => setShowPlansSheet(true)}
              >
                <Search className="h-4 w-4 mr-2" />
                Browse
              </Button>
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
      <JumpToModal
        isOpen={showPlansSheet}
        onClose={() => setShowPlansSheet(false)}
        options={plans.map((plan) => ({
          id: plan.id,
          title: plan.name,
          description: plan.description,
          type: 'project',
        }))}
        onSelect={(option) => {
          router.push(`/workspace/plans/${option.id}`)
          setShowPlansSheet(false)
        }}
        mode="plans"
      />
    </div>
  )
}

