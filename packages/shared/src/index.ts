/**
 * Manifest Entry
 * Describes a single memory file in the system
 */
export interface ManifestEntry {
  path: string
  filename: string
  description: string
  lastModified: string
  token_count: number
}

/**
 * Chat Message
 */
export interface ChatMessage {
  id: string
  role: 'user' | 'assistant' | 'system'
  content: string
  timestamp: string
}

/**
 * Chat Request
 */
export interface ChatRequest {
  message: string
  memoryContext?: string[]
  chatContext?: ChatMessage[]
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

/**
 * SSE Event: Text chunk from streaming chat response
 */
export interface ChatTextEvent {
  text: string
}

/**
 * SSE Event: Context update (final event after streaming completes)
 */
export interface ChatContextEvent {
  context: string[]
}
