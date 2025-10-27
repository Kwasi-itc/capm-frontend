'use client'

import { useState, useEffect } from 'react'
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { useParams, useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { useProjectPlanStore } from '@/lib/stores/projectPlanStore'
import type { DocumentType } from '@/types/project-plan'
import {
  ArrowLeft,
  Check,
  Sparkles,
  Send,
  Copy,
  Download,
  Clock,
  MessageSquare,
  Loader2
} from 'lucide-react'

import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

const statusConfig = {
  'not-started': { label: 'Not Started', color: 'bg-gray-100 text-gray-800' },
  'generating': { label: 'Generating...', color: 'bg-blue-100 text-blue-800' },
  'under-review': { label: 'Under Review', color: 'bg-yellow-100 text-yellow-800' },
  'approved': { label: 'Approved', color: 'bg-green-100 text-green-800' },
}

// Helper to turn a doc type slug into "Title Case" (eg "work-breakdown" ➜ "Work Breakdown")
const formatDocType = (slug: string) =>
  slug
    .replace(/-/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())

function InnerDocumentViewPage() {
  const params = useParams()
  const router = useRouter()
  const planId = params.planId as string
  const docType = params.docType as DocumentType

  const { plans, updateDocumentStatus, addModificationRequest, generateDocument, canGenerateDocument, fetchResearchDocument, fetchTechnicalArchitectureDocument, fetchRequirementsDocument, fetchWorkBreakdownDocument, fetchPlans } = useProjectPlanStore()
  const [modificationRequest, setModificationRequest] = useState('')
  const [showModificationInput, setShowModificationInput] = useState(false)
  const [copySuccess, setCopySuccess] = useState(false)
  const [isGenerating, setIsGenerating] = useState(false)
  const [isEditing, setIsEditing] = useState(false)
  // editable document text shown in the in-page editor
  const [editableContent, setEditableContent] = useState<string>('')

  // Keep project plans fresh with React Query
  useQuery({
    queryKey: ['project-plans'],
    queryFn: async () => {
      await fetchPlans()
    },
    refetchOnWindowFocus: true,
    staleTime: 5 * 60 * 1000,            // 5 minutes cache
  })

  const plan = plans.find(p => p.id === planId)
  
  const getDocumentByType = (type: DocumentType) => {
    if (!plan) return null
    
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

  const document = getDocumentByType(docType)

  // keep editableContent in sync with the current document
  useEffect(() => {
    if (document?.content) {
      setEditableContent(document.content)
    }
  }, [document])

  const handleGenerate = async () => {
    setIsGenerating(true)

    try {
      switch (docType) {
        case 'research':
          await fetchResearchDocument(planId)
          break
        case 'technical-architecture':
          await fetchTechnicalArchitectureDocument(planId)
          break
        case 'requirements':
          await fetchRequirementsDocument(planId)
          break
        case 'work-breakdown':
          await fetchWorkBreakdownDocument(planId)
          break
        default:
          console.warn(`No fetch method implemented for document type: ${docType}`)
          break
      }
    } catch (error) {
      console.error('Error generating/fetching document:', error)
      alert('Failed to generate or fetch document. Please try again.')
    } finally {
      setIsGenerating(false)
    }
  }

  // Auto-generate document if it doesn't exist
  useEffect(() => {
    if (!plan) return
    if (document) return
    if (isGenerating) return
    if (!canGenerateDocument(planId, docType)) return

    // Auto-trigger generation
    handleGenerate()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plan, document, docType, planId])

  if (!plan) {
    return (
      <div className="p-6">
        <Button variant="outline" onClick={() => router.push('/workspace')}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Workspace
        </Button>
        <div className="mt-8 text-center">
          <p className="text-gray-600">Plan not found</p>
        </div>
      </div>
    )
  }

  // Show generating state when document doesn't exist yet
  if (!document) {
    const canGenerate = canGenerateDocument(planId, docType)
    
    return (
      <div className="min-h-screen bg-gray-50">
        {/* Header */}
        <div className="bg-white border-b sticky top-0 z-10">
          <div className="max-w-7xl mx-auto px-6 py-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-4">
                <Button variant="ghost" onClick={() => router.push(`/workspace/plans/${planId}`)}>
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Back
                </Button>
                <div className="h-8 w-px bg-gray-300"></div>
                <div>
                  <h1 className="text-xl font-bold text-gray-900">{`${formatDocType(docType)} Document`}</h1>
                  <p className="text-sm text-gray-600">{plan.name}</p>
                </div>
              </div>
              
              <div className="flex items-center space-x-3">
                {isGenerating && (
                  <Badge className="bg-blue-100 text-blue-800">
                    Generating...
                  </Badge>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Main Content */}
        <div className="max-w-4xl mx-auto px-6 py-12">
          <Card>
            <CardContent className="p-12 text-center">
              {isGenerating ? (
                <>
                  <Loader2 className="h-16 w-16 text-blue-600 animate-spin mx-auto mb-6" />
                  <h2 className="text-2xl font-bold text-gray-900 mb-3">
                    Generating Your Document
                  </h2>
                  <p className="text-gray-600 mb-6">
                    Our AI is creating a comprehensive {formatDocType(docType).toLowerCase()} document based on your project details.
                    This may take a minute...
                  </p>
                  <div className="flex items-center justify-center space-x-2 text-sm text-gray-500">
                    <Sparkles className="h-4 w-4" />
                    <span>AI is analyzing your requirements</span>
                  </div>
                </>
              ) : canGenerate ? (
                <>
                  <Sparkles className="h-16 w-16 text-blue-600 mx-auto mb-6" />
                  <h2 className="text-2xl font-bold text-gray-900 mb-3">
                    Generate {formatDocType(docType)} Document
                  </h2>
                  <p className="text-gray-600 mb-6">
                    This document hasn't been generated yet. Click the button below to generate it using AI.
                  </p>
                  <Button onClick={handleGenerate} size="lg" className="bg-blue-600 hover:bg-blue-700">
                    <Sparkles className="h-5 w-5 mr-2" />
                    Generate Document
                  </Button>
                </>
              ) : (
                <>
                  <Clock className="h-16 w-16 text-gray-400 mx-auto mb-6" />
                  <h2 className="text-2xl font-bold text-gray-900 mb-3">
                    Prerequisites Required
                  </h2>
                  <p className="text-gray-600 mb-6">
                    You need to complete the previous documents before generating this one.
                  </p>
                  <Button 
                    variant="outline" 
                    onClick={() => router.push(`/workspace/plans/${planId}`)}
                  >
                    <ArrowLeft className="h-4 w-4 mr-2" />
                    Back to Project Plan
                  </Button>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    )
  }

  const handleApprove = async () => {
    // Resolve access token (same logic used in the store)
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

    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/project-plans/${planId}/approve/${docType}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
          },
          credentials: 'include',
        },
      )

      if (!res.ok) throw new Error(await res.text())

      // Update local state to reflect approval
      updateDocumentStatus(planId, docType, 'approved')

      // Navigate back to the plan overview
      router.push(`/workspace/plans/${planId}`)
    } catch (error) {
      console.error('Failed to approve document', error)
      alert('Failed to approve document. Please try again.')
    }
  }

  const handleRequestModification = () => {
    if (!modificationRequest.trim()) return
    
    // Add modification request to change log
    addModificationRequest(planId, docType, modificationRequest)
    
    // Show success message
    alert(`✅ Modification request logged!\n\n"${modificationRequest}"\n\nThis has been added to the change log. In production, the AI will regenerate the document with your requested changes.`)
    setModificationRequest('')
    setShowModificationInput(false)
  }

  const copyToClipboard = () => {
    navigator.clipboard.writeText(editableContent)
    setCopySuccess(true)
    setTimeout(() => setCopySuccess(false), 2000)
  }

  const downloadDocument = () => {
    // guard for SSR
    if (typeof window === 'undefined') return
    if (!editableContent) return

    const blob = new Blob([editableContent], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)

    const link = window.document.createElement('a')
    link.style.display = 'none'
    link.href = url
    link.download = `${plan.name}-${formatDocType(docType)}.txt`
    window.document.body.appendChild(link)
    link.click()
    window.document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  const statusInfo = statusConfig[document.status]

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <Button variant="ghost" onClick={() => router.push(`/workspace/plans/${planId}`)}>
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back
              </Button>
              <div className="h-8 w-px bg-gray-300"></div>
              <div>
                <h1 className="text-xl font-bold text-gray-900">{`${formatDocType(docType)} Document`}</h1>
                <p className="text-sm text-gray-600">{plan.name}</p>
              </div>
            </div>
            
            <div className="flex items-center space-x-3">
              <Badge className={statusInfo.color}>
                {statusInfo.label}
              </Badge>
              <span className="text-sm text-gray-500">
                Version {document.version}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-6 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Document Content */}
          <div className="lg:col-span-2">
            <Card>
              <CardContent className="p-8">
                <div className="prose prose-sm max-w-none">
                  {/* Edit toggle */}
                  <div className="flex justify-end mb-2">
                    {isEditing ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setIsEditing(false)}
                      >
                        Done
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setIsEditing(true)}
                      >
                        Edit
                      </Button>
                    )}
                  </div>

                  {isEditing ? (
                    <textarea
                      className="w-full h-[60vh] p-4 font-mono text-sm border rounded-md focus:ring-2 focus:ring-blue-500 focus:outline-none whitespace-pre"
                      value={editableContent}
                      onChange={(e) => setEditableContent(e.target.value)}
                    />
                  ) : (
                    <div className="prose prose-sm max-w-none">
                      <ReactMarkdown
                        remarkPlugins={[remarkGfm]}
                        components={{
                          p: ({ node, ...props }) => (
                            <p className="whitespace-pre-wrap" {...props} />
                          ),
                          li: ({ node, ...props }) => (
                            <li className="whitespace-pre-wrap" {...props} />
                          ),
                        }}
                      >
                        {editableContent}
                      </ReactMarkdown>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Actions Sidebar */}
          <div className="lg:col-span-1 space-y-4">
            <div className="sticky top-24 space-y-4">
              {/* Actions Card */}
              {document.status === 'under-review' && (
                <Card>
                  <CardContent className="p-4 space-y-3">
                    <h3 className="font-semibold text-gray-900">Review Actions</h3>
                    
                    <Button
                      onClick={handleApprove}
                      className="w-full bg-green-600 hover:bg-green-700"
                    >
                      <Check className="h-4 w-4 mr-2" />
                      Approve Document
                    </Button>

                    <div className="border-t pt-3 mt-3">
                      {!showModificationInput ? (
                        <Button
                          variant="outline"
                          className="w-full"
                          onClick={() => setShowModificationInput(true)}
                        >
                          <MessageSquare className="h-4 w-4 mr-2" />
                          Request Changes
                        </Button>
                      ) : (
                        <div className="space-y-3">
                          <label className="text-sm font-medium text-gray-900">
                            Describe the changes you need:
                          </label>
                          <textarea
                            className="w-full min-h-[120px] px-4 py-3 text-sm border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                            placeholder="Be specific about what you'd like to change. For example:&#10;&#10;- Add more details about security requirements&#10;- Include specific encryption methods (AES-256, TLS 1.3)&#10;- Expand the performance metrics section&#10;- Add examples for each requirement"
                            value={modificationRequest}
                            onChange={(e) => setModificationRequest(e.target.value)}
                          />
                          <div className="flex space-x-2">
                            <Button
                              onClick={handleRequestModification}
                              disabled={!modificationRequest.trim()}
                              className="flex-1"
                            >
                              <Send className="h-4 w-4 mr-2" />
                              Send Request
                            </Button>
                            <Button
                              variant="outline"
                              onClick={() => {
                                setShowModificationInput(false)
                                setModificationRequest('')
                              }}
                            >
                              Cancel
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              )}

              {document.status === 'approved' && (
                <Card>
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-center space-x-2 text-green-600 bg-green-50 p-3 rounded-lg">
                      <Check className="h-5 w-5" />
                      <span className="text-sm font-semibold">Approved</span>
                    </div>

                    <Button
                      variant="outline"
                      className="w-full"
                      onClick={copyToClipboard}
                    >
                      <Copy className="h-4 w-4 mr-2" />
                      {copySuccess ? 'Copied!' : 'Copy to Clipboard'}
                    </Button>

                    <Button
                      variant="outline"
                      className="w-full"
                      onClick={downloadDocument}
                    >
                      <Download className="h-4 w-4 mr-2" />
                      Download Document
                    </Button>
                  </CardContent>
                </Card>
              )}

            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* Query Client wrapper so React-Query hooks have context                      */
/* -------------------------------------------------------------------------- */

export default function DocumentViewPage() {
  const [queryClient] = useState(() => new QueryClient())

  return (
    <QueryClientProvider client={queryClient}>
      <InnerDocumentViewPage />
    </QueryClientProvider>
  )
}
