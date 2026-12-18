import { fromNodeHeaders } from 'better-auth/node';
import type { NextFunction, Request, Response } from 'express';
import { createLocalJWKSet, jwtVerify, type JSONWebKeySet } from 'jose';
import { ObjectId } from 'mongodb';
import { db } from '../config/db.ts';
import { auth } from '../lib/auth.ts';
import { sendError } from '../lib/http-error.ts';
import { isRole, type Role } from '../lib/roles.ts';

export interface AuthContext {
  userId: string;
  email: string;
  name: string;
  role: Role;
  phone: string;
  address: string;
  image: string | null;
  isActive: boolean;
}

declare global {
  namespace Express {
    interface Locals {
      authUser?: AuthContext;
    }
  }
}

let cachedJwks: JSONWebKeySet | null = null;
let cachedAt = 0;

async function getJwks(forceRefresh = false): Promise<JSONWebKeySet> {
  const now = Date.now();
  if (!forceRefresh && cachedJwks && now - cachedAt < 5 * 60 * 1000) {
    return cachedJwks;
  }
  const jwks = await auth.api.getJwks();
  cachedJwks = jwks as JSONWebKeySet;
  cachedAt = now;
  return cachedJwks;
}

async function lookupPersistedUser(userId: string): Promise<AuthContext | null> {
  const users = db.collection('user');
  let doc = await users.findOne({ id: userId });
  if (!doc && ObjectId.isValid(userId)) {
    doc = await users.findOne({ _id: new ObjectId(userId) });
  }
  if (!doc) return null;

  const role = isRole(doc.role) ? doc.role : null;
  if (!role) return null;

  return {
    userId: String(doc.id ?? doc._id),
    email: String(doc.email ?? ''),
    name: String(doc.name ?? ''),
    role,
    phone: typeof doc.phone === 'string' ? doc.phone : '',
    address: typeof doc.address === 'string' ? doc.address : '',
    image: typeof doc.image === 'string' ? doc.image : null,
    isActive: doc.isActive !== false,
  };
}

async function verifyBearerToken(token: string): Promise<AuthContext | null> {
  let payload: Record<string, unknown> | null = null;
  try {
    const jwks = await getJwks(false);
    const result = await jwtVerify(token, createLocalJWKSet(jwks));
    payload = result.payload as Record<string, unknown>;
  } catch {
    try {
      const freshJwks = await getJwks(true);
      const result = await jwtVerify(token, createLocalJWKSet(freshJwks));
      payload = result.payload as Record<string, unknown>;
    } catch {
      return null;
    }
  }

  const userId =
    typeof payload?.sub === 'string'
      ? payload.sub
      : typeof payload?.id === 'string'
        ? payload.id
        : null;
  if (!userId) return null;

  return lookupPersistedUser(userId);
}

export async function resolveAuthUser(req: Request): Promise<AuthContext | null> {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (!token) return null;
    return verifyBearerToken(token);
  }

  const session = await auth.api.getSession({
    headers: fromNodeHeaders(req.headers),
  });
  if (!session?.user?.id) return null;
  return lookupPersistedUser(session.user.id);
}

export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const authUser = await resolveAuthUser(req);
    if (!authUser) {
      sendError(res, 401, 'UNAUTHENTICATED', 'Authentication required.');
      return;
    }
    if (!authUser.isActive) {
      sendError(res, 403, 'ACCOUNT_DEACTIVATED', 'Your account has been deactivated.');
      return;
    }
    res.locals.authUser = authUser;
    next();
  } catch (error) {
    next(error);
  }
}

export function requireRole(...allowed: Role[]) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const authUser = await resolveAuthUser(req);
      if (!authUser) {
        sendError(res, 401, 'UNAUTHENTICATED', 'Authentication required.');
        return;
      }
      if (!authUser.isActive) {
        sendError(res, 403, 'ACCOUNT_DEACTIVATED', 'Your account has been deactivated.');
        return;
      }
      if (!allowed.includes(authUser.role)) {
        sendError(
          res,
          403,
          'FORBIDDEN',
          'You do not have permission to perform this action.'
        );
        return;
      }
      res.locals.authUser = authUser;
      next();
    } catch (error) {
      next(error);
    }
  };
}
