import { ApiError, AudioContextError, TranscriptionError, ConfigurationError } from '../types/errors';

type ErrorType = 'API' | 'AUDIO' | 'TRANSCRIPTION' | 'CONFIG' | 'UNKNOWN';
type LogLevel = 'INFO' | 'WARN' | 'ERROR';

interface LogEntry {
  timestamp: string;
  level: LogLevel;
  type?: ErrorType;
  message: string;
  details?: string;
  error?: Error;
}

export class LogService {
  private static instance: LogService;
  private logs: LogEntry[] = [];
  private readonly MAX_LOGS = 1000;

  private constructor() {}

  public static getInstance(): LogService {
    if (!LogService.instance) {
      LogService.instance = new LogService();
    }
    return LogService.instance;
  }

  private getErrorType(error: Error): ErrorType {
    if (error instanceof ApiError) return 'API';
    if (error instanceof AudioContextError) return 'AUDIO';
    if (error instanceof TranscriptionError) return 'TRANSCRIPTION';
    if (error instanceof ConfigurationError) return 'CONFIG';
    return 'UNKNOWN';
  }

  private formatError(error: Error): string {
    let details = '';

    if (error instanceof ApiError) {
      details = `Status: ${error.status}, Details: ${error.details}`;
    } else if (
      error instanceof AudioContextError ||
      error instanceof TranscriptionError ||
      error instanceof ConfigurationError
    ) {
      details = error.details || '';
    }

    return details ? `${error.message} - ${details}` : error.message;
  }

  private addLog(entry: LogEntry): void {
    this.logs.push(entry);
    
    // Keep logs under the maximum limit
    if (this.logs.length > this.MAX_LOGS) {
      this.logs = this.logs.slice(-this.MAX_LOGS);
    }

    // Log to console with appropriate method
    const consoleArgs = [
      `[${entry.timestamp}] ${entry.type ? `[${entry.type}] ` : ''}${entry.message}`,
      entry.details ? `\nDetails: ${entry.details}` : '',
      entry.error ? '\nError:' : '',
      entry.error || ''
    ].filter(Boolean);

    switch (entry.level) {
      case 'ERROR':
        console.error(...consoleArgs);
        break;
      case 'WARN':
        console.warn(...consoleArgs);
        break;
      default:
        console.log(...consoleArgs);
    }
  }

  public info(message: string, details?: string): void {
    this.addLog({
      timestamp: new Date().toISOString(),
      level: 'INFO',
      message,
      details
    });
  }

  public warn(message: string, details?: string): void {
    this.addLog({
      timestamp: new Date().toISOString(),
      level: 'WARN',
      message,
      details
    });
  }

  public error(error: Error | string): void {
    const timestamp = new Date().toISOString();

    if (error instanceof Error) {
      const type = this.getErrorType(error);
      const formattedMessage = this.formatError(error);

      this.addLog({
        timestamp,
        level: 'ERROR',
        type,
        message: formattedMessage,
        error
      });
    } else {
      this.addLog({
        timestamp,
        level: 'ERROR',
        message: error
      });
    }
  }

  public getLogs(): LogEntry[] {
    return [...this.logs];
  }

  public getRecentErrors(count: number = 10): LogEntry[] {
    return this.logs
      .filter(log => log.level === 'ERROR')
      .slice(-count);
  }

  public clearLogs(): void {
    this.logs = [];
  }
}
