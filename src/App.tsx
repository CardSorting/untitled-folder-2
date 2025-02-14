import React, { useState, useEffect } from 'react';
import { AudioProvider, useAudio } from './context/AudioContext';
import { AudioVisualizer } from './components/AudioVisualizer/AudioVisualizer';
import { CaptureControls } from './components/CaptureControls/CaptureControls';
import { TranscriptionDisplay } from './components/TranscriptionDisplay/TranscriptionDisplay';
import { MessageList } from './components/MessageList/MessageList';
import { StatusBar } from './components/StatusBar/StatusBar';
import styles from './App.module.css';

function AppContent() {
  const {
    isCapturing,
    startCapture,
    stopCapture,
    transcriptBuffer,
    messages,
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

  return (
    <div className={styles.container}>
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
      <MessageList messages={messages} />
    </div>
  );
}

export default function App() {
  return (
    <AudioProvider>
      <AppContent />
    </AudioProvider>
  );
}
