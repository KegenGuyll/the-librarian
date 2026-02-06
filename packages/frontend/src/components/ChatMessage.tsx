/**
 * ChatMessage Component
 * Renders a single chat message
 */

import type { ChatMessage as ChatMessageType } from '@the-librarian/shared'

interface ChatMessageProps {
  message: ChatMessageType
}

export function ChatMessage({ message }: ChatMessageProps) {
  const getMessageStyles = () => {
    switch (message.role) {
      case 'user':
        return {
          container: 'justify-end',
          message: 'bg-blue-500 text-white',
          timestamp: 'text-blue-100'
        }
      case 'assistant':
        return {
          container: 'justify-start',
          message: 'bg-green-100 text-green-900 dark:bg-green-900 dark:text-green-100',
          timestamp: 'text-green-600 dark:text-green-400'
        }
      case 'system':
        return {
          container: 'justify-start',
          message: 'bg-gray-200 text-gray-900 dark:bg-gray-700 dark:text-gray-100 italic',
          timestamp: 'text-gray-500 dark:text-gray-400'
        }
      default:
        return {
          container: 'justify-start',
          message: 'bg-gray-100 text-gray-900 dark:bg-gray-800 dark:text-gray-100',
          timestamp: 'text-gray-500 dark:text-gray-400'
        }
    }
  }

  const styles = getMessageStyles()

  return (
    <div className={`flex ${styles.container} mb-4`}>
      <div
        className={`max-w-[70%] rounded-lg px-4 py-2 ${styles.message}`}
      >
        <div className="text-sm whitespace-pre-wrap wrap-break-word">
          {message.content}
        </div>
        <div className={`text-xs mt-1 ${styles.timestamp}`}>
          {new Date(message.timestamp).toLocaleTimeString()}
        </div>
      </div>
    </div>
  )
}
