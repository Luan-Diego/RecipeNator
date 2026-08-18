import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { isValidObjectId } from 'mongoose';
import { z } from 'zod';
import { requireAuth } from '../middleware/requireAuth.js';
import { Cook } from '../models/Cook.js';
import { Recipe } from '../models/Recipe.js';
import { Report, REPORT_REASONS } from '../models/Report.js';
import { Review } from '../models/Review.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

const schema = z.object({
  kind: z.enum(['recipe', 'review', 'cook']),
  targetId: z.string().refine(isValidObjectId, 'Identificador inválido'),
  reason: z.enum(REPORT_REASONS),
  note: z.string().trim().max(500).default(''),
});

const limiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 15,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Muitas denúncias em pouco tempo. Tente de novo mais tarde.' },
});

// POST /api/reports  (exige login). Denunciar a mesma coisa duas vezes não cria outra denúncia aberta.
router.post(
  '/',
  requireAuth,
  limiter,
  asyncHandler(async (req, res) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: 'Dados inválidos', errors: parsed.error.flatten().fieldErrors });
    const { kind, targetId, reason, note } = parsed.data;

    let recipeId: string;
    let reviewId: string | undefined;
    let cookId: string | undefined;
    if (kind === 'recipe') {
      if (!(await Recipe.exists({ _id: targetId }))) return res.status(404).json({ message: 'Receita não encontrada' });
      recipeId = targetId;
    } else if (kind === 'cook') {
      const cook = await Cook.findById(targetId).select('recipe user').lean();
      if (!cook) return res.status(404).json({ message: 'Envio não encontrado' });
      if (String(cook.user) === res.locals.userId) return res.status(400).json({ message: 'Você não pode denunciar o seu próprio envio' });
      recipeId = String(cook.recipe);
      cookId = targetId;
    } else {
      const review = await Review.findById(targetId).select('recipe user').lean();
      if (!review) return res.status(404).json({ message: 'Comentário não encontrado' });
      if (String(review.user) === res.locals.userId) return res.status(400).json({ message: 'Você não pode denunciar o seu próprio comentário' });
      recipeId = String(review.recipe);
      reviewId = targetId;
    }

    const target = kind === 'recipe' ? { kind, recipe: recipeId } : kind === 'cook' ? { kind, cook: cookId } : { kind, review: reviewId };
    const exists = await Report.exists({ ...target, reporter: res.locals.userId, status: 'open' });
    if (!exists) {
      await Report.create({ kind, recipe: recipeId, review: reviewId, cook: cookId, reporter: res.locals.userId, reason, note });
    }
    res.status(201).json({ ok: true });
  }),
);

export default router;
