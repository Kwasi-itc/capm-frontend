"use client"

import * as React from "react"
import { X, Filter, Check } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"

export interface FilterOption {
  id: string
  label: string
  value: string
  count?: number
}

interface FilterModalProps {
  isOpen: boolean
  onClose: () => void
  options: FilterOption[]
  selectedFilter: string
  onFilterChange: (filter: string) => void
  title?: string
}

export function FilterModal({
  isOpen,
  onClose,
  options,
  selectedFilter,
  onFilterChange,
  title = "Filter Tasks"
}: FilterModalProps) {
  const [mounted, setMounted] = React.useState(false)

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
      />

      {/* Modal panel */}
      <div
        className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-[400px] bg-white rounded-xl shadow-2xl flex flex-col transition-all duration-300"
        style={{ 
          transform: mounted 
            ? 'translate(-50%, -50%) scale(1)' 
            : 'translate(-50%, -50%) scale(0.95)',
          opacity: mounted ? 1 : 0
        }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
              <Filter className="h-4 w-4 text-blue-600" />
            </div>
            <h2 className="text-lg font-semibold text-gray-900">{title}</h2>
          </div>
          <Button variant="ghost" size="sm" className="p-2" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Content */}
        <div className="p-6">
          <div className="space-y-2">
            {options.map((option) => (
              <button
                key={option.id}
                onClick={() => {
                  onFilterChange(option.value)
                  onClose()
                }}
                className={cn(
                  "w-full flex items-center justify-between gap-3 px-4 py-3 rounded-lg text-left transition-colors hover:bg-gray-50",
                  selectedFilter === option.value && "bg-blue-50 border border-blue-200"
                )}
              >
                <div className="flex items-center gap-3">
                  <span className="font-medium text-gray-900">
                    {option.label}
                  </span>
                  {option.count !== undefined && (
                    <span className="text-sm text-gray-500">
                      ({option.count})
                    </span>
                  )}
                </div>
                {selectedFilter === option.value && (
                  <Check className="h-4 w-4 text-blue-600 flex-shrink-0" />
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-200 bg-gray-50 rounded-b-xl">
          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button 
              onClick={() => {
                onFilterChange('all')
                onClose()
              }}
              variant="ghost"
            >
              Clear Filter
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}





