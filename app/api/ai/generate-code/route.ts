import { NextRequest, NextResponse } from 'next/server'

export async function POST(request: NextRequest) {
  try {
    const { prompt, context, uploadedFiles, conversationHistory } = await request.json()

    if (!prompt) {
      return NextResponse.json(
        { error: 'Prompt is required' },
        { status: 400 }
      )
    }

    // Get AI provider from environment
    const aiProvider = process.env.NEXT_PUBLIC_DEFAULT_AI_PROVIDER || 'openai'

    let code = ''
    let language = 'javascript'

    if (aiProvider === 'openai') {
      const result = await generateCodeWithOpenAI(prompt, context, uploadedFiles, conversationHistory)
      code = result.code
      language = result.language
    } else if (aiProvider === 'anthropic') {
      const result = await generateCodeWithAnthropic(prompt, context, uploadedFiles, conversationHistory)
      code = result.code
      language = result.language
    } else {
      // Fallback to mock response
      const result = generateMockCode(prompt, uploadedFiles)
      code = result.code
      language = result.language
    }

    return NextResponse.json({
      code,
      language,
      content: code, // For backward compatibility
    })
  } catch (error) {
    console.error('Error generating code:', error)
    return NextResponse.json(
      { error: 'Failed to generate code' },
      { status: 500 }
    )
  }
}

async function generateCodeWithOpenAI(prompt: string, context: string, uploadedFiles: any[], history: any[]) {
  const openai = require('openai')
  const client = new openai.OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
  })

  // Build context with uploaded files
  let systemContext = `You are an expert programmer and coding assistant. Generate clean, well-documented, production-ready code based on user requests. Always respond with ONLY the code, no explanations unless asked.`
  
  if (context) {
    systemContext += `\nProject context: ${context}`
  }
  
  if (uploadedFiles && uploadedFiles.length > 0) {
    systemContext += `\n\nUploaded files for reference:`
    uploadedFiles.forEach(file => {
      systemContext += `\n\n--- ${file.name} ---\n${file.content}`
    })
  }

  // Build conversation history
  const messages: any[] = [
    {
      role: 'system',
      content: systemContext,
    },
  ]

  // Add conversation history
  if (history && history.length > 0) {
    messages.push(...history.slice(-6).map((msg: any) => ({
      role: msg.role,
      content: msg.content,
    })))
  }

  messages.push({
    role: 'user',
    content: prompt,
  })

  const response = await client.chat.completions.create({
    model: 'gpt-4',
    messages,
    temperature: 0.7,
    max_tokens: 2000,
  })

  const code = response.choices[0].message.content
  const language = detectLanguage(prompt, code)

  return { code, language }
}

async function generateCodeWithAnthropic(prompt: string, context: string, uploadedFiles: any[], history: any[]) {
  const Anthropic = require('@anthropic-ai/sdk')
  const anthropic = new Anthropic({
    apiKey: process.env.ANTHROPIC_API_KEY,
  })

  // Build prompt with context, uploaded files, and history
  let fullPrompt = ''
  
  if (context) {
    fullPrompt += `Project Context: ${context}\n\n`
  }

  if (uploadedFiles && uploadedFiles.length > 0) {
    fullPrompt += 'Uploaded files for reference:\n'
    uploadedFiles.forEach(file => {
      fullPrompt += `\n--- ${file.name} ---\n${file.content}\n`
    })
    fullPrompt += '\n'
  }

  if (history && history.length > 0) {
    fullPrompt += 'Previous conversation:\n'
    history.slice(-6).forEach((msg: any) => {
      fullPrompt += `${msg.role}: ${msg.content}\n`
    })
    fullPrompt += '\n'
  }

  fullPrompt += `Generate code for: ${prompt}\n\nRespond with ONLY the code, no explanations.`

  const response = await anthropic.messages.create({
    model: 'claude-3-sonnet-20240229',
    max_tokens: 2000,
    messages: [
      {
        role: 'user',
        content: fullPrompt,
      },
    ],
  })

  const code = response.content[0].text
  const language = detectLanguage(prompt, code)

  return { code, language }
}

function generateMockCode(prompt: string, uploadedFiles: any[] = []) {
  const lowerPrompt = prompt.toLowerCase()
  
  // Detect language from prompt
  let language = 'javascript'
  let code = ''

  if (lowerPrompt.includes('python')) {
    language = 'python'
    code = `# ${prompt}

def example_function():
    """
    This is a mock code generation.
    Configure OpenAI or Anthropic API keys for real AI code generation.
    """
    print("Hello from Python!")
    return True

if __name__ == "__main__":
    result = example_function()
    print(f"Result: {result}")
`
  } else if (lowerPrompt.includes('react') || lowerPrompt.includes('component')) {
    language = 'tsx'
    code = `// ${prompt}

import React from 'react';

interface ExampleProps {
  title: string;
  onClick?: () => void;
}

export const ExampleComponent: React.FC<ExampleProps> = ({ title, onClick }) => {
  return (
    <div className="p-4 bg-white rounded-lg shadow">
      <h2 className="text-xl font-bold mb-2">{title}</h2>
      <button 
        onClick={onClick}
        className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
      >
        Click Me
      </button>
      <p className="mt-2 text-gray-600">
        Configure OpenAI or Anthropic API for real AI code generation
      </p>
    </div>
  );
};
`
  } else {
    code = `// ${prompt}

/**
 * This is mock generated code.
 * Configure OpenAI or Anthropic API keys in .env.local for real AI code generation.
 */

function exampleFunction() {
  console.log('Hello from generated code!');
  
  // Your code logic here
  const result = {
    success: true,
    message: 'Code generated successfully'
  };
  
  return result;
}

// Usage
const output = exampleFunction();
console.log(output);`
    
    // Add reference to uploaded files if any
    if (uploadedFiles && uploadedFiles.length > 0) {
      code += `\n\n// Reference to uploaded files:\n`
      uploadedFiles.forEach(file => {
        code += `// - ${file.name} (${(file.size / 1024).toFixed(1)} KB)\n`
      })
    }
  }

  return { code, language }
}

function detectLanguage(prompt: string, code: string): string {
  const lowerPrompt = prompt.toLowerCase()
  const lowerCode = code.toLowerCase()

  // Check prompt for language hints
  if (lowerPrompt.includes('python')) return 'python'
  if (lowerPrompt.includes('java') && !lowerPrompt.includes('javascript')) return 'java'
  if (lowerPrompt.includes('typescript') || lowerPrompt.includes('tsx')) return 'typescript'
  if (lowerPrompt.includes('react')) return 'tsx'
  if (lowerPrompt.includes('go') || lowerPrompt.includes('golang')) return 'go'
  if (lowerPrompt.includes('rust')) return 'rust'
  if (lowerPrompt.includes('c++')) return 'cpp'
  if (lowerPrompt.includes('sql')) return 'sql'
  if (lowerPrompt.includes('html')) return 'html'
  if (lowerPrompt.includes('css')) return 'css'

  // Check code content for language patterns
  if (lowerCode.includes('def ') || lowerCode.includes('import ') && lowerCode.includes('from ')) return 'python'
  if (lowerCode.includes('function') || lowerCode.includes('const ') || lowerCode.includes('let ')) return 'javascript'
  if (lowerCode.includes('interface') || lowerCode.includes(': React.FC')) return 'typescript'
  if (lowerCode.includes('public class') || lowerCode.includes('public static void')) return 'java'

  return 'javascript'
}
