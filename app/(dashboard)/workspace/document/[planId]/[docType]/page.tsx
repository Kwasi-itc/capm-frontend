'use client'

import { useState, useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { useProjectPlanStore } from '@/lib/stores/projectPlanStore'
import type { DocumentType } from '@/types/project-plan'
import {
  ArrowLeft,
  Check,
  X,
  Sparkles,
  Send,
  Copy,
  Download,
  Clock,
  User,
  MessageSquare,
  RefreshCw
} from 'lucide-react'

const statusConfig = {
  'not-started': { label: 'Not Started', color: 'bg-gray-100 text-gray-800' },
  'generating': { label: 'Generating...', color: 'bg-blue-100 text-blue-800' },
  'under-review': { label: 'Under Review', color: 'bg-yellow-100 text-yellow-800' },
  'approved': { label: 'Approved', color: 'bg-green-100 text-green-800' },
  'rejected': { label: 'Rejected', color: 'bg-red-100 text-red-800' },
}

export default function DocumentViewPage() {
  const params = useParams()
  const router = useRouter()
  const planId = params.planId as string
  const docType = params.docType as DocumentType

  const { plans, updateDocumentStatus, addModificationRequest } = useProjectPlanStore()
  const [modificationRequest, setModificationRequest] = useState('')
  const [showModificationInput, setShowModificationInput] = useState(false)
  const [copySuccess, setCopySuccess] = useState(false)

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
    }
  }

  const document = getDocumentByType(docType)

  if (!plan || !document) {
    return (
      <div className="p-6">
        <Button variant="outline" onClick={() => router.push('/workspace')}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Project Plan
        </Button>
        <div className="mt-8 text-center">
          <p className="text-gray-600">Document not found</p>
        </div>
      </div>
    )
  }

  const handleApprove = () => {
    updateDocumentStatus(planId, docType, 'approved')
    setTimeout(() => {
      router.push('/workspace')
    }, 1000)
  }

  const handleReject = () => {
    const reason = prompt('Please provide a reason for rejection:')
    if (reason) {
      updateDocumentStatus(planId, docType, 'rejected', reason)
      setTimeout(() => {
        router.push('/workspace')
      }, 1000)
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
    navigator.clipboard.writeText(document.content)
    setCopySuccess(true)
    setTimeout(() => setCopySuccess(false), 2000)
  }

  const downloadDocument = () => {
    const blob = new Blob([document.content], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${plan.name}-${docType}.txt`
    a.click()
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
              <Button variant="ghost" onClick={() => router.push('/workspace')}>
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back
              </Button>
              <div className="h-8 w-px bg-gray-300"></div>
              <div>
                <h1 className="text-xl font-bold text-gray-900">{document.title}</h1>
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
                  <pre className="whitespace-pre-wrap font-sans text-gray-700 leading-relaxed">
                    {document.content}
                  </pre>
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

                    <Button
                      onClick={handleReject}
                      variant="destructive"
                      className="w-full"
                    >
                      <X className="h-4 w-4 mr-2" />
                      Reject Document
                    </Button>

                    <div className="border-t pt-3">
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

              {document.status === 'rejected' && document.rejectedReason && (
                <Card className="border-red-200">
                  <CardContent className="p-4">
                    <div className="flex items-start space-x-2 text-red-600 mb-3">
                      <X className="h-5 w-5 mt-0.5" />
                      <div>
                        <p className="font-semibold text-sm">Document Rejected</p>
                        <p className="text-sm mt-1">{document.rejectedReason}</p>
                      </div>
                    </div>
                    <Button
                      variant="outline"
                      className="w-full"
                      onClick={() => router.push('/workspace')}
                    >
                      <RefreshCw className="h-4 w-4 mr-2" />
                      Regenerate Document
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

