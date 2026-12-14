
import type {
  Request,
  Response,
  NextFunction,
} from 'express';

import { verifyAccessToken } from '../services/token.service.js';

export interface AuthenticatedRequest extends Request {
  user?: {
    userId: string;
    email: string;
  };
  familyId?: string;
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const authorization = req.headers.authorization;

    if (!authorization?.startsWith('Bearer ')) {
      res.status(401).json({
        success: false,
        error: {
          code: 'AUTHENTICATION_REQUIRED',
          message: 'Authentication is required.',
        },
      });
      return;
    }

    const token = authorization.slice(7);

    if (!token) {
      res.status(401).json({
        success: false,
        error: {
          code: 'INVALID_ACCESS_TOKEN',
          message: 'Access token is missing.',
        },
      });
      return;
    }

    const payload = await verifyAccessToken(token);

    req.user = {
      userId: payload.userId,
      email: payload.email,
    };

    next();
  } catch {
    res.status(401).json({
      success: false,
      error: {
        code: 'INVALID_ACCESS_TOKEN',
        message: 'Access token is invalid or expired.',
      },
    });
  }
}
