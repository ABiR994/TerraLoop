import { randomUUID } from 'node:crypto';
import type { Response } from 'express';

export function sendError(
  res: Response,
  status: number,
  code: string,
  message: string,
  details?: unknown
) {
  res.status(status).json({
    error: {
      code,
      message,
      requestId: `req_${randomUUID()}`,
      ...(details !== undefined ? { details } : {}),
    },
  });
}

export class AppError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}
