import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { AudioVisualizer } from '../../components/AudioVisualizer/AudioVisualizer';
import { CaptureControls } from '../../components/CaptureControls/CaptureControls';
import { TranscriptionDisplay } from '../../components/TranscriptionDisplay/TranscriptionDisplay';
import { MessageList } from '../../components/MessageList/MessageList';
import { StatusBar } from '../../components/StatusBar/StatusBar';
import { useAudio } from '../../context/AudioContext';
import { useWebSocket } from '../../context/WebSocketContext';
import styles from './ChatPage.module.css';

export function ChatPage() {
  const {
    isCapturing,
    startCapture,
    stopCapture,
    transcriptBuffer,
    status,
    error,
    analyser,
    recognition
  } = useAudio();
  const navigate = useNavigate();
  const { sessionId } = useParams();
  const [interimTranscript, setInterimTranscript] = useState('');
  const { switchSession } = useWebSocket();

  useEffect(() => {
    if (sessionId) {
      switchSession(sessionId);
    }
  }, [sessionId, switchSession]);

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

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <button 
          onClick={() => navigate('/chats')} 
          className={styles.historyButton}
          title="View Chat History"
        >
          ≣
        </button>
      </header>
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
