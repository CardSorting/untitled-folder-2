import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AudioProvider } from './context/AudioContext';
import { WebSocketProvider } from './context/WebSocketContext';
import { ChatPage } from './pages/ChatPage/ChatPage';
import { ChatHistoryPage } from './pages/ChatHistoryPage/ChatHistoryPage';

export default function App() {
  return (
    <BrowserRouter>
      <WebSocketProvider>
        <AudioProvider>
          <Routes>
            <Route path="/" element={<ChatPage />} />
            <Route path="/chats" element={<ChatHistoryPage />} />
            <Route path="/chats/:sessionId" element={<ChatPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AudioProvider>
      </WebSocketProvider>
    </BrowserRouter>
  );
}
