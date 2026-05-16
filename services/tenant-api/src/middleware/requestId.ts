import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

/** Accept inbound correlation ids from gateways/clients; otherwise generate. */
const INCOMING_ID = /^[a-zA-Z0-9_-]{1,128}$/;

export function requestIdMiddleware(req: Request, res: Response, next: NextFunction): void {
  const raw = req.headers['x-request-id'];
  const fromHeader = Array.isArray(raw) ? raw[0] : raw;
  const trimmed = typeof fromHeader === 'string' ? fromHeader.trim() : '';
  const requestId = trimmed && INCOMING_ID.test(trimmed) ? trimmed : randomUUID();
  req.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);
  next();
}
