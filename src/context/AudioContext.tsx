import React, { createContext, useContext, useCallback, useState, useEffect } from 'react';
import { AudioState, AudioContextState } from '../types';
import { useWebSocket } from './WebSocketContext';
import { LogService } from '../services/LogService';
import { TranscriptionFactory } from '../core/application/factory/TranscriptionFactory';
import { ConnectionStateChanged } from '../core/domain/events/ConnectionStateChanged';

interface AudioContextValue extends AudioState, AudioContextState {
  startCapture: () => Promise<void>;
  stopCapture: () => void;
  handleTranscript: (transcript: string) => void;
  status: string;
  error: string;
}

const AudioContext = createContext<AudioContextValue | undefined>(undefined);

const AudioProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isCapturing, setIsCapturing] = useState(false);
  const [error, setError] = useState<string>('');
  const [status, setStatus] = useState<string>('Ready to capture');
  const [transcriptBuffer, setTranscriptBuffer] = useState<string>('');
  
  const { state: wsState } = useWebSocket();
  const logService = LogService.getInstance();
  const factory = TranscriptionFactory.getInstance();

  const handleConnectionStateChange = useCallback((event: ConnectionStateChanged) => {
    if (!event.connected && event.error) {
      setError(event.error);
    }
  }, []);

  // Initialize transcription system
  useEffect(() => {
    const service = factory.initialize({
      maxBufferSize: 100,
      maxRetries: 5,
      processingIntervalMs: 1000,
      onConnectionStateChange: handleConnectionStateChange
    });

    return () => {
      factory.reset();
    };
  }, [handleConnectionStateChange]);

  const handleTranscript = useCallback((transcript: string) => {
    if (!transcript.trim()) return;

    logService.info('Processing transcript', `Length: ${transcript.length} characters`);
    setTranscriptBuffer(prev => prev + transcript + ' ');

    const service = factory.getTranscriptionService();
    if (service) {
      service.handleSendTranscript({
        type: 'SEND_TRANSCRIPT',
        content: transcript,
        captureTimestamp: new Date(),
        priority: 'NORMAL'
      }).catch(error => {
        logService.error(error instanceof Error ? error : new Error(String(error)));
      });
    }
  }, [logService]);

  const startCapture = useCallback(async () => {
    try {
      logService.info('Starting audio capture');
      setError('');
      
      const service = factory.getTranscriptionService();
      if (!service) {
        throw new Error('Transcription service not initialized');
      }

      const result = await service.handleStartCapture({
        type: 'START_CAPTURE'
      });

      if (!result.success) {
        throw new Error(result.error || 'Failed to start capture');
      }

      setIsCapturing(true);
      setStatus('Capturing system audio...');
      logService.info('Audio capture started');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to start capture';
      setError(message);
      logService.error(error instanceof Error ? error : new Error(message));
      stopCapture();
    }
  }, [logService]);

  const stopCapture = useCallback(() => {
    logService.info('Stopping audio capture');
    
    const service = factory.getTranscriptionService();
    if (service) {
      service.handleStopCapture({
        type: 'STOP_CAPTURE'
      }).catch(error => {
        logService.error(error instanceof Error ? error : new Error(String(error)));
      });
    }

    setIsCapturing(false);
    setStatus('Ready to capture system audio');
    setTranscriptBuffer('');
    logService.info('Audio capture stopped successfully');
  }, [logService]);

  const contextValue: AudioContextValue = {
    isCapturing,
    transcriptBuffer,
    lastSpeechTime: null, // Now managed by AudioCapture domain entity
    audioContext: null,
    mediaStream: null,
    recognition: null,
    analyser: null,
    status,
    error,
    startCapture,
    stopCapture,
    handleTranscript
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
