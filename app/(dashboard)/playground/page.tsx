'use client'

import { useState, useEffect, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { 
  Send, 
  Plus, 
  Code, 
  Copy, 
  Download, 
  Trash2,
  MessageSquare,
  Sparkles,
  Upload,
  FileText,
  X
} from 'lucide-react'

interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: Date
  language?: string
}

interface Session {
  id: string
  name: string
  messages: Message[]
  createdAt: Date
}

interface UploadedFile {
  id: string
  name: string
  content: string
  type: string
  size: number
}

export default function PlaygroundPage() {
  const [sessions, setSessions] = useState<Session[]>([])
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null)
  const [inputMessage, setInputMessage] = useState('')
  const [context, setContext] = useState('')
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const createNewSession = () => {
    const newSession: Session = {
      id: Date.now().toString(),
      name: `Session ${sessions.length + 1}`,
      messages: [],
      createdAt: new Date()
    }
    setSessions([...sessions, newSession])
    setActiveSessionId(newSession.id)
    setContext('')
  }

  useEffect(() => {
    // Load sessions from localStorage
    const savedSessions = localStorage.getItem('playground-sessions')
    if (savedSessions) {
      const parsed = JSON.parse(savedSessions)
      // Convert date strings back to Date objects
      const sessionsWithDates = parsed.map((s: any) => ({
        ...s,
        createdAt: new Date(s.createdAt),
        messages: s.messages.map((m: any) => ({
          ...m,
          timestamp: new Date(m.timestamp)
        }))
      }))
      setSessions(sessionsWithDates)
      
      // Set first session as active if exists
      if (sessionsWithDates.length > 0 && !activeSessionId) {
        setActiveSessionId(sessionsWithDates[0].id)
      }
    } else {
      // Create default session
      createNewSession()
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    // Save sessions to localStorage
    if (sessions.length > 0) {
      localStorage.setItem('playground-sessions', JSON.stringify(sessions))
    }
  }, [sessions])

  useEffect(() => {
    scrollToBottom()
  }, [sessions, activeSessionId])

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  const deleteSession = (sessionId: string) => {
    const filtered = sessions.filter(s => s.id !== sessionId)
    setSessions(filtered)
    
    if (activeSessionId === sessionId) {
      setActiveSessionId(filtered.length > 0 ? filtered[0].id : null)
    }
  }

  const renameSession = (sessionId: string, newName: string) => {
    setSessions(sessions.map(s => 
      s.id === sessionId ? { ...s, name: newName } : s
    ))
  }

  const activeSession = sessions.find(s => s.id === activeSessionId)

  const sendMessage = async () => {
    if (!inputMessage.trim() || !activeSessionId) return

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: inputMessage,
      timestamp: new Date()
    }

    // Add user message
    setSessions(prevSessions => prevSessions.map(s => 
      s.id === activeSessionId 
        ? { ...s, messages: [...s.messages, userMessage] }
        : s
    ))

    setInputMessage('')
    setIsLoading(true)

    try {
      // Call AI API to generate code
      const response = await fetch('/api/ai/generate-code', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          prompt: inputMessage,
          context: context,
          uploadedFiles: uploadedFiles,
          conversationHistory: activeSession?.messages || []
        }),
      })

      if (response.ok) {
        const data = await response.json()
        
        const assistantMessage: Message = {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          content: data.code || data.content,
          timestamp: new Date(),
          language: data.language || 'javascript'
        }

        setSessions(prevSessions => prevSessions.map(s => 
          s.id === activeSessionId 
            ? { ...s, messages: [...s.messages, assistantMessage] }
            : s
        ))
      } else {
        throw new Error('Failed to generate code')
      }
    } catch (error) {
      console.error('Error generating code:', error)
      
      // Add error message
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: 'Sorry, I encountered an error while generating code. Please try again.',
        timestamp: new Date()
      }

      setSessions(prevSessions => prevSessions.map(s => 
        s.id === activeSessionId 
          ? { ...s, messages: [...s.messages, errorMessage] }
            : s
      ))
    } finally {
      setIsLoading(false)
    }
  }

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text)
  }

  const downloadCode = (code: string, language: string = 'js') => {
    const blob = new Blob([code], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `code.${language}`
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files
    if (!files) return

    const allowedTypes = [
      'text/plain', 'text/javascript', 'text/typescript', 'text/css', 'text/html',
      'application/json', 'application/xml', 'text/x-python', 'text/x-java',
      'text/x-php', 'text/x-ruby', 'text/x-c', 'text/x-c++', 'text/x-csharp',
      'text/x-go', 'text/x-rust', 'text/x-swift', 'text/x-kotlin'
    ]

    for (const file of Array.from(files)) {
      if (file.size > 1024 * 1024) { // 1MB limit
        alert(`File ${file.name} is too large. Maximum size is 1MB.`)
        continue
      }

      if (!allowedTypes.includes(file.type) && !file.name.match(/\.(js|ts|jsx|tsx|css|html|json|xml|py|java|php|rb|c|cpp|cs|go|rs|swift|kt|txt)$/i)) {
        alert(`File ${file.name} is not a supported code file type.`)
        continue
      }

      try {
        const content = await file.text()
        const uploadedFile: UploadedFile = {
          id: Date.now().toString() + Math.random(),
          name: file.name,
          content,
          type: file.type,
          size: file.size
        }
        setUploadedFiles(prev => [...prev, uploadedFile])
      } catch (error) {
        alert(`Error reading file ${file.name}: ${error}`)
      }
    }

    // Reset file input
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const removeFile = (fileId: string) => {
    setUploadedFiles(prev => prev.filter(f => f.id !== fileId))
  }

  const getFileIcon = (fileName: string) => {
    const extension = fileName.split('.').pop()?.toLowerCase()
    switch (extension) {
      case 'js':
      case 'jsx':
        return '🟨'
      case 'ts':
      case 'tsx':
        return '🔷'
      case 'css':
        return '🎨'
      case 'html':
        return '🌐'
      case 'json':
        return '📋'
      case 'py':
        return '🐍'
      case 'java':
        return '☕'
      case 'php':
        return '🐘'
      case 'go':
        return '🐹'
      case 'rs':
        return '🦀'
      case 'swift':
        return '🍎'
      case 'kt':
        return '🟣'
      default:
        return '📄'
    }
  }

  return (
    <div className="flex h-full w-full overflow-hidden">
      {/* Sessions Sidebar */}
      <div className="w-64 bg-gray-50 border-r border-gray-200 flex flex-col">
        <div className="p-4 border-b border-gray-200">
          <Button onClick={createNewSession} className="w-full">
            <Plus className="h-4 w-4 mr-2" />
            New Session
          </Button>
        </div>
        
        <div className="flex-1 overflow-y-auto p-2">
          {sessions.map((session) => (
            <div
              key={session.id}
              className={`group p-3 rounded-lg cursor-pointer mb-2 transition-colors ${
                activeSessionId === session.id
                  ? 'bg-blue-100 border border-blue-300'
                  : 'hover:bg-gray-200'
              }`}
              onClick={() => setActiveSessionId(session.id)}
            >
              <div className="flex items-center justify-between">
                <div className="flex-1 min-w-0">
                  <h3 className="text-sm font-medium text-gray-900 truncate">
                    {session.name}
                  </h3>
                  <p className="text-xs text-gray-500">
                    {session.messages.length} messages
                  </p>
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    deleteSession(session.id)
                  }}
                  className="opacity-0 group-hover:opacity-100 text-red-500 hover:text-red-700 transition-opacity"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Main Playground Area */}
      <div className="flex-1 flex flex-col">
        {/* Header */}
        <div className="p-4 border-b border-gray-200 bg-white">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              <Code className="inline h-6 w-6 mr-2 mb-1" />
              AI Playground
            </h1>
            <p className="text-sm text-gray-600">
              Generate code with AI assistance
            </p>
          </div>
        </div>


        {/* Chat Messages */}
        <div className="flex-1 overflow-y-auto p-6 bg-gray-50">
          {!activeSession || activeSession.messages.length === 0 ? (
            <div className="h-full flex items-center justify-center">
              <div className="text-center max-w-md">
                <Sparkles className="h-16 w-16 text-blue-500 mx-auto mb-4" />
                <h3 className="text-xl font-semibold text-gray-900 mb-2">
                  Welcome to AI Playground
                </h3>
                <p className="text-gray-600 mb-6">
                  Ask me to generate any code you need. I can help with functions, 
                  components, algorithms, or complete features!
                </p>
                <div className="space-y-2 text-left">
                  <p className="text-sm text-gray-700">
                    <span className="font-medium">Try asking:</span>
                  </p>
                  <div className="space-y-1 text-sm text-gray-600">
                    <p>• &quot;Create a React login form with validation&quot;</p>
                    <p>• &quot;Write a Python function to sort an array&quot;</p>
                    <p>• &quot;Build a REST API endpoint for user authentication&quot;</p>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4 max-w-5xl mx-auto">
              {activeSession.messages.map((message) => (
                <div
                  key={message.id}
                  className={`flex ${
                    message.role === 'user' ? 'justify-end' : 'justify-start'
                  }`}
                >
                  <Card className={`max-w-[80%] ${
                    message.role === 'user' 
                      ? 'bg-blue-600 text-white border-blue-600' 
                      : 'bg-white'
                  }`}>
                    <CardContent className="p-4">
                      {message.role === 'assistant' ? (
                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-xs font-medium text-gray-500">
                              {message.language?.toUpperCase() || 'CODE'}
                            </span>
                            <div className="flex space-x-2">
                              <button
                                onClick={() => copyToClipboard(message.content)}
                                className="text-gray-500 hover:text-gray-700"
                                title="Copy code"
                              >
                                <Copy className="h-4 w-4" />
                              </button>
                              <button
                                onClick={() => downloadCode(message.content, message.language)}
                                className="text-gray-500 hover:text-gray-700"
                                title="Download code"
                              >
                                <Download className="h-4 w-4" />
                              </button>
                            </div>
                          </div>
                          <pre className="bg-gray-900 text-gray-100 p-4 rounded-lg overflow-x-auto text-sm">
                            <code>{message.content}</code>
                          </pre>
                        </div>
                      ) : (
                        <p className="whitespace-pre-wrap">{message.content}</p>
                      )}
                      <p className={`text-xs mt-2 ${
                        message.role === 'user' ? 'text-blue-100' : 'text-gray-500'
                      }`}>
                        {message.timestamp.toLocaleTimeString()}
                      </p>
                    </CardContent>
                  </Card>
                </div>
              ))}
              {isLoading && (
                <div className="flex justify-start">
                  <Card className="bg-white">
                    <CardContent className="p-4">
                      <div className="flex items-center space-x-2">
                        <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                        <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                        <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                        <span className="text-sm text-gray-600 ml-2">Generating code...</span>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* Input Area */}
        <div className="p-4 bg-white border-t border-gray-200">
          <div className="max-w-5xl mx-auto">
            {/* Uploaded Files Display */}
            {uploadedFiles.length > 0 && (
              <div className="mb-3">
                <div className="flex flex-wrap gap-2">
                  {uploadedFiles.map((file) => (
                    <div
                      key={file.id}
                      className="flex items-center space-x-2 bg-gray-100 px-3 py-2 rounded-lg border border-gray-200"
                    >
                      <span className="text-sm">{getFileIcon(file.name)}</span>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium text-gray-900 truncate">
                          {file.name}
                        </p>
                        <p className="text-xs text-gray-500">
                          {(file.size / 1024).toFixed(1)} KB
                        </p>
                      </div>
                      <button
                        onClick={() => removeFile(file.id)}
                        className="text-gray-400 hover:text-red-500 transition-colors"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
            
            <div className="flex space-x-2">
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".js,.ts,.jsx,.tsx,.css,.html,.json,.xml,.py,.java,.php,.rb,.c,.cpp,.cs,.go,.rs,.swift,.kt,.txt"
                onChange={handleFileUpload}
                className="hidden"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                className="px-3"
                title="Upload code files"
              >
                <Upload className="h-4 w-4" />
              </Button>
              <Input
                placeholder="Ask AI to generate code... (e.g., 'Create a React button component')"
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                onKeyPress={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault()
                    sendMessage()
                  }
                }}
                disabled={isLoading}
                className="flex-1"
              />
              <Button 
                onClick={sendMessage}
                disabled={!inputMessage.trim() || isLoading}
                className="px-3"
              >
                <Send className="h-4 w-4" />
              </Button>
            </div>
            <p className="text-xs text-gray-500 mt-2">
              Press Enter to send, Shift + Enter for new line
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
