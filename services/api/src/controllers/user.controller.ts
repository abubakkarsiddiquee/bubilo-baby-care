
import type { Response, NextFunction } from 'express';

import { UserModel } from '../models/user.model.js';
import type { AuthenticatedRequest } from '../middlewares/auth.middleware.js';

export async function getCurrentUserController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const user = await UserModel.findById(req.user?.userId)
      .select('_id email name picture createdAt')
      .exec();

    if (!user) {
      res.status(404).json({
        success: false,
        error: {
          code: 'USER_NOT_FOUND',
          message: 'User account was not found.',
        },
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: {
        id: user.id,
        email: user.email,
        name: user.name,
        picture: user.picture,
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    next(error);
  }
}
