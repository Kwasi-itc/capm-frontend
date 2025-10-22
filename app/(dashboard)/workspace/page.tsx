'use client'

import { useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useProjectPlanStore } from '@/lib/stores/projectPlanStore'

export default function WorkspacePage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { plans } = useProjectPlanStore()

  useEffect(() => {
    const action = searchParams.get('action')
    
    if (action === 'create') {
      // Redirect to plans page which will open the create modal
      router.push('/workspace/plans?action=create')
    } else if (plans.length > 0) {
      // Redirect to the first plan
      router.push(`/workspace/plans/${plans[0].id}`)
    } else {
      // No plans exist, go to plans page which will show create modal
      router.push('/workspace/plans')
    }
  }, [plans, router, searchParams])

  return (
    <div className="flex items-center justify-center h-screen">
      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
    </div>
  )
}
