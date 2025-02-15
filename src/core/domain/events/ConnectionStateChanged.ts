export interface ConnectionStateChanged {
  type: 'CONNECTION_STATE_CHANGED';
  connected: boolean;
  timestamp: Date;
  error?: string;
  metadata?: {
    retryAttempt: number;
    lastConnected: Date | null;
  };
}

export function createConnectionStateChangedEvent(
  connected: boolean,
  error?: string,
  metadata?: ConnectionStateChanged['metadata']
): ConnectionStateChanged {
  return {
    type: 'CONNECTION_STATE_CHANGED',
    connected,
    timestamp: new Date(),
    error,
    metadata
  };
}
