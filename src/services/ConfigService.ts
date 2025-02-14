import { ConfigurationError } from '../types/errors';

interface Config {
  apiUrl: string;
  wsUrl: string;
}

export class ConfigService {
  private static instance: ConfigService;
  private config: Config;

  private constructor() {
    this.config = this.loadConfig();
    this.validateConfig();
  }

  public static getInstance(): ConfigService {
    if (!ConfigService.instance) {
      ConfigService.instance = new ConfigService();
    }
    return ConfigService.instance;
  }

  private loadConfig(): Config {
    return {
      apiUrl: import.meta.env.VITE_API_URL,
      wsUrl: import.meta.env.VITE_WS_URL
    };
  }

  private validateConfig(): void {
    if (!this.config.apiUrl) {
      throw new ConfigurationError(
        'API URL is not configured',
        'Please ensure VITE_API_URL is set in your environment variables'
      );
    }

    if (!this.config.wsUrl) {
      throw new ConfigurationError(
        'WebSocket URL is not configured',
        'Please ensure VITE_WS_URL is set in your environment variables'
      );
    }

    try {
      new URL(this.config.apiUrl);
      new URL(this.config.wsUrl);
    } catch (error) {
      throw new ConfigurationError(
        'Invalid URL format',
        `One of the configured URLs is not valid`
      );
    }
  }

  public getConfig(): Config {
    return { ...this.config };
  }

  public getApiUrl(): string {
    return this.config.apiUrl;
  }

  public getWsUrl(): string {
    return this.config.wsUrl;
  }

  // Method to validate a specific URL
  public static validateUrl(url: string, name: string): void {
    if (!url) {
      throw new ConfigurationError(
        `${name} is not configured`,
        `Please ensure ${name} is provided`
      );
    }

    try {
      new URL(url);
    } catch (error) {
      throw new ConfigurationError(
        `Invalid ${name} format`,
        `The configured URL "${url}" is not a valid URL`
      );
    }
  }
}
