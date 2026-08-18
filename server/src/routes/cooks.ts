import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import type { Types } from 'mongoose';
import { z } from 'zod';
import { isAllowedImageUrl } from '../config/cloudinary.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { Cook } from '../models/Cook.js';
import { Recipe } from '../models/Recipe.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { COOKIE_NAME, verifyToken } from '../utils/auth.js';

const router = Router();

const schema = z.object({
  photoUrl: z.string().trim().max(500).default(''),
  note: z.string().trim().max(300, 'O comentário pode ter no máximo 300 caracteres').default(''),
});

const writeLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Muitos envios em pouco tempo. Tente de novo mais tarde.' },
});

const visibleRecipe = (slug: string) => Recipe.findOne({ slug, hidden: { $ne: true } }).select('_id').lean();

// GET /api/recipes/:slug/cooks  (público; se houver login, marca o envio da própria pessoa)
router.get(
  '/:slug/cooks',
  asyncHandler(async (req, res) => {
    const recipe = await visibleRecipe(req.params.slug);
    if (!recipe) return res.status(404).json({ message: 'Receita não encontrada' });

    const token = req.cookies?.[COOKIE_NAME];
    const viewerId = typeof token === 'string' ? verifyToken(token) : null;

    const [count, cooks] = await Promise.all([
      Cook.countDocuments({ recipe: recipe._id }),
      Cook.find({ recipe: recipe._id }).sort({ createdAt: -1 }).limit(24).populate('user', 'name').lean(),
    ]);

    res.json({
      count,
      items: cooks.map((c) => {
        const user = c.user as unknown as { _id: Types.ObjectId; name: string } | null;
        return {
          id: String(c._id),
          photoUrl: c.photoUrl,
          note: c.note,
          createdAt: c.createdAt,
          user: { name: user?.name ?? 'Usuário' },
          mine: Boolean(viewerId && user && String(user._id) === viewerId),
        };
      }),
    });
  }),
);

// PUT /api/recipes/:slug/cooks  (cria ou atualiza o "Fiz!" da pessoa logada)
router.put(
  '/:slug/cooks',
  requireAuth,
  writeLimiter,
  asyncHandler(async (req, res) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: 'Dados inválidos', errors: parsed.error.flatten().fieldErrors });
    }
    // Só aceitamos fotos enviadas pelo nosso próprio upload (Cloudinary), nunca endereços quaisquer
    if (parsed.data.photoUrl && !isAllowedImageUrl(parsed.data.photoUrl)) {
      return res.status(400).json({ message: 'Foto inválida. Envie a foto pelo site.' });
    }
    const recipe = await visibleRecipe(req.params.slug);
    if (!recipe) return res.status(404).json({ message: 'Receita não encontrada' });

    await Cook.findOneAndUpdate(
      { recipe: recipe._id, user: res.locals.userId },
      { $set: parsed.data },
      { upsert: true, setDefaultsOnInsert: true },
    );
    res.json({ ok: true });
  }),
);

// DELETE /api/recipes/:slug/cooks  (a pessoa desfaz o próprio "Fiz!")
router.delete(
  '/:slug/cooks',
  requireAuth,
  asyncHandler(async (req, res) => {
    const recipe = await Recipe.findOne({ slug: req.params.slug }).select('_id').lean();
    if (!recipe) return res.status(404).json({ message: 'Receita não encontrada' });
    await Cook.deleteOne({ recipe: recipe._id, user: res.locals.userId });
    res.status(204).end();
  }),
);

export default router;
