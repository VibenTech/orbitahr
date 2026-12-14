import type { Request, Response } from 'express';
import type { ApiResponse, PaginatedResponse } from '../types';

export class ResponseHelper {
  static success<T>(res: Response, message: string, data?: T, statusCode: number = 200): void {
    const response: ApiResponse<T> = {
      success: true,
      message,
      data,
    };
    res.status(statusCode).json(response);
  }

  static error(res: Response, message: string, statusCode: number = 400, error?: string): void {
    const response: ApiResponse = {
      success: false,
      message,
      error,
    };
    res.status(statusCode).json(response);
  }

  static paginated<T>(
    res: Response,
    message: string,
    data: T[],
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    },
    statusCode: number = 200
  ): void {
    const response: PaginatedResponse<T> = {
      success: true,
      message,
      data,
      pagination,
    };
    res.status(statusCode).json(response);
  }

  static created<T>(res: Response, message: string, data?: T): void {
    this.success(res, message, data, 201);
  }

  static notFound(res: Response, message: string = 'Resource not found'): void {
    this.error(res, message, 404);
  }

  static unauthorized(res: Response, message: string = 'Unauthorized'): void {
    this.error(res, message, 401);
  }

  static forbidden(res: Response, message: string = 'Forbidden'): void {
    this.error(res, message, 403);
  }

  static internalError(res: Response, message: string = 'Internal server error'): void {
    this.error(res, message, 500);
  }
}

// Helper functions for direct use
export function successResponse<T>(data: T, message: string = 'Success', pagination?: any) {
  const response: ApiResponse<T> = {
    success: true,
    message,
    data,
  };
  
  if (pagination) {
    (response as any).pagination = pagination;
  }
  
  return response;
}

/**
 * A raw Prisma error quotes the query, its values and the server's file paths.
 * Controllers pass thrown messages straight through as 4xx text, so anything
 * that looks like one is replaced here, where every controller passes.
 */
function readerMessage(message: string): string {
  if (!/Invalid `[^`]*` invocation/.test(message)) return message;
  if (message.includes('Unique constraint')) return 'This already exists';
  return 'Some of the details entered are not valid';
}

export function errorResponse(message: string = 'Error', error?: string, req?: Pick<Request, 'requestId'>) {
  const response: ApiResponse = {
    success: false,
    message: readerMessage(message),
    error,
  };
  if (req?.requestId) {
    response.requestId = req.requestId;
  }
  return response;
}

// sendResponse function for direct use in controllers
export function sendResponse<T>(res: Response, statusCode: number, message: string, data?: T): void {
  const response: ApiResponse<T> = {
    success: statusCode >= 200 && statusCode < 300,
    message,
    data,
  };
  res.status(statusCode).json(response);
}
