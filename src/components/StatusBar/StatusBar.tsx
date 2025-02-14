import React from 'react';
import { StatusBarProps } from '../../types';
import styles from './StatusBar.module.css';

export function StatusBar({ status, error }: StatusBarProps) {
  return (
    <>
      {status && <div className={styles.status}>{status}</div>}
      {error && <div className={styles.error}>{error}</div>}
    </>
  );
}
