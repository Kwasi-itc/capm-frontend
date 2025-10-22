"use client"

import * as React from "react"
import { Search, Star, X, Plus } from "lucide-react"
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
  // Optional left offset (in pixels) so the sheet can start after the sidebar
  leftOffset?: number
  // Mode to determine which type of content is being shown
  mode?: "projects" | "plans"
  // Callback when "Add" button is clicked
  onAdd?: () => void
}

export function JumpToModal({
  isOpen,
  onClose,
  options,
  onSelect,
  selectedId,
  leftOffset = 0,
  mode,
  onAdd
}: JumpToModalProps) {
  const [searchQuery, setSearchQuery] = React.useState("")
  const searchInputRef = React.useRef<HTMLInputElement>(null)
  const [mounted, setMounted] = React.useState(false)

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

  // Trigger slide-in animation
  React.useEffect(() => {
    if (isOpen) {
      const t = setTimeout(() => setMounted(true), 10)
      return () => clearTimeout(t)
    } else {
      setMounted(false)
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
    <div className="fixed inset-0 z-50">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/40"
        onClick={onClose}
        style={{ left: leftOffset ? `${leftOffset}px` : undefined }}
      />

      {/* Sheet panel */}
      <div
        className="absolute top-0 h-full w-[420px] bg-white border-r border-gray-200 shadow-2xl flex flex-col transition-transform duration-300"
        style={{ 
          left: `${leftOffset}px`,
          transform: mounted ? 'translateX(0)' : `translateX(-${420}px)`
        }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200">
          <h2 className="text-base font-semibold text-gray-900">
            {mode === "projects" ? "Projects" : mode === "plans" ? "Project Plans" : "Jump to"}
          </h2>
          <div className="flex items-center gap-2">
            {onAdd && mode && (
              <Button 
                variant="ghost" 
                size="sm" 
                className="px-3 py-1.5 text-xs font-medium"
                onClick={() => {
                  onAdd()
                  onClose()
                }}
              >
                <Plus className="h-3.5 w-3.5 mr-1" />
                {mode === "projects" ? "Add Project" : "Add Plan"}
              </Button>
            )}
            <Button variant="ghost" size="sm" className="p-2" onClick={onClose}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Search */}
        <div className="px-5 py-3 border-b border-gray-200">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
            <input
              ref={searchInputRef}
              type="text"
              placeholder="Search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-gray-900 placeholder-gray-500"
            />
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5">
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
                    "w-full flex items-center justify-between gap-3 px-4 py-3 rounded-lg text-left transition-colors hover:bg-gray-50",
                    selectedId === option.id && "bg-blue-50 border border-blue-200"
                  )}
                >
                  <span className="font-medium text-gray-900 truncate">
                    {option.title}
                  </span>
                  {option.starred && (
                    <Star className="h-4 w-4 text-yellow-500 fill-current flex-shrink-0" />
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
