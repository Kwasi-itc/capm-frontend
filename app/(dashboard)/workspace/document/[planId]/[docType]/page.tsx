'use client'

import { useState, useEffect, useMemo } from 'react'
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
  Loader2,
  AlertCircle
} from 'lucide-react'

import ReactMarkdown from 'react-markdown'
import type { Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { toast } from 'sonner'
import { MermaidDiagram } from '@/components/ui/mermaid-diagram'

const MARKDOWN_COMPONENTS: Components = {
  h1: ({ children, ...props }) => (
    <h1 className="text-2xl font-bold mt-6 mb-4 text-gray-900 first:mt-0" {...props}>
      {children}
    </h1>
  ),
  h2: ({ children, ...props }) => (
    <h2 className="text-xl font-bold mt-5 mb-3 text-gray-900" {...props}>
      {children}
    </h2>
  ),
  h3: ({ children, ...props }) => (
    <h3 className="text-lg font-bold mt-4 mb-2 text-gray-900" {...props}>
      {children}
    </h3>
  ),
  h4: ({ children, ...props }) => (
    <h4 className="text-base font-bold mt-3 mb-2 text-gray-900" {...props}>
      {children}
    </h4>
  ),
  h5: ({ children, ...props }) => (
    <h5 className="text-sm font-bold mt-2 mb-2 text-gray-900" {...props}>
      {children}
    </h5>
  ),
  h6: ({ children, ...props }) => (
    <h6 className="text-sm font-semibold mt-2 mb-2 text-gray-900" {...props}>
      {children}
    </h6>
  ),
  p: ({ children, ...props }) => (
    <p className="text-sm leading-relaxed my-3 text-gray-700" {...props}>
      {children}
    </p>
  ),
  ul: ({ children, ...props }) => (
    <ul className="list-disc list-outside my-3 ml-6 space-y-1" {...props}>
      {children}
    </ul>
  ),
  ol: ({ children, ...props }) => (
    <ol className="list-decimal list-outside my-3 ml-6 space-y-1" {...props}>
      {children}
    </ol>
  ),
  li: ({ children, ...props }) => (
    <li className="text-sm text-gray-700 leading-relaxed" {...props}>
      {children}
    </li>
  ),
  code: ({ node, className, children, ...props }: any) => {
    const match = /language-(\w+)/.exec(className || '')
    const isInline = !match

    if (isInline) {
      return (
        <code className="bg-gray-100 text-blue-600 px-1.5 py-0.5 rounded text-sm font-mono" {...props}>
          {children}
        </code>
      )
    }

    const language = match[1]
    if (language === 'mermaid') {
      const mermaidCode = String(children).replace(/\n$/, '')
      return <MermaidDiagram chart={mermaidCode} />
    }

    return (
      <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 my-4 overflow-x-auto">
        <pre className="text-sm font-mono whitespace-pre overflow-x-auto">
          <code className={className} {...props}>
            {children}
          </code>
        </pre>
      </div>
    )
  },
  pre: ({ children, ...props }) => (
    <pre className="bg-gray-50 border border-gray-200 rounded-lg p-4 my-4 overflow-x-auto" {...props}>
      {children}
    </pre>
  ),
  blockquote: ({ children, ...props }) => (
    <blockquote className="border-l-4 border-blue-500 pl-4 italic my-4 text-gray-700 bg-gray-50 py-2 rounded-r" {...props}>
      {children}
    </blockquote>
  ),
  table: ({ children, ...props }) => (
    <div className="overflow-x-auto my-4 border border-gray-300 rounded-lg">
      <table className="min-w-full divide-y divide-gray-200" {...props}>
        {children}
      </table>
    </div>
  ),
  thead: ({ children, ...props }) => (
    <thead className="bg-gray-100" {...props}>
      {children}
    </thead>
  ),
  tbody: ({ children, ...props }) => (
    <tbody className="bg-white divide-y divide-gray-200" {...props}>
      {children}
    </tbody>
  ),
  th: ({ children, ...props }) => (
    <th className="px-4 py-2 text-left text-sm font-semibold text-gray-900" {...props}>
      {children}
    </th>
  ),
  td: ({ children, ...props }) => (
    <td className="px-4 py-2 text-sm text-gray-700" {...props}>
      {children}
    </td>
  ),
  a: ({ children, href, ...props }) => (
    <a
      href={href}
      className="text-blue-600 hover:text-blue-800 underline"
      target={href?.startsWith('http') ? '_blank' : undefined}
      rel={href?.startsWith('http') ? 'noopener noreferrer' : undefined}
      {...props}
    >
      {children}
    </a>
  ),
  strong: ({ children, ...props }) => (
    <strong className="font-bold text-gray-900" {...props}>
      {children}
    </strong>
  ),
  em: ({ children, ...props }) => (
    <em className="italic text-gray-700" {...props}>
      {children}
    </em>
  ),
  hr: ({ ...props }) => <hr className="my-6 border-gray-300" {...props} />,
  img: ({ src, alt, ...props }) => (
    <img
      src={src}
      alt={alt}
      className="max-w-full h-auto rounded-lg my-4 border border-gray-200"
      {...props}
    />
  ),
}

const statusConfig = {
  'not-started': { label: 'Not Started', color: 'bg-gray-100 text-gray-800' },
  'generating': { label: 'Generating...', color: 'bg-blue-100 text-blue-800' },
  'under-review': { label: 'Under Review', color: 'bg-yellow-100 text-yellow-800' },
  'approved': { label: 'Approved', color: 'bg-green-100 text-green-800' },
  'rejected': { label: 'Rejected', color: 'bg-red-100 text-red-800' },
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

  const { plans, updateDocumentStatus, addModificationRequest, submitFeedback, generateDocument, canGenerateDocument, fetchResearchDocument, fetchTechnicalArchitectureDocument, fetchRequirementsDocument, fetchWorkBreakdownDocument, approveDocument, fetchPlans, generationStatus } = useProjectPlanStore()
  const [modificationRequest, setModificationRequest] = useState('')
  const [showModificationInput, setShowModificationInput] = useState(false)
  const [copySuccess, setCopySuccess] = useState(false)
  const [isGenerating, setIsGenerating] = useState(false)
  const [generationError, setGenerationError] = useState<string | null>(null)
  const [isSubmittingFeedback, setIsSubmittingFeedback] = useState(false)
  const [isEditing, setIsEditing] = useState(false)
  // editable document text shown in the in-page editor
  const [editableContent, setEditableContent] = useState<string>('')

  const markdownContent = useMemo(
    () => (
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={MARKDOWN_COMPONENTS}>
        {editableContent || ''}
      </ReactMarkdown>
    ),
    [editableContent]
  )

  // Keep project plans fresh with React Query
  useQuery({
    queryKey: ['project-plans'],
    queryFn: async () => {
      await fetchPlans()
    },
    refetchOnWindowFocus: true,
    staleTime: 10 * 60 * 1000,            // 5 minutes cache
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
      // Clear any error state when document is successfully loaded
      setGenerationError(null)
    }
  }, [document])

  const handleGenerate = async () => {
    setIsGenerating(true)
    setGenerationError(null)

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
      // Success - reset error state
      setGenerationError(null)
    } catch (error) {
      console.error('Error generating/fetching document:', error)
      const errorMessage = error instanceof Error ? error.message : 'Failed to generate or fetch document. Please try again.'
      setGenerationError(errorMessage)
      toast.error('Generation Failed', {
        description: errorMessage,
      })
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
                <Button variant="ghost" onClick={() => router.back()}>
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
                    Generating {generationStatus?.artefact ? formatDocType(generationStatus.artefact) : formatDocType(docType)} Document
                  </h2>
                  {generationStatus?.status && (
                    <div className="flex items-center justify-center mb-4">
                      <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                        generationStatus.status === 'pending' ? 'bg-gray-100 text-gray-800' :
                        generationStatus.status === 'processing' ? 'bg-blue-100 text-blue-800' :
                        generationStatus.status === 'complete' ? 'bg-green-100 text-green-800' :
                        'bg-red-100 text-red-800'
                      }`}>
                        {generationStatus.status === 'pending' ? 'Pending' : 
                         generationStatus.status === 'processing' ? 'Processing' :
                         generationStatus.status === 'complete' ? 'Complete' : 
                         'Failed'}
                      </span>
                    </div>
                  )}
                  <p className="text-gray-600 mb-6 max-w-md mx-auto">
                    {generationStatus?.message || `Our AI is creating a comprehensive ${formatDocType(docType).toLowerCase()} document based on your project details. This may take a minute...`}
                  </p>
                </>
              ) : generationError ? (
                <>
                  <AlertCircle className="h-16 w-16 text-red-600 mx-auto mb-6" />
                  <h2 className="text-2xl font-bold text-gray-900 mb-3">
                    Generation Failed
                  </h2>
                  <p className="text-gray-600 mb-6 max-w-md mx-auto">
                    {generationError}
                  </p>
                  <div className="flex items-center justify-center space-x-3">
                    <Button onClick={handleGenerate} size="lg" className="bg-blue-600 hover:bg-blue-700">
                      <Sparkles className="h-5 w-5 mr-2" />
                      Try Again
                    </Button>
                    <Button 
                      variant="outline" 
                      onClick={() => router.back()}
                      size="lg"
                    >
                      <ArrowLeft className="h-5 w-5 mr-2" />
                      Go Back
                    </Button>
                  </div>
                </>
              ) : canGenerate ? (
                <>
                  <Sparkles className="h-16 w-16 text-blue-600 mx-auto mb-6" />
                  <h2 className="text-2xl font-bold text-gray-900 mb-3">
                    Generate {formatDocType(docType)} Document
                  </h2>
                  <p className="text-gray-600 mb-6">
                    This document hasn&apos;t been generated yet. Click the button below to generate it using AI.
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
                    onClick={() => router.back()}
                  >
                    <ArrowLeft className="h-4 w-4 mr-2" />
                    Back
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
    try {
      await approveDocument(planId, docType)
      toast.success('Document approved successfully!', {
        description: `The ${formatDocType(docType).toLowerCase()} document has been approved.`,
      })
      // Small delay to let user see the toast before navigating
      setTimeout(() => {
        router.push(`/workspace/plans/${planId}`)
      }, 1000)
    } catch (error) {
      console.error('Failed to approve document', error)
      toast.error('Failed to approve document', {
        description: 'Please try again.',
      })
    }
  }

  const handleRequestModification = async () => {
    if (!modificationRequest.trim()) return
    if (isSubmittingFeedback) return
    
    setIsSubmittingFeedback(true)
    
    try {
      // Submit feedback to backend - this will update the document with new content
      await submitFeedback(planId, docType, modificationRequest)
      
      // The submitFeedback function now handles updating the document content
      // So we just need to sync the editableContent if it's different
      
      // Show success message
      toast.success('Changes applied!', {
        description: 'The document has been updated with your requested changes.',
      })
      
      setModificationRequest('')
      setShowModificationInput(false)
    } catch (error) {
      console.error('Failed to submit feedback:', error)
      toast.error('Failed to submit feedback', {
        description: error instanceof Error ? error.message : 'Please try again.',
      })
    } finally {
      setIsSubmittingFeedback(false)
    }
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

  const statusInfo = statusConfig[document.status] || { label: document.status, color: 'bg-gray-100 text-gray-800' }
  const activeGenerationStatuses = new Set(['pending', 'processing', 'queued', 'in-progress'])
  const isFeedbackGenerating =
    document.status === 'generating' ||
    (generationStatus &&
      generationStatus.artefact === docType &&
      generationStatus.status &&
      activeGenerationStatuses.has(generationStatus.status))

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <Button variant="ghost" onClick={() => router.back()}>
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
                {/* Edit toggle */}
                <div className="flex justify-end mb-4">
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
                    className="w-full h-[60vh] p-4 font-mono text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:outline-none whitespace-pre resize-none"
                    value={editableContent}
                    onChange={(e) => setEditableContent(e.target.value)}
                  />
                ) : (
                  <div className="markdown-content">{markdownContent}</div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Actions Sidebar */}
          <div className="lg:col-span-1 space-y-4">
            <div className="sticky top-24 space-y-4">
              {/* Actions Card - Show review actions only for non-research documents */}
              {isFeedbackGenerating && (
                <Card>
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-center gap-3">
                      <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
                      <div>
                        <h3 className="font-semibold text-gray-900">Updating Document</h3>
                        <p className="text-sm text-gray-600">
                          We&apos;re regenerating this document based on your feedback. This can take a couple of minutes.
                        </p>
                      </div>
                    </div>
                    {generationStatus?.message && (
                      <div className="rounded-lg bg-blue-50 border border-blue-100 px-3 py-2 text-sm text-blue-700">
                        {generationStatus.message}
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}

              {!isFeedbackGenerating && document.status === 'under-review' && docType !== 'research' && (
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
                              disabled={!modificationRequest.trim() || isSubmittingFeedback}
                              className="flex-1"
                            >
                              {isSubmittingFeedback ? (
                                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                              ) : (
                                <Send className="h-4 w-4 mr-2" />
                              )}
                              {isSubmittingFeedback ? 'Making changes...' : 'Send Request'}
                            </Button>
                            <Button
                              variant="outline"
                              onClick={() => {
                                setShowModificationInput(false)
                                setModificationRequest('')
                              }}
                              disabled={isSubmittingFeedback}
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

              {/* Research Document Actions - No approval, just request changes */}
              {!isFeedbackGenerating && document.status === 'under-review' && docType === 'research' && (
                <Card>
                  <CardContent className="p-4 space-y-3">
                    <h3 className="font-semibold text-gray-900">Document Actions</h3>
                    
                    <div className="space-y-3">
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
                            placeholder="Be specific about what you'd like to change..."
                            value={modificationRequest}
                            onChange={(e) => setModificationRequest(e.target.value)}
                          />
                          <div className="flex space-x-2">
                            <Button
                              onClick={handleRequestModification}
                              disabled={!modificationRequest.trim() || isSubmittingFeedback}
                              className="flex-1"
                            >
                              {isSubmittingFeedback ? (
                                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                              ) : (
                                <Send className="h-4 w-4 mr-2" />
                              )}
                              {isSubmittingFeedback ? 'Making changes...' : 'Send Request'}
                            </Button>
                            <Button
                              variant="outline"
                              onClick={() => {
                                setShowModificationInput(false)
                                setModificationRequest('')
                              }}
                              disabled={isSubmittingFeedback}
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

              {/* Show copy/download actions for approved documents or research documents */}
              {(document.status === 'approved' || (document.status === 'under-review' && docType === 'research')) && (
                <Card>
                  <CardContent className="p-4 space-y-3">
                    {document.status === 'approved' && (
                      <div className="flex items-center space-x-2 text-green-600 bg-green-50 p-3 rounded-lg">
                        <Check className="h-5 w-5" />
                        <span className="text-sm font-semibold">Approved</span>
                      </div>
                    )}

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
