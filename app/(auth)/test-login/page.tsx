'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuthStore } from '@/lib/stores/authStore'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export default function TestLoginPage() {
  const router = useRouter()
  const authStore = useAuthStore()

  const handleMockLogin = () => {
    // Manually set auth state for testing
    authStore.login = async () => {
      // Mock successful login
      useAuthStore.setState({
        user: {
          id: '1',
          name: 'Test User',
          email: 'test@example.com',
        },
        accessToken: 'mock-access-token',
        refreshToken: 'mock-refresh-token',
        isAuthenticated: true,
        isLoading: false,
        error: null,
      })
    }
    
    // Call the mock login
    authStore.login({ email: 'test@example.com', password: 'test' }).then(() => {
      setTimeout(() => {
        router.push('/projects')
      }, 500)
    })
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
      <Card className="w-full max-w-2xl">
        <CardHeader>
          <CardTitle>Test Login (Debug Mode)</CardTitle>
          <CardDescription>
            Use this page to test the application without a backend
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="bg-blue-50 p-4 rounded-md">
            <h3 className="font-medium text-blue-900 mb-2">Current Auth State:</h3>
            <pre className="text-xs bg-white p-3 rounded border overflow-auto">
              {JSON.stringify({
                isAuthenticated: authStore.isAuthenticated,
                user: authStore.user,
                hasToken: !!authStore.accessToken,
                apiUrl: process.env.NEXT_PUBLIC_API_URL || 'NOT SET',
              }, null, 2)}
            </pre>
          </div>

          <div className="space-y-3">
            <Button onClick={handleMockLogin} className="w-full">
              Mock Login (Skip Backend)
            </Button>
            
            <Button 
              onClick={() => router.push('/login')} 
              variant="outline"
              className="w-full"
            >
              Go to Real Login
            </Button>

            <Button 
              onClick={() => router.push('/projects')} 
              variant="outline"
              className="w-full"
            >
              Try Access Projects
            </Button>

            <Button 
              onClick={() => {
                authStore.logout()
                alert('Logged out!')
              }} 
              variant="destructive"
              className="w-full"
            >
              Clear Auth State
            </Button>
          </div>

          <div className="bg-yellow-50 p-4 rounded-md">
            <h3 className="font-medium text-yellow-900 mb-2">Backend Status:</h3>
            <p className="text-sm text-yellow-800">
              API URL: <code className="bg-white px-2 py-1 rounded">{process.env.NEXT_PUBLIC_API_URL || 'NOT SET'}</code>
            </p>
            <p className="text-sm text-yellow-800 mt-2">
              {process.env.NEXT_PUBLIC_API_URL 
                ? '✅ Environment variable is set' 
                : '❌ NEXT_PUBLIC_API_URL is not set - restart dev server!'}
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
