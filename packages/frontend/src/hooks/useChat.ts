/**
 * useChat Hook
 * Manages chat state and streaming interactions
 */

import { useState, useCallback } from 'react'
import type { ChatMessage } from '@the-librarian/shared'
import { streamChat } from '../api/chat'

export function useChat() {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [context, setContext] = useState<string[]>([])
  const [isStreaming, setIsStreaming] = useState(false)

  const sendMessage = useCallback(
    async (text: string) => {
      if (!text.trim() || isStreaming) {
        return
      }

      // Add user message
      const userMessage: ChatMessage = {
        id: crypto.randomUUID(),
        role: 'user',
        content: text,
        timestamp: new Date().toISOString(),
      }

      setMessages((prev) => [...prev, userMessage])
      setIsStreaming(true)

      // Prepare assistant message that will be built progressively
      const assistantMessageId = crypto.randomUUID()
      let assistantContent = ''

      try {
        // Stream the response
        for await (const event of streamChat({
          message: text,
          chatContext: messages,
          memoryContext: context,
        })) {
          if (event.type === 'text') {
            // Append text chunk
            assistantContent += event.data.text

            // Update the assistant message in place
            setMessages((prev) => {
              const existing = prev.find((m) => m.id === assistantMessageId)
              if (existing) {
                // Update existing message
                return prev.map((m) =>
                  m.id === assistantMessageId
                    ? { ...m, content: assistantContent }
                    : m
                )
              } else {
                // Create new assistant message
                return [
                  ...prev,
                  {
                    id: assistantMessageId,
                    role: 'assistant' as const,
                    content: assistantContent,
                    timestamp: new Date().toISOString(),
                    memoryContext: [...context],
                  },
                ]
              }
            })
          } else if (event.type === 'context') {
            // Update context from final event
            setContext(event.data.context)

            // Update the assistant message's context
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMessageId
                  ? { ...m, memoryContext: event.data.context }
                  : m
              )
            )
          }
        }
      } catch (error) {
        console.error('Chat error:', error)

        // Add error message
        const errorMessage: ChatMessage = {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: `Sorry, I encountered an error: ${error instanceof Error ? error.message : 'Unknown error'}`,
          timestamp: new Date().toISOString(),
        }

        setMessages((prev) => [...prev, errorMessage])
      } finally {
        setIsStreaming(false)
      }
    },
    [context, isStreaming, messages]
  )

  return {
    messages,
    context,
    isStreaming,
    sendMessage,
  }
}
