
import type { Request, Response, NextFunction } from 'express';

import { authenticateWithGoogle } from '../services/auth.service.js';
import { createAccessToken } from '../services/token.service.js';
import { createSession } from '../services/session.service.js';
import { UserModel } from '../models/user.model.js';

import {
  findSessionByRefreshToken,
  revokeSession,
} from '../services/session.service.js';


export async function googleLoginController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const { idToken } = req.body as {
      idToken?: string;
    };

    if (
      typeof idToken !== 'string' ||
      idToken.length === 0 ||
      idToken.length > 10000
    ) {
      res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_REQUEST',
          message: 'A valid Google ID token is required.',
        },
      });
      return;
    }

    const user = await authenticateWithGoogle(idToken);

    const accessToken = await createAccessToken({
      userId: user.id,
      email: user.email,
    });

    const session = await createSession(user.id);

    res.status(200).json({
      success: true,
      data: {
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          picture: user.picture,
        },
        accessToken,
        refreshToken: session.refreshToken,
        expiresAt: session.expiresAt,
      },
    });
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === 'INVALID_GOOGLE_ACCOUNT'
    ) {
      res.status(401).json({
        success: false,
        error: {
          code: 'INVALID_GOOGLE_ACCOUNT',
          message: 'Google account verification failed.',
        },
      });
      return;
    }

    next(error);
  }
}


export async function refreshTokenController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const { refreshToken } = req.body as {
      refreshToken?: string;
    };

    if (
      typeof refreshToken !== 'string' ||
      refreshToken.length === 0 ||
      refreshToken.length > 500
    ) {
      res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_REQUEST',
          message: 'A valid refresh token is required.',
        },
      });
      return;
    }

    const session = await findSessionByRefreshToken(refreshToken);

    if (!session) {
      res.status(401).json({
        success: false,
        error: {
          code: 'INVALID_REFRESH_TOKEN',
          message: 'Refresh token is invalid or expired.',
        },
      });
      return;
    }

    const user = await UserModel.findById(session.userId).exec();

    if (!user) {
      await revokeSession(refreshToken);

      res.status(401).json({
        success: false,
        error: {
          code: 'USER_NOT_FOUND',
          message: 'User account was not found.',
        },
      });
      return;
    }

    // Revoke the old token before issuing a new one.
    const revokedSession = await revokeSession(refreshToken);

    if (!revokedSession) {
      res.status(401).json({
        success: false,
        error: {
          code: 'INVALID_REFRESH_TOKEN',
          message: 'Refresh token has already been used.',
        },
      });
      return;
    }

    const accessToken = await createAccessToken({
      userId: user.id,
      email: user.email,
    });

    const newSession = await createSession(user.id);

    res.status(200).json({
      success: true,
      data: {
        accessToken,
        refreshToken: newSession.refreshToken,
        expiresAt: newSession.expiresAt,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function logoutController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const { refreshToken } = req.body as {
      refreshToken?: string;
    };

    if (
      typeof refreshToken !== 'string' ||
      refreshToken.length === 0 ||
      refreshToken.length > 500
    ) {
      res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_REQUEST',
          message: 'A valid refresh token is required.',
        },
      });
      return;
    }

    await revokeSession(refreshToken);

    res.status(200).json({
      success: true,
      message: 'Logged out successfully.',
    });
  } catch (error) {
    next(error);
  }
}

