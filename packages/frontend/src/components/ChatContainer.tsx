/**
 * ChatContainer Component
 * Main chat interface that composes all chat components
 */

import { useChat } from '../hooks/useChat'
import { MessageList } from './MessageList'
import { MessageInput } from './MessageInput'

export function ChatContainer() {
  const { messages, isStreaming, sendMessage } = useChat()

  return (
    <div className="flex flex-col h-screen bg-white dark:bg-gray-900">
      {/* Header */}
      <header className="border-b border-gray-200 dark:border-gray-700 p-4">
        <div className="max-w-5xl mx-auto">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
            The Librarian
          </h1>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Local-first AI memory system with infinite context
          </p>
        </div>
      </header>

      {/* Main chat area */}
      <div className="flex-1 flex flex-col max-w-5xl w-full mx-auto overflow-hidden">
        <MessageList messages={messages} />
        <MessageInput onSend={sendMessage} disabled={isStreaming} />
      </div>

      {/* Status indicator */}
      {isStreaming && (
        <div className="fixed bottom-4 right-4 bg-blue-500 text-white px-4 py-2 rounded-lg shadow-lg">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-white rounded-full animate-pulse" />
            <span className="text-sm">Streaming...</span>
          </div>
        </div>
      )}
    </div>
  )
}
