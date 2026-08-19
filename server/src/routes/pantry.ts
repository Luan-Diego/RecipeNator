import { Router } from 'express';
import { isValidObjectId } from 'mongoose';
import { z } from 'zod';
import { requireAuth } from '../middleware/requireAuth.js';
import { PantryItem } from '../models/PantryItem.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();
router.use(requireAuth);

const MAX_ITEMS = 200;

const makeKey = (name: string) =>
  name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

const body = z.object({
  name: z.string().trim().min(1, 'Informe o ingrediente').max(60, 'O nome pode ter até 60 caracteres'),
  quantity: z.string().trim().max(30, 'A quantidade pode ter até 30 caracteres').default(''),
  expiresOn: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida')
    .or(z.literal(''))
    .default(''),
});

const toDto = (i: { _id: unknown; name: string; quantity?: string; expiresOn?: string }) => ({
  id: String(i._id),
  name: i.name,
  quantity: i.quantity ?? '',
  expiresOn: i.expiresOn ?? '',
});

// GET /api/pantry
router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const items = await PantryItem.find({ user: res.locals.userId }).sort({ name: 1 }).lean();
    res.json({ items: items.map(toDto), max: MAX_ITEMS });
  }),
);

// POST /api/pantry  (item novo; se já existir com o mesmo nome, atualiza)
router.post(
  '/',
  asyncHandler(async (req, res) => {
    const parsed = body.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: 'Dados inválidos', errors: parsed.error.flatten().fieldErrors });
    }
    const key = makeKey(parsed.data.name);
    const exists = await PantryItem.exists({ user: res.locals.userId, key });
    if (!exists && (await PantryItem.countDocuments({ user: res.locals.userId })) >= MAX_ITEMS) {
      return res.status(400).json({ message: `Limite de ${MAX_ITEMS} itens na despensa. Remova algum para adicionar outro.` });
    }
    const item = await PantryItem.findOneAndUpdate(
      { user: res.locals.userId, key },
      { $set: { ...parsed.data, key } },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    ).lean();
    res.status(exists ? 200 : 201).json({ item: toDto(item) });
  }),
);

// DELETE /api/pantry/:id
router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    if (!isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Identificador inválido' });
    await PantryItem.deleteOne({ _id: req.params.id, user: res.locals.userId });
    res.status(204).end();
  }),
);

export default router;
