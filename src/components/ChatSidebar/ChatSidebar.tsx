import React from 'react';
import { useWebSocket } from '../../context/WebSocketContext';
import styles from './ChatSidebar.module.css';

interface ChatSidebarProps {
  visible?: boolean;
}

export function ChatSidebar({ visible = false }: ChatSidebarProps) {
  const { sessions, currentSession, createSession, switchSession, deleteSession, renameSession } = useWebSocket();

  const handleCreateSession = () => {
    createSession('New Chat');
  };

  const handleSwitchSession = (sessionId: string) => {
    switchSession(sessionId);
  };

  const handleDeleteSession = (sessionId: string, event: React.MouseEvent) => {
    event.stopPropagation();
    if (window.confirm('Are you sure you want to delete this chat?')) {
      deleteSession(sessionId);
    }
  };

  const handleRenameSession = (sessionId: string, event: React.MouseEvent) => {
    event.stopPropagation();
    const newName = window.prompt('Enter new name for this chat:');
    if (newName) {
      renameSession(sessionId, newName);
    }
  };

  return (
    <>
      <div className={`${styles.sidebar} ${visible ? styles.visible : ''}`}>
        <div className={styles.header}>
          <button className={styles.newChatButton} onClick={handleCreateSession}>
            New Chat
          </button>
        </div>
        <div className={styles.sessionList}>
        {sessions.map((session) => (
          <div
            key={session.id}
            className={`${styles.sessionItem} ${
              currentSession?.id === session.id ? styles.active : ''
            }`}
            onClick={() => handleSwitchSession(session.id)}
          >
            <div className={styles.sessionInfo}>
              <span className={styles.sessionName}>{session.name}</span>
              <div className={styles.sessionDetails}>
                <span className={styles.timestamp}>
                  {new Date(session.createdAt).toLocaleString()}
                </span>
                <span className={styles.messageCount}>
                  {session.messageCount} messages
                </span>
              </div>
            </div>
            <div className={styles.sessionActions}>
              <button
                className={styles.actionButton}
                onClick={(e) => handleRenameSession(session.id, e)}
                title="Rename chat"
              >
                ✎
              </button>
              <button
                className={styles.actionButton}
                onClick={(e) => handleDeleteSession(session.id, e)}
                title="Delete chat"
              >
                ×
              </button>
            </div>
          </div>
        ))}
        </div>
      </div>
    </>
  );
}
