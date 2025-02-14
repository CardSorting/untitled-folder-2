export class ApiError extends Error {
  constructor(
    message: string,
    public status?: number,
    public details?: string
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export class AudioContextError extends Error {
  constructor(message: string, public details?: string) {
    super(message);
    this.name = 'AudioContextError';
  }
}

export class TranscriptionError extends Error {
  constructor(message: string, public details?: string) {
    super(message);
    this.name = 'TranscriptionError';
  }
}

export class ConfigurationError extends Error {
  constructor(message: string, public details?: string) {
    super(message);
    this.name = 'ConfigurationError';
  }
}
