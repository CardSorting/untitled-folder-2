import React from 'react';
import { TranscriptionDisplayProps } from '../../types';
import styles from './TranscriptionDisplay.module.css';

export function TranscriptionDisplay({ transcriptBuffer, interimTranscript }: TranscriptionDisplayProps) {
  return (
    <div className={styles.container}>
      <h3>Current Transcription:</h3>
      <div className={styles.transcription}>
        {transcriptBuffer && (
          <div className={styles.buffer}>
            <span>Buffered: </span>
            {transcriptBuffer}
          </div>
        )}
        {interimTranscript && (
          <div className={styles.interim}>
            <span>Current: </span>
            {interimTranscript}
          </div>
        )}
        {!transcriptBuffer && !interimTranscript && (
          <div className={styles.placeholder}>
            Waiting for speech...
          </div>
        )}
      </div>
    </div>
  );
}
