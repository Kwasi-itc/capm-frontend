'use client'

import { useEffect, useRef } from 'react'

interface MermaidDiagramProps {
  chart: string
}

// Global flag to track mermaid initialization
let mermaidInitialized = false

export function MermaidDiagram({ chart }: MermaidDiagramProps) {
  const diagramRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let mermaid: any = null
    let isMounted = true

    const loadMermaid = async () => {
      try {
        // Dynamically import mermaid
        mermaid = (await import('mermaid')).default

        // Initialize Mermaid once globally
        if (!mermaidInitialized) {
          mermaid.initialize({
            startOnLoad: false, // We'll render manually
            theme: 'default',
            securityLevel: 'loose',
            fontFamily: 'inherit',
          })
          mermaidInitialized = true
        }

        // Render the diagram
        if (isMounted && diagramRef.current && chart) {
          // Replace literal \n with actual newlines and remove known error noise
          const cleanedChart = chart
            .replace(/\\n/g, '\n')
            .trim()
            .split('\n')
            .filter(line => {
              const normalized = line.trim().toLowerCase()
              if (!normalized) return false
              if (normalized.startsWith('mermaid version')) return false
              if (normalized.startsWith('syntax error')) return false
              return true
            })
            .join('\n')
            .trim()

          if (!cleanedChart) {
            if (isMounted && diagramRef.current) {
              diagramRef.current.innerHTML = `<pre class="text-red-600 p-4 rounded-lg bg-red-50">Mermaid diagram content is empty or invalid.</pre>`
            }
            return
          }
          
          const id = `mermaid-${Math.random().toString(36).substring(7)}`
          
          try {
            const { svg } = await mermaid.render(id, cleanedChart)
            if (isMounted && diagramRef.current) {
              // Make the SVG bigger with CSS styling
              const scaledSvg = svg.replace(
                /<svg([^>]*)>/,
                '<svg$1 style="width: 100%; height: auto; max-width: 1200px; min-width: 700px;">'
              )
              
              diagramRef.current.innerHTML = scaledSvg
            }
          } catch (error) {
            console.error('Mermaid render error:', error)
            if (isMounted && diagramRef.current) {
              diagramRef.current.innerHTML = `<pre class="text-red-600 p-4 rounded-lg bg-red-50">Error rendering Mermaid diagram: ${error instanceof Error ? error.message : 'Unknown error'}</pre>`
            }
          }
        }
      } catch (error) {
        console.error('Failed to load Mermaid:', error)
        if (isMounted && diagramRef.current) {
          diagramRef.current.innerHTML = `<pre class="text-red-600 p-4 rounded-lg bg-red-50">Failed to load Mermaid: ${error instanceof Error ? error.message : 'Unknown error'}</pre>`
        }
      }
    }

    loadMermaid()

    return () => {
      isMounted = false
      // Cleanup - capture ref value to avoid stale closure
      const currentRef = diagramRef.current
      if (currentRef) {
        currentRef.innerHTML = ''
      }
    }
  }, [chart])

  return (
    <div className="my-8 flex justify-center overflow-x-auto w-full px-4">
      <div 
        ref={diagramRef} 
        className="mermaid-container"
        style={{
          width: '100%',
          maxWidth: '1200px',
          minWidth: '700px',
        }}
      />
    </div>
  )
}
