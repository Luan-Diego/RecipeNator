import type { NextFunction, Request, Response } from 'express';
import { User } from '../models/User.js';
import { requireAuth } from './requireAuth.js';

/** Só administradores. O papel é conferido no banco a cada chamada (não confiamos só no cookie). */
export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  requireAuth(req, res, async () => {
    try {
      const user = await User.findById(res.locals.userId).select('role').lean();
      if (user?.role !== 'admin') return res.status(403).json({ message: 'Acesso restrito a administradores' });
      next();
    } catch (err) {
      next(err);
    }
  });
}
