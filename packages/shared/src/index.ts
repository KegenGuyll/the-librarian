/**
 * Manifest Entry
 * Describes a single memory file in the system
 */
export interface ManifestEntry {
  filename: string
  description: string
  last_updated: string
  token_count: number
}

/**
 * Chat Message
 */
export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: string
  context?: string[]
}

/**
 * Chat Request
 */
export interface ChatRequest {
  message: string
  context?: string[]
}

/**
 * Chat Response
 */
export interface ChatResponse {
  id: string
  message: string
  context: string[]
  timestamp: string
}

/**
 * Memory Delta (logged by the agent)
 */
export interface MemoryDelta {
  timestamp: string
  facts: string[]
  updates: Record<string, string>
}
