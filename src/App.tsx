import React, { useState, useEffect, useCallback } from 'react';
import { AudioProvider, useAudio } from './context/AudioContext';
import { WebSocketProvider } from './context/WebSocketContext';
import { AudioVisualizer } from './components/AudioVisualizer/AudioVisualizer';
import { CaptureControls } from './components/CaptureControls/CaptureControls';
import { TranscriptionDisplay } from './components/TranscriptionDisplay/TranscriptionDisplay';
import { MessageList } from './components/MessageList/MessageList';
import { StatusBar } from './components/StatusBar/StatusBar';
import { ChatSidebar } from './components/ChatSidebar/ChatSidebar';
import styles from './App.module.css';

function AppContent() {
  const {
    isCapturing,
    startCapture,
    stopCapture,
    transcriptBuffer,
    status,
    error,
    audioContext,
    analyser,
    recognition
  } = useAudio();
  const [interimTranscript, setInterimTranscript] = useState('');

  useEffect(() => {
    if (!isCapturing) {
      setInterimTranscript('');
    }
  }, [isCapturing]);

  useEffect(() => {
    if (recognition) {
      const originalOnResult = recognition.onresult;
      recognition.onresult = (event: SpeechRecognitionEvent) => {
        if (originalOnResult) {
          originalOnResult.call(recognition, event);
        }
        
        let currentInterim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          if (!event.results[i].isFinal) {
            currentInterim += event.results[i][0].transcript;
          }
        }
        setInterimTranscript(currentInterim);
      };

      return () => {
        if (recognition) {
          recognition.onresult = originalOnResult;
        }
      };
    }
  }, [recognition]);

  const [isSidebarVisible, setIsSidebarVisible] = useState(false);

  const toggleSidebar = useCallback(() => {
    setIsSidebarVisible(prev => !prev);
  }, []);

  return (
    <div className={styles.container}>
      {/* Mobile Toggle Button */}
      <button 
        className={styles.sidebarToggle}
        onClick={toggleSidebar}
        aria-label="Toggle Sidebar"
      >
        ☰
      </button>

      <div className={`${styles.overlay} ${isSidebarVisible ? styles.visible : ''}`} onClick={toggleSidebar} />
      <ChatSidebar visible={isSidebarVisible} />
      <div className={styles.content}>
        <CaptureControls
          isCapturing={isCapturing}
          onStartCapture={startCapture}
          onStopCapture={stopCapture}
        />
        <StatusBar status={status} error={error} />
        <AudioVisualizer 
          analyser={analyser} 
          isCapturing={isCapturing} 
        />
        <TranscriptionDisplay
          transcriptBuffer={transcriptBuffer}
          interimTranscript={interimTranscript}
        />
        <MessageList />
      </div>
    </div>
  );
}

export default function App() {
  return (
    <WebSocketProvider>
      <AudioProvider>
        <AppContent />
      </AudioProvider>
    </WebSocketProvider>
  );
}
