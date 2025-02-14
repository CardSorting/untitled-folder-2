import React, { createContext, useContext, useCallback, useState, useMemo } from 'react';
import { AudioState, AudioContextState, Message } from '../types';
import { ApiService } from '../services/ApiService';
import { AudioService } from '../services/AudioService';
import { TranscriptionService } from '../services/TranscriptionService';
import { StateManager } from '../services/StateManager';
import { LogService } from '../services/LogService';
import { ApiError, AudioContextError, TranscriptionError } from '../types/errors';

interface AudioContextValue extends AudioState, AudioContextState {
  startCapture: () => Promise<void>;
  stopCapture: () => void;
  messages: Message[];
  status: string;
  error: string;
}

const AudioContext = createContext<AudioContextValue | undefined>(undefined);

export function AudioProvider({ children }: { children: React.ReactNode }) {
  const [isCapturing, setIsCapturing] = useState(false);
  
  // Initialize services as singletons using useMemo
  const services = useMemo(() => ({
    state: StateManager.getInstance(),
    api: ApiService.getInstance(),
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

    services.state.addMessage({
      id: Date.now().toString(),
      sender: 'User',
      content: transcript
    });

    try {
      const response = await services.api.sendMessage(transcript);
      
      services.state.addMessage({
        id: Date.now().toString(),
        sender: 'Claude',
        content: response
      });

      services.log.info('Processed transcript successfully', 'Received response from Claude');
    } catch (error) {
      services.state.addMessage({
        id: Date.now().toString(),
        sender: 'System',
        content: "Failed to get Claude's response. Please try again."
      });
      
      handleError(error as Error);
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
      services.state.setStatus('Capturing system audio...');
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
    services.state.setStatus('Ready to capture system audio');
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
    messages: services.state.getMessages(),
    status: services.state.getStatus(),
    error: services.state.getError(),
    startCapture,
    stopCapture
  };

  return <AudioContext.Provider value={contextValue}>{children}</AudioContext.Provider>;
}

export function useAudio() {
  const context = useContext(AudioContext);
  if (context === undefined) {
    throw new Error('useAudio must be used within an AudioProvider');
  }
  return context;
}
