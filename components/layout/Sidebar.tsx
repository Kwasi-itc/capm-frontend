'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/lib/stores/authStore'
import { useProjectPlanStore } from '@/lib/stores/projectPlanStore'
import { 
  Home, 
  FolderOpen, 
  MessageSquare, 
  ChevronLeft,
  ChevronRight,
  FileText,
  LogOut,
  Plus
} from 'lucide-react'
import { JumpToModal, type JumpToOption } from '@/components/ui/jump-to-modal'

const navigation = [
  { name: 'Playground', href: '/playground', icon: MessageSquare },
  { name: 'Project Plan', href: '/workspace', icon: FileText },
  { name: 'Projects', href: '/projects', icon: FolderOpen },
]

export default function Sidebar() {
  const [collapsed, setCollapsed] = useState(false)
  const pathname = usePathname()
  const router = useRouter()
  const { user, logout } = useAuthStore()
  const { plans, fetchPlans } = useProjectPlanStore()

  const [showJump, setShowJump] = useState(false)
  const [jumpOptions, setJumpOptions] = useState<JumpToOption[]>([])
  const [selectedId, setSelectedId] = useState<string | undefined>(undefined)
  const [jumpMode, setJumpMode] = useState<"projects" | "plans" | undefined>(undefined)
  const [showLogout, setShowLogout] = useState(false)

  // Recent project plans – latest 4 by updatedAt, only those not in Teamwork
  const recentPlans = useMemo(() => {
    return [...plans]
      .filter(p => !p.isCreatedInTeamwork)
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      .slice(0, 3)
  }, [plans])

  // Fetch project plans when sidebar loads, but only if empty or stale
  useEffect(() => {
    const { plans, lastFetched, fetchPlans } = useProjectPlanStore.getState()
    // Only fetch if plans are empty or data is stale (older than 5 minutes)
    const isStale = !lastFetched || Date.now() - lastFetched > 5 * 60 * 1000
    if (plans.length === 0 || isStale) {
      fetchPlans({ limit: 20, offset: 0, in_teamwork: false })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Recent projects cache (basic) from API
  const [recentProjects, setRecentProjects] = useState<any[]>([])
  useEffect(() => {
    // Load small list once for sidebar preview
    ;(async () => {
      try {
        // Fetch projects ordered by date created (most recent first)
        // Reference: https://apidocs.teamwork.com/docs/teamwork/v3/projects/get-projects-api-v3-projects-json
        const res = await fetch('/api/teamwork/projects?page=1&limit=3&orderBy=datecreated&orderMode=desc')
        if (res.ok) {
          const data = await res.json()
          setRecentProjects((data.projects || []).slice(0, 3))
        }
      } catch {}
    })()
  }, [])

  return (
    <div className={cn(
      "bg-sidebar transition-all duration-300 flex flex-col h-screen overflow-y-auto scrollbar-thin scrollbar-thumb-gray-600 scrollbar-track-gray-800 flex-shrink-0",
      collapsed ? "w-16" : "w-64"
    )}>
      {/* CAPM Logo/Brand */}
      <div className={cn(
        "p-4 border-b border-gray-700 flex items-center",
        collapsed ? "justify-center" : "justify-between"
      )}>
        {!collapsed ? (
          <>
            <Link href="/dashboard" className="flex items-center space-x-2">
              <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
                <span className="text-white font-bold text-lg">C</span>
              </div>
              <div>
                <h1 className="text-white font-bold text-xl">CAPM</h1>
                <p className="text-gray-400 text-xs">Project Management</p>
              </div>
            </Link>
            {/* Collapse chevron */}
            <button
              onClick={() => setCollapsed(!collapsed)}
              className="text-gray-400 hover:text-white transition-colors p-1"
              title="Collapse sidebar"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          </>
        ) : (
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="text-gray-400 hover:text-white transition-colors p-1"
            title="Expand sidebar"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-4 pt-6 flex flex-col">
        <ul className="space-y-3 flex-1">
          {navigation.map((item) => {
            const isActive = pathname === item.href
            return (
              <li key={item.name}>
                <Link
                  href={item.href}
                  className={cn(
                    "flex items-center px-4 py-3 rounded-lg text-white transition-colors",
                    isActive 
                      ? "bg-sidebar-active text-white" 
                      : "hover:bg-sidebar-hover text-gray-300 hover:text-white",
                    collapsed && "justify-center px-2"
                  )}
                  title={collapsed ? item.name : undefined}
                  onClick={async (e) => {
                    // Intercept Projects and Project Plan to open Jump sheet
                    if (!collapsed && (item.href === '/projects' || item.href === '/workspace')) {
                      e.preventDefault()
                      if (item.href === '/projects') {
                        // Build project options
                        try {
                          const res = await fetch('/api/teamwork/projects?page=1&limit=50')
                          const data = res.ok ? await res.json() : { projects: [] }
                          const opts: JumpToOption[] = (data.projects || []).map((p: any) => ({
                            id: p.id,
                            title: p.name,
                            type: 'project',
                            starred: p.starred || false,
                          }))
                          setJumpOptions(opts)
                          setSelectedId(undefined)
                          setJumpMode('projects')
                          setShowJump(true)
                        } catch {
                          setJumpOptions([])
                          setJumpMode('projects')
                          setShowJump(true)
                        }
                      } else {
                        await fetchPlans({ in_teamwork: false })
                        const refreshedPlans = useProjectPlanStore.getState().plans
                        const opts: JumpToOption[] = refreshedPlans.map(p => ({
                          id: p.id,
                          title: p.name,
                          description: p.description,
                          type: 'project',
                        }))
                        setJumpOptions(opts)
                        setSelectedId(undefined)
                        setJumpMode('plans')
                        setShowJump(true)
                      }
                    }
                  }}
                >
                  <item.icon className="h-5 w-5" />
                  {!collapsed && (
                    <>
                      <span className="ml-3 flex-1 text-sm font-medium">{item.name}</span>
                      {(item.href === '/projects' || item.href === '/workspace') && (
                        <ChevronRight className="h-4 w-4 opacity-60" />
                      )}
                    </>
                  )}
                </Link>
                {/* Subnavigation: recent items */}
                {!collapsed && item.href === '/projects' && recentProjects.length > 0 && (
                  <div className="mt-2 ml-10 space-y-1.5">
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-gray-400 mb-1">
                      Recent
                    </div>
                    {recentProjects.slice(0,3).map((p: any) => (
                      <button
                        key={p.id}
                        className="w-full text-left text-xs text-gray-300 hover:text-white transition-colors flex items-center justify-between pr-2 py-2"
                        onClick={() => router.push(`/projects/${p.id}`)}
                      >
                        <span className="truncate">{p.name}</span>
                        <ChevronRight className="h-3 w-3 opacity-60" />
                      </button>
                    ))}
                  </div>
                )}
                {!collapsed && item.href === '/workspace' && recentPlans.length > 0 && (
                  <div className="mt-2 ml-10 space-y-1.5">
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-gray-400 mb-1">
                      Recent
                    </div>
                    {recentPlans.map((p) => (
                      <button
                        key={p.id}
                        className="w-full text-left text-xs text-gray-300 hover:text-white transition-colors flex items-center justify-between pr-2 py-2"
                        onClick={() => router.push(`/workspace/plans/${p.id}`)}
                      >
                        <span className="truncate">{p.name}</span>
                        <ChevronRight className="h-3 w-3 opacity-60" />
                      </button>
                    ))}
                  </div>
                )}
              </li>
            )
          })}
        </ul>

        {/* Add Plan Button */}
        <div className="mt-4">
          <button
            onClick={() => router.push('/workspace?action=create')}
            className={cn(
              "flex items-center w-full px-4 py-3 rounded-lg text-gray-300 hover:bg-sidebar-hover hover:text-white transition-colors",
              collapsed && "justify-center px-2"
            )}
            title={collapsed ? "New Plan" : undefined}
          >
            <Plus className="h-5 w-5" />
            {!collapsed && <span className="ml-3 text-sm font-medium">New Plan</span>}
          </button>
        </div>
      </nav>

      {/* Jump To Sheet */}
      <JumpToModal
        isOpen={showJump}
        onClose={() => setShowJump(false)}
        options={jumpOptions}
        onSelect={(opt) => {
          // Route based on whether it's a project or plan
          // We use heuristic: if the id exists in plans, go to plan page else project details
          const isPlan = plans.some(p => p.id === opt.id)
          if (isPlan) router.push(`/workspace/plans/${opt.id}`)
          else router.push(`/projects/${opt.id}`)
        }}
        selectedId={selectedId}
        leftOffset={collapsed ? 64 : 256}
        mode={jumpMode}
        onAdd={jumpMode === 'plans' ? () => {
          router.push('/workspace?action=create')
        } : undefined}
      />

      {/* Bottom section - User profile */}
      <div className="p-4 border-t border-gray-700">
        <button
          onClick={() => setShowLogout(!showLogout)}
          className={cn(
            "w-full flex items-center",
            collapsed ? "justify-center" : "space-x-3"
          )}
        >
          <div className="w-10 h-10 bg-gradient-to-br from-green-400 to-green-600 rounded-full flex items-center justify-center text-white text-sm font-semibold shadow-lg">
            {user?.name?.split(' ').map(n => n[0]).join('').toUpperCase() || 'U'}
          </div>
          {!collapsed && (
            <div className="flex-1 min-w-0 text-left">
              <p className="text-sm font-medium text-white truncate">
                {user?.name || 'User'}
              </p>
              <p className="text-xs text-gray-400 truncate">
                {user?.email || 'user@example.com'}
              </p>
            </div>
          )}
        </button>

        {showLogout && (
          <button
            onClick={() => {
              logout()
              router.push('/login')
            }}
            className={cn(
              "mt-3 flex items-center w-full px-4 py-3 rounded-lg text-gray-300 hover:bg-sidebar-hover hover:text-white transition-colors",
              collapsed && "justify-center px-2"
            )}
          >
            <LogOut className="h-5 w-5" />
            {!collapsed && <span className="ml-3 text-sm font-medium">Logout</span>}
          </button>
        )}
      </div>
    </div>
  )
}


