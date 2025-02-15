import React from 'react';
import { useWebSocket } from '../../context/WebSocketContext';
import { useNavigate } from 'react-router-dom';
import styles from './ChatHistoryPage.module.css';

export function ChatHistoryPage() {
  const { sessions, deleteSession, renameSession } = useWebSocket();
  const navigate = useNavigate();

  const handleOpenChat = (sessionId: string) => {
    navigate(`/chats/${sessionId}`);
  };

  const handleDeleteSession = async (sessionId: string, event: React.MouseEvent) => {
    event.stopPropagation();
    if (window.confirm('Are you sure you want to delete this chat?')) {
      await deleteSession(sessionId);
    }
  };

  const handleRenameSession = async (sessionId: string, event: React.MouseEvent) => {
    event.stopPropagation();
    const newName = window.prompt('Enter new name for this chat:');
    if (newName) {
      await renameSession(sessionId, newName);
    }
  };

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <h1>Chat History</h1>
        <button onClick={() => navigate('/')} className={styles.newChatButton}>
          New Chat
        </button>
      </header>

      <div className={styles.chatList}>
        {sessions.map((session) => (
          <div
            key={session.id}
            className={styles.chatItem}
            onClick={() => handleOpenChat(session.id)}
          >
            <div className={styles.chatInfo}>
              <h3 className={styles.chatTitle}>{session.name}</h3>
              <div className={styles.chatMetadata}>
                <span className={styles.timestamp}>
                  {new Date(session.createdAt).toLocaleString()}
                </span>
                <span className={styles.messageCount}>
                  {session.messageCount} messages
                </span>
              </div>
            </div>
            <div className={styles.actions}>
              <button
                onClick={(e) => handleRenameSession(session.id, e)}
                className={styles.actionButton}
                title="Rename chat"
              >
                ✎
              </button>
              <button
                onClick={(e) => handleDeleteSession(session.id, e)}
                className={styles.actionButton}
                title="Delete chat"
              >
                ×
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
