"use client"

import * as React from "react"
import { Search, Star, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"

export interface JumpToOption {
  id: string
  title: string
  description?: string
  type: "project" | "recent" | "starred"
  starred?: boolean
  icon?: React.ReactNode
}

interface JumpToModalProps {
  isOpen: boolean
  onClose: () => void
  options: JumpToOption[]
  onSelect: (option: JumpToOption) => void
  selectedId?: string
}

export function JumpToModal({
  isOpen,
  onClose,
  options,
  onSelect,
  selectedId
}: JumpToModalProps) {
  const [searchQuery, setSearchQuery] = React.useState("")
  const searchInputRef = React.useRef<HTMLInputElement>(null)

  // Filter options based on search query
  const filteredOptions = React.useMemo(() => {
    let filtered = options

    // Filter by search query
    if (searchQuery) {
      filtered = filtered.filter(option =>
        option.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        option.description?.toLowerCase().includes(searchQuery.toLowerCase())
      )
    }

    return filtered
  }, [options, searchQuery])

  // Focus search input when modal opens
  React.useEffect(() => {
    if (isOpen && searchInputRef.current) {
      searchInputRef.current.focus()
    }
  }, [isOpen])

  // Handle keyboard shortcuts
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose()
      }
    }

    if (isOpen) {
      document.addEventListener("keydown", handleKeyDown)
      return () => document.removeEventListener("keydown", handleKeyDown)
    }
  }, [isOpen, onClose])

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={onClose}
      />
      
      {/* Modal */}
      <div className="relative w-full max-w-2xl mx-4 bg-white rounded-lg shadow-2xl border border-gray-200">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <h2 className="text-xl font-semibold text-gray-900">Jump to</h2>
          <div className="flex items-center gap-2">
            
            <Button variant="ghost" size="sm" className="p-2" onClick={onClose}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Search */}
        <div className="p-6 pb-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
            <input
              ref={searchInputRef}
              type="text"
              placeholder="Search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-gray-900 placeholder-gray-500"
            />
          </div>
        </div>


        {/* Content */}
        <div className="max-h-96 overflow-y-auto px-6 pb-6">
          {filteredOptions.length === 0 ? (
            <div className="py-8 text-center text-gray-500">
              {searchQuery ? "No results found" : "No items available"}
            </div>
          ) : (
            <div className="space-y-1">
              {filteredOptions.map((option) => (
                <button
                  key={option.id}
                  onClick={() => {
                    onSelect(option)
                    onClose()
                  }}
                  className={cn(
                    "w-full flex items-center gap-3 p-3 rounded-lg text-left transition-colors hover:bg-gray-50",
                    selectedId === option.id && "bg-blue-50 border border-blue-200"
                  )}
                >
                  {/* Icon */}
                  <div className="flex-shrink-0 w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center">
                    {option.icon || (
                      <span className="text-sm font-semibold text-gray-600">
                        {option.title.charAt(0).toUpperCase()}
                      </span>
                    )}
                  </div>
                  
                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-gray-900 truncate">
                        {option.title}
                      </span>
                      {option.starred && (
                        <Star className="h-4 w-4 text-yellow-500 fill-current" />
                      )}
                    </div>
                    {option.description && (
                      <p className="text-sm text-gray-500 truncate">
                        {option.description}
                      </p>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

      </div>
    </div>
  )
}
