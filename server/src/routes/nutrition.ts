import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { getFoodByQuery, resolveQuery, type FoodInfo } from '../services/usda.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

const limiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 120,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Muitas consultas nutricionais em pouco tempo. Tente de novo mais tarde.' },
});

const body = z.object({
  names: z.array(z.string().trim().min(1).max(100)).min(1).max(40),
  lang: z.enum(['pt', 'en']).default('pt'),
});

// POST /api/nutrition/lookup { names: ["Farinha de trigo", ...], lang: "pt" }
// -> { source, items: { "Farinha de trigo": { description, per100g } | null } }  (valores por 100 g)
router.post(
  '/lookup',
  limiter,
  asyncHandler(async (req, res) => {
    const parsed = body.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: 'Lista de ingredientes inválida' });
    const { names, lang } = parsed.data;

    const byQuery = new Map<string, FoodInfo | null>();
    const items: Record<string, FoodInfo | null> = {};
    let unavailable = false;

    for (const name of names) {
      const query = resolveQuery(name, lang);
      if (!query) {
        items[name] = null;
        continue;
      }
      if (!byQuery.has(query)) {
        try {
          byQuery.set(query, await getFoodByQuery(query));
        } catch (err) {
          console.error('USDA:', (err as Error).message);
          unavailable = true;
          byQuery.set(query, null);
        }
      }
      items[name] = byQuery.get(query) ?? null;
    }

    res.json({ source: 'USDA FoodData Central', unavailable, items });
  }),
);

export default router;
