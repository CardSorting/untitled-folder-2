import { ApiError } from '../types/errors';
import { IApiService } from '../types/interfaces';
import { ConfigService } from './ConfigService';
import { LogService } from './LogService';

export class ApiService implements IApiService {
  private static instance: ApiService | null = null;
  private readonly configService: ConfigService;
  private readonly logService: LogService;
  private readonly MAX_RETRIES = 2;
  private readonly RETRY_DELAY = 1000;

  public static getInstance(): ApiService {
    if (!ApiService.instance) {
      ApiService.instance = new ApiService();
    }
    return ApiService.instance;
  }

  private constructor() {
    this.configService = ConfigService.getInstance();
    this.logService = LogService.getInstance();
  }

  public validateEnvironment(): void {
    // ConfigService validates the API URL on instantiation
    // This method is kept for interface compatibility
  }

  public async sendMessage(message: string): Promise<string> {
    let lastError: Error | null = null;
    
    for (let attempt = 0; attempt <= this.MAX_RETRIES; attempt++) {
      this.logService.info(
        `Sending message attempt ${attempt + 1}/${this.MAX_RETRIES + 1}`,
        `Message length: ${message.length} characters`
      );
      try {
        if (attempt > 0) {
          this.logService.warn(
            `Retrying request after failure`,
            `Attempt ${attempt + 1}, delay: ${this.RETRY_DELAY * attempt}ms`
          );
          await this.delay(this.RETRY_DELAY * attempt);
        }

        const response = await this.makeRequest(message);
        this.logService.info('Message sent successfully', 'Received valid response from server');
        return response;
      } catch (error) {
        lastError = error as Error;
        this.logService.error(lastError);
        
        // Don't retry if it's a client error (4xx)
        if (error instanceof ApiError && error.status && error.status < 500) {
          this.logService.warn(
            'Not retrying client error',
            `Status: ${error.status}, Message: ${error.message}`
          );
          throw error;
        }
        
        // On last attempt, throw the error
        if (attempt === this.MAX_RETRIES) {
          this.logService.error(
            new ApiError(
              'Max retry attempts reached',
              500,
              `Failed after ${this.MAX_RETRIES + 1} attempts`
            )
          );
          throw lastError;
        }
      }
    }

    // This should never happen due to the throw in the loop
    throw lastError || new Error('Unknown error occurred');
  }

  private async makeRequest(message: string): Promise<string> {
    const response = await fetch(`${this.configService.getApiUrl()}/anthropic/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ message }),
    });

    const text = await response.text();
    
    if (!response.ok) {
      let errorMessage: string;
      let details: string | undefined;
      
      try {
        const error = JSON.parse(text);
        errorMessage = error.error || 'Failed to get response from server';
        details = error.details;
      } catch {
        errorMessage = text || `HTTP error! status: ${response.status}`;
      }
      
      throw new ApiError(errorMessage, response.status, details);
    }

    try {
      const data = JSON.parse(text);
      return data.response || 'No response content';
    } catch (parseError) {
      throw new ApiError(
        'Invalid response format from server',
        response.status,
        'Response was not valid JSON'
      );
    }
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}
