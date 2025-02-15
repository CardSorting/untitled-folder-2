export interface StartCaptureCommand {
  type: 'START_CAPTURE';
  deviceId?: string;
  maxBufferSize?: number;
}

export interface StopCaptureCommand {
  type: 'STOP_CAPTURE';
  reason?: string;
}

export interface SendTranscriptCommand {
  type: 'SEND_TRANSCRIPT';
  content: string;
  captureTimestamp: Date;
  priority: 'HIGH' | 'NORMAL';
}

export type TranscriptionCommand = 
  | StartCaptureCommand 
  | StopCaptureCommand 
  | SendTranscriptCommand;
