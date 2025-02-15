import React, { useEffect, useRef } from 'react';
import { useWebSocket } from '../../context/WebSocketContext';
import styles from './MessageList.module.css';

export function MessageList() {
  const { messages, state, streamingMessages, currentSession } = useWebSocket();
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

  const renderMessages = () => {
    const sessionMessages = messages.filter(msg => msg.sessionId === currentSession?.id);
    const allMessages = [...sessionMessages];
    
    // Insert streaming messages at their appropriate positions
    streamingMessages.forEach((streamMsg) => {
      if (streamMsg.parentMessageId) {
        const parentIndex = allMessages.findIndex(
          (msg) => msg.id === streamMsg.parentMessageId
        );
        if (parentIndex !== -1) {
          allMessages.splice(parentIndex + 1, 0, streamMsg);
        } else {
          allMessages.push(streamMsg);
        }
      } else {
        allMessages.push(streamMsg);
      }
    });

    return allMessages.map((message) => (
      <div
        key={message.id}
        className={`${styles.message} ${styles[message.sender.toLowerCase()]}`}
      >
        <div className={styles.messageSender}>{message.sender}</div>
        <div className={styles.messageContent}>
          {renderContent(message.content, message.type)}
        </div>
      </div>
    ));
  };

  return (
    <div className={styles.messageList} ref={listRef}>
      {renderMessages()}
    </div>
  );
}
