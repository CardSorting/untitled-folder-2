import React, { createContext, useContext, useEffect, useState } from 'react';
import { WebSocketMessage, WebSocketState } from '../types/websocket';
import { WebSocketService } from '../services/WebSocketService';

interface WebSocketContextValue {
  state: WebSocketState;
  messages: WebSocketMessage[];
  sendMessage: (content: string) => void;
  clearMessages: () => void;
  streamingMessages: Map<string, WebSocketMessage>;
}

const WebSocketContext = createContext<WebSocketContextValue | null>(null);

export function useWebSocket() {
  const context = useContext(WebSocketContext);
  if (!context) {
    throw new Error('useWebSocket must be used within a WebSocketProvider');
  }
  return context;
}

interface WebSocketProviderProps {
  children: React.ReactNode;
}

export function WebSocketProvider({ children }: WebSocketProviderProps) {
  const [state, setState] = useState<WebSocketState>({ connected: false });
  const [messages, setMessages] = useState<WebSocketMessage[]>([]);
  const [streamingMessages, setStreamingMessages] = useState<Map<string, WebSocketMessage>>(new Map());
  const webSocketService = WebSocketService.getInstance();

  useEffect(() => {
    const handleStateChange = async (newState: WebSocketState) => {
      setState(newState);
      // When connected, fetch historical messages
      if (newState.connected) {
        try {
          const response = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:3000/api'}/messages/recent`);
          if (response.ok) {
            const historicalMessages = await response.json();
            setMessages(historicalMessages);
          }
        } catch (error) {
          console.error('Failed to fetch historical messages:', error);
        }
      }
    };

    const handleMessage = (message: WebSocketMessage) => {
      if (message.type === 'stream') {
        setStreamingMessages(prev => {
          const newMap = new Map(prev);
          if (message.streamComplete) {
            newMap.delete(message.parentMessageId!);
            setMessages(prevMessages => [...prevMessages, {
              ...message,
              type: 'message'
            }]);
          } else {
            newMap.set(message.parentMessageId!, message);
          }
          return newMap;
        });
      } else {
        setMessages(prev => [...prev, message]);
      }
    };

    const handleError = (error: Error) => {
      setState(prev => ({ ...prev, error: error.message }));
    };

    // Set up event listeners
    webSocketService.onStateChange(handleStateChange);
    webSocketService.onMessage(handleMessage);
    webSocketService.onError(handleError);

    // Connect to WebSocket
    webSocketService.connect().catch(error => {
      setState({ connected: false, error: error.message });
    });

    // Cleanup
    return () => {
      webSocketService.removeListener('stateChange', handleStateChange);
      webSocketService.removeListener('message', handleMessage);
      webSocketService.removeListener('error', handleError);
      webSocketService.disconnect();
    };
  }, []);

  const sendMessage = (content: string) => {
    try {
      webSocketService.sendMessage(content);
    } catch (error) {
      if (error instanceof Error) {
        setState(prev => ({ ...prev, error: error.message }));
      }
    }
  };

  const clearMessages = () => {
    setMessages([]);
  };

  const value: WebSocketContextValue = {
    state,
    messages,
    sendMessage,
    clearMessages,
    streamingMessages
  };

  return (
    <WebSocketContext.Provider value={value}>
      {children}
    </WebSocketContext.Provider>
  );
}
