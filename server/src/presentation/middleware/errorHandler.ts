import { Request, Response, NextFunction, Application } from 'express';
import { AppError } from '../../shared/errors/AppError';

export function setupErrorHandling(app: Application): void {
  // Handle 404s
  app.use((req: Request, res: Response) => {
    res.status(404).json({
      error: 'Not Found',
      message: `Cannot ${req.method} ${req.url}`
    });
  });

  // Global error handler
  app.use((error: Error, req: Request, res: Response, _next: NextFunction) => {
    console.error('Error:', error);

    if (error instanceof AppError) {
      return res.status(error.statusCode).json({
        error: error.code,
        message: error.message
      });
    }

    // Default error response for unhandled errors
    return res.status(500).json({
      error: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected error occurred'
    });
  });
}
