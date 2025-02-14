import React from 'react';
import { CaptureControlsProps } from '../../types';
import styles from './CaptureControls.module.css';

export function CaptureControls({ isCapturing, onStartCapture, onStopCapture }: CaptureControlsProps) {
  const handleClick = () => {
    if (isCapturing) {
      onStopCapture();
    } else {
      onStartCapture();
    }
  };

  return (
    <div className={styles.controls}>
      <button
        onClick={handleClick}
        className={`${styles.button} ${isCapturing ? styles.recording : ''}`}
      >
        {isCapturing ? 'Stop Capture' : 'Start Capture'}
      </button>
    </div>
  );
}
