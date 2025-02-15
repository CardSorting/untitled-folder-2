import React, { createContext, useContext, useCallback, useState, useMemo } from 'react';
import { AudioState, AudioContextState } from '../types';
import { AudioService } from '../services/AudioService';
import { useWebSocket } from './WebSocketContext';
import { TranscriptionService } from '../services/TranscriptionService';
import { StateManager } from '../services/StateManager';
import { LogService } from '../services/LogService';
import { ApiError, AudioContextError, TranscriptionError } from '../types/errors';

interface AudioContextValue extends AudioState, AudioContextState {
  startCapture: () => Promise<void>;
  stopCapture: () => void;
  status: string;
  error: string;
}

const AudioContext = createContext<AudioContextValue | undefined>(undefined);

const AudioProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isCapturing, setIsCapturing] = useState(false);
  
  const { sendMessage, state: wsState } = useWebSocket();

  // Initialize services as singletons using useMemo
  const services = useMemo(() => ({
    state: StateManager.getInstance(),
    audio: AudioService.getInstance(),
    transcription: TranscriptionService.getInstance(),
    log: LogService.getInstance()
  }), []);

  const handleError = useCallback((error: Error) => {
    services.log.error(error);
    services.state.setError(error.message);
  }, [services]);

  const processTranscript = useCallback(async (transcript: string) => {
    if (!transcript.trim()) return;

    services.log.info('Processing transcript', `Length: ${transcript.length} characters`);

    try {
      // Check WebSocket connection state before sending
      if (!wsState.connected) {
        throw new Error('Cannot send transcript: WebSocket not connected');
      }
      
      sendMessage(transcript);
      services.log.info('Sent transcript via WebSocket');
    } catch (error) {
      services.log.error(error instanceof Error ? error : new Error(String(error)));
      // Don't stop audio capture for websocket errors, just log them
    }
  }, [services, handleError]);

  const startCapture = useCallback(async () => {
    try {
      services.log.info('Starting audio capture');
      services.state.clearError();
      
      await services.audio.createAudioContext();
      services.log.info('Audio context created successfully');
      
      services.transcription.onTranscript((transcript: string) => {
        services.state.setTranscriptBuffer(services.state.getTranscriptBuffer() + transcript + ' ');
        services.state.setLastSpeechTime(Date.now());
        processTranscript(transcript);
      });

      services.transcription.onError(handleError);
      services.transcription.startRecognition();
      services.log.info('Speech recognition started');

      setIsCapturing(true);
      services.state.setStatus('Capturing system audio... (Select a window/tab to share audio from)');
    } catch (error) {
      handleError(error as Error);
      stopCapture();
    }
  }, [services, handleError, processTranscript]);

  const stopCapture = useCallback(() => {
    services.log.info('Stopping audio capture');
    services.audio.cleanup();
    services.transcription.stopRecognition();
    setIsCapturing(false);
    services.state.setStatus('Ready to capture system audio (will prompt for audio sharing)');
    services.state.clearTranscriptBuffer();
    services.state.setLastSpeechTime(null);
    services.log.info('Audio capture stopped successfully');
  }, [services]);

  const contextValue: AudioContextValue = {
    isCapturing,
    transcriptBuffer: services.state.getTranscriptBuffer(),
    lastSpeechTime: services.state.getLastSpeechTime(),
    audioContext: null, // These are managed internally by AudioService now
    mediaStream: null,
    recognition: null,
    analyser: null,
    status: services.state.getStatus(),
    error: services.state.getError(),
    startCapture,
    stopCapture
  };

  return <AudioContext.Provider value={contextValue}>{children}</AudioContext.Provider>;
}

// Export hooks and components consistently for Fast Refresh
const useAudio = () => {
  const context = useContext(AudioContext);
  if (context === undefined) {
    throw new Error('useAudio must be used within an AudioProvider');
  }
  return context;
};

export { AudioProvider };
export { useAudio };
