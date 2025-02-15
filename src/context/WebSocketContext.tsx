import React, { createContext, useContext, useEffect, useState } from 'react';
import { WebSocketMessage, WebSocketState, ChatSession } from '../types/websocket';
import { WebSocketService } from '../services/WebSocketService';

interface WebSocketContextValue {
  state: WebSocketState;
  messages: WebSocketMessage[];
  sessions: ChatSession[];
  currentSession: ChatSession | null;
  sendMessage: (content: string) => void;
  clearMessages: () => void;
  streamingMessages: Map<string, WebSocketMessage>;
  createSession: (name: string) => Promise<void>;
  switchSession: (sessionId: string) => Promise<void>;
  deleteSession: (sessionId: string) => Promise<void>;
  renameSession: (sessionId: string, name: string) => Promise<void>;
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
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [currentSession, setCurrentSession] = useState<ChatSession | null>(null);
  const webSocketService = WebSocketService.getInstance();

  useEffect(() => {
    const handleStateChange = async (newState: WebSocketState) => {
      setState(newState);
      // When connected, fetch historical messages and sessions
      if (newState.connected) {
        try {
          const [messagesResponse, sessionsResponse] = await Promise.all([
            fetch(`${import.meta.env.VITE_API_URL}/messages/recent`),
            fetch(`${import.meta.env.VITE_API_URL}/sessions`)
          ]);
          
          if (messagesResponse.ok) {
            const historicalMessages = await messagesResponse.json();
            setMessages(historicalMessages);
          }
          
          if (sessionsResponse.ok) {
            const sessionData = await sessionsResponse.json();
            setSessions(sessionData);
            if (sessionData.length > 0) {
              setCurrentSession(sessionData[0]);
            }
          }
        } catch (error) {
          console.error('Failed to fetch historical data:', error);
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

  useEffect(() => {
    const handleSessionUpdate = (updatedSessions: ChatSession[]) => {
      setSessions(updatedSessions);
      // Update current session if it exists in the updated sessions
      if (currentSession) {
        const updatedCurrentSession = updatedSessions.find(s => s.id === currentSession.id);
        if (updatedCurrentSession) {
          setCurrentSession(updatedCurrentSession);
        }
      }
    };

    webSocketService.onSessionUpdate(handleSessionUpdate);

    return () => {
      webSocketService.removeListener('sessionUpdate', handleSessionUpdate);
    };
  }, [currentSession]);

  const createSession = async (name: string) => {
    const session = await webSocketService.createSession(name);
    await switchSession(session.id);
  };

  const switchSession = async (sessionId: string) => {
    await webSocketService.switchSession(sessionId);
    const session = sessions.find(s => s.id === sessionId);
    if (session) {
      setCurrentSession(session);
    }
  };

  const deleteSession = async (sessionId: string) => {
    await webSocketService.deleteSession(sessionId);
    if (currentSession?.id === sessionId) {
      setCurrentSession(null);
    }
  };

  const renameSession = async (sessionId: string, name: string) => {
    await webSocketService.renameSession(sessionId, name);
  };

  const value: WebSocketContextValue = {
    state,
    messages,
    sessions,
    currentSession,
    sendMessage,
    clearMessages,
    streamingMessages,
    createSession,
    switchSession,
    deleteSession,
    renameSession
  };

  return (
    <WebSocketContext.Provider value={value}>
      {children}
    </WebSocketContext.Provider>
  );
}
