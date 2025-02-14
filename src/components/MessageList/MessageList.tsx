import React, { useEffect, useRef } from 'react';
import { useWebSocket } from '../../context/WebSocketContext';
import styles from './MessageList.module.css';

export function MessageList() {
  const { messages, state } = useWebSocket();
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages]);

  const renderContent = (content: string, type: 'message' | 'stream' | 'error') => {
    if (type === 'stream') {
      return (
        <div className={styles.streamContent}>
          {content}
          <span className={styles.cursor}>▋</span>
        </div>
      );
    }
    return content;
  };

  if (!state.connected) {
    return (
      <div className={styles.messageList} ref={listRef}>
        <div className={`${styles.message} ${styles.system}`}>
          <div className={styles.messageSender}>System</div>
          <div className={styles.messageContent}>
            {state.error || 'Connecting to server...'}
          </div>
        </div>
      </div>
    );
  }

  if (messages.length === 0) {
    return (
      <div className={styles.messageList} ref={listRef}>
        <div className={`${styles.message} ${styles.skeleton} ${styles.user}`}>
          <div className={styles.messageSender}>User</div>
          <div className={styles.messageContent}>Try speaking to start a conversation...</div>
        </div>
        <div className={`${styles.message} ${styles.skeleton} ${styles.ai}`}>
          <div className={styles.messageSender}>Claude</div>
          <div className={styles.messageContent}>I'm here to help! Click the Start Capture button to begin.</div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.messageList} ref={listRef}>
      {messages.map((message) => (
        <div
          key={message.id}
          className={`${styles.message} ${styles[message.sender.toLowerCase()]}`}
        >
          <div className={styles.messageSender}>{message.sender}</div>
          <div className={styles.messageContent}>
            {renderContent(message.content, message.type)}
          </div>
        </div>
      ))}
    </div>
  );
}
