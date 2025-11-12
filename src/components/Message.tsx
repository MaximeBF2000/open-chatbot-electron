import React, { useState } from 'react';
import { Pencil, RotateCw } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import type { Message as MessageType } from '../types';
import './Message.css';

interface MessageProps {
  message: MessageType;
  onEdit?: (messageId: string, newContent: string) => void;
  onRegenerate?: (messageId: string) => void;
  isStreaming?: boolean;
}

export function Message({ message, onEdit, onRegenerate, isStreaming = false }: MessageProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editContent, setEditContent] = useState(message.content);
  const isUser = message.role === 'user';

  // Update editContent when message content changes (e.g., after save)
  React.useEffect(() => {
    if (!isEditing) {
      setEditContent(message.content);
    }
  }, [message.content, isEditing]);

  const handleEdit = () => {
    if (isEditing) {
      // Save the edit
      if (onEdit) {
        onEdit(message.id, editContent);
      }
      setIsEditing(false);
    } else {
      // Start editing
      setIsEditing(true);
    }
  };

  const handleCancel = () => {
    setEditContent(message.content);
    setIsEditing(false);
  };

  const formatContent = (content: string) => {
    // For user messages, keep simple text formatting
    if (isUser) {
      return content
        .split('\n')
        .map((line, i) => (
          <React.Fragment key={i}>
            {line}
            {i < content.split('\n').length - 1 && <br />}
          </React.Fragment>
        ));
    }
    // For assistant messages, use markdown
    return <ReactMarkdown>{content}</ReactMarkdown>;
  };

  return (
    <div className={`message-wrapper ${isUser ? 'message-wrapper-user' : 'message-wrapper-assistant'}`}>
      <div className="message-container">
        <div className={`message ${isUser ? 'message-user' : 'message-assistant'}`}>
          {isEditing && isUser ? (
            <div className="message-edit">
              <textarea
                value={editContent}
                onChange={(e) => setEditContent(e.target.value)}
                className="message-edit-input"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                    handleEdit();
                  } else if (e.key === 'Escape') {
                    handleCancel();
                  }
                }}
              />
              <div className="message-edit-actions">
                <button onClick={handleEdit} className="save-button">
                  Save
                </button>
                <button onClick={handleCancel} className="cancel-button">
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <div className="message-content">
              <div className="message-text">{formatContent(message.content)}</div>
              {isStreaming && (
                <div className="message-streaming-indicator">
                  <span className="streaming-dot"></span>
                  <span className="streaming-dot"></span>
                  <span className="streaming-dot"></span>
                </div>
              )}
            </div>
          )}
        </div>
        
        {!isEditing && (
          <div className="message-actions">
            {isUser && onEdit && (
              <button
                className="message-action-button"
                onClick={handleEdit}
                title="Edit message"
                aria-label="Edit message"
              >
                <Pencil size={14} />
              </button>
            )}
            {!isUser && onRegenerate && (
              <button
                className="message-action-button"
                onClick={() => onRegenerate(message.id)}
                title="Regenerate response"
                aria-label="Regenerate response"
              >
                <RotateCw size={14} />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

