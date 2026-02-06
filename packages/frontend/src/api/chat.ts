/**
 * Chat API
 * Handles streaming chat requests and manifest fetching
 */

import { EventSourceParserStream } from 'eventsource-parser/stream'
import type {
  ChatRequest,
  ChatTextEvent,
  ChatContextEvent,
  ManifestEntry,
} from '@the-librarian/shared'
import { API_URL, fetchApi } from './client'

/**
 * SSE Event from the chat stream
 */
export type ChatStreamEvent =
  | { type: 'text'; data: ChatTextEvent }
  | { type: 'context'; data: ChatContextEvent }

/**
 * Stream chat messages from the backend
 */
export async function* streamChat(
  request: ChatRequest
): AsyncIterable<ChatStreamEvent> {
  const response = await fetch(`${API_URL}/chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(request),
  })

  if (!response.ok) {
    throw new Error(`Chat request failed: ${response.statusText}`)
  }

  if (!response.body) {
    throw new Error('Response body is null')
  }

  // Parse SSE events from the response stream
  const eventStream = response.body
    .pipeThrough(new TextDecoderStream())
    .pipeThrough(new EventSourceParserStream())

  for await (const event of eventStream) {
    console.log('[SSE] Received event:', event)
    if (event.data) {
      try {
        const parsed = JSON.parse(event.data)
        console.log('[SSE] Parsed data:', parsed)

        // Distinguish between text events and context events
        if (event.event === 'context' || parsed.context !== undefined) {
          console.log('[SSE] Yielding context event')
          yield { type: 'context', data: parsed as ChatContextEvent }
        } else if (parsed.text !== undefined) {
          console.log('[SSE] Yielding text event:', parsed.text.substring(0, 50))
          yield { type: 'text', data: parsed as ChatTextEvent }
        }
      } catch (error) {
        console.error('Failed to parse SSE event data:', error)
      }
    }
  }
}

/**
 * Fetch the memory manifest
 */
export async function getManifest(): Promise<ManifestEntry[]> {
  return fetchApi<ManifestEntry[]>('/manifest')
}
