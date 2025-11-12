import React, { useEffect, useRef } from 'react';
import { Message } from './Message';
import { MessageInput } from './MessageInput';
import type { Message as MessageType } from '../types';
import './ChatArea.css';

interface ChatAreaProps {
  messages: MessageType[];
  onSendMessage: (content: string) => void;
  onEditMessage: (messageId: string, content: string) => void;
  onRegenerateResponse: (messageId: string) => void;
  isLoading?: boolean;
  isStreaming?: boolean;
}

export function ChatArea({
  messages,
  onSendMessage,
  onEditMessage,
  onRegenerateResponse,
  isLoading = false,
  isStreaming = false,
}: ChatAreaProps) {
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Auto-scroll to bottom when new messages arrive
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isStreaming]);

  return (
    <div className="chat-area">
      <div className="chat-messages" ref={messagesContainerRef}>
        {messages.length === 0 ? (
          <div className="empty-chat">
            <div className="empty-chat-icon">💬</div>
            <h2 className="empty-chat-title">Start a conversation</h2>
            <p className="empty-chat-description">
              Send a message to begin chatting with your AI assistant
            </p>
          </div>
        ) : (
          <>
            {messages.map((message) => (
              <Message
                key={message.id}
                message={message}
                onEdit={onEditMessage}
                onRegenerate={onRegenerateResponse}
                isStreaming={isStreaming && message.id === messages[messages.length - 1]?.id && message.role === 'assistant'}
              />
            ))}
            <div ref={messagesEndRef} />
          </>
        )}
      </div>
      
      <MessageInput
        onSend={onSendMessage}
        disabled={isLoading || isStreaming}
        placeholder={isLoading || isStreaming ? 'AI is thinking...' : 'Type your message...'}
      />
    </div>
  );
}

