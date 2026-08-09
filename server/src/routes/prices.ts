import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { requireAuth } from '../middleware/requireAuth.js';
import { IngredientPrice } from '../models/IngredientPrice.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();
router.use(requireAuth);

const MAX_PRICES = 300;

const body = z.object({
  name: z.string().trim().min(1, 'Informe o ingrediente').max(60, 'O nome pode ter até 60 caracteres'),
  store: z.string().trim().min(1).max(40, 'O nome da loja pode ter até 40 caracteres').default('Geral'),
  price: z.coerce.number({ invalid_type_error: 'Informe o preço' }).gt(0, 'O preço precisa ser maior que zero').max(100000),
  quantity: z.coerce.number({ invalid_type_error: 'Informe a quantidade' }).gt(0, 'A quantidade precisa ser maior que zero').max(100000),
  unit: z.enum(['g', 'kg', 'ml', 'l', 'un']),
});

/** "Farinhas de Trigo (1kg)" -> "farinha de trigo 1kg": sem acentos, sem símbolos e com a última palavra no singular */
function makeKey(name: string): string {
  const base = name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return base.length > 3 && base.endsWith('s') && !base.endsWith('ss') ? base.slice(0, -1) : base;
}

/** Preço por kg, litro ou unidade */
function toBase(price: number, quantity: number, unit: 'g' | 'kg' | 'ml' | 'l' | 'un') {
  const per = price / quantity;
  const round = (n: number) => Math.round(n * 10000) / 10000;
  if (unit === 'g') return { baseUnit: 'kg' as const, basePrice: round(per * 1000) };
  if (unit === 'kg') return { baseUnit: 'kg' as const, basePrice: round(per) };
  if (unit === 'ml') return { baseUnit: 'l' as const, basePrice: round(per * 1000) };
  if (unit === 'l') return { baseUnit: 'l' as const, basePrice: round(per) };
  return { baseUnit: 'un' as const, basePrice: round(per) };
}

type PriceDoc = {
  _id: unknown;
  name: string;
  key: string;
  store: string;
  price: number;
  quantity: number;
  unit: string;
  baseUnit: string;
  basePrice: number;
};
const dto = (p: PriceDoc) => ({
  id: String(p._id),
  name: p.name,
  key: p.key,
  store: p.store,
  price: p.price,
  quantity: p.quantity,
  unit: p.unit,
  baseUnit: p.baseUnit,
  basePrice: p.basePrice,
});

// GET /api/prices
router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const items = await IngredientPrice.find({ user: res.locals.userId }).sort({ name: 1, store: 1 }).lean();
    res.json({ items: items.map(dto) });
  }),
);

// POST /api/prices { name, store, price, quantity, unit }  (mesmo ingrediente e loja: atualiza)
router.post(
  '/',
  asyncHandler(async (req, res) => {
    const parsed = body.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0]?.message ?? 'Dados inválidos' });
    const { name, store, price, quantity, unit } = parsed.data;

    const key = makeKey(name);
    if (!key) return res.status(400).json({ message: 'Informe o ingrediente' });

    const filter = { user: res.locals.userId, key, store };
    if (!(await IngredientPrice.exists(filter)) && (await IngredientPrice.countDocuments({ user: res.locals.userId })) >= MAX_PRICES) {
      return res.status(400).json({ message: `Você pode cadastrar até ${MAX_PRICES} preços.` });
    }

    const saved = await IngredientPrice.findOneAndUpdate(
      filter,
      { $set: { name, price, quantity, unit, ...toBase(price, quantity, unit) } },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    ).lean();
    res.status(201).json(dto(saved as PriceDoc));
  }),
);

// DELETE /api/prices/:id
router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Preço não encontrado' });
    const result = await IngredientPrice.deleteOne({ _id: req.params.id, user: res.locals.userId });
    if (result.deletedCount === 0) return res.status(404).json({ message: 'Preço não encontrado' });
    res.status(204).end();
  }),
);

export default router;
