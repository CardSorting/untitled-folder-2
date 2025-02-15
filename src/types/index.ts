export interface Message {
    id: string;
    sender: 'User' | 'Claude' | 'System';
    content: string;
}

export interface AudioState {
    isCapturing: boolean;
    transcriptBuffer: string;
    lastSpeechTime: Date | null;
}

export interface AudioContextState {
    audioContext: globalThis.AudioContext | null;
    mediaStream: MediaStream | null;
    recognition: globalThis.SpeechRecognition | null;
    analyser: AnalyserNode | null;
    systemAudio: {
        hasSystemAudio: boolean;
        systemAudioError?: string;
    };
}

export interface VisualizerProps {
    analyser: AnalyserNode | null;
    isCapturing: boolean;
}

export interface CaptureControlsProps {
    isCapturing: boolean;
    onStartCapture: () => Promise<void>;
    onStopCapture: () => void;
}

export interface TranscriptionDisplayProps {
    transcriptBuffer: string;
    interimTranscript: string;
}

export interface MessageListProps {
    messages: Message[];
}

export interface StatusBarProps {
    status: string;
    error: string;
}
