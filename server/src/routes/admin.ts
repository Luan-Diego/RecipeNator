import { Router } from 'express';
import { isValidObjectId } from 'mongoose';
import { z } from 'zod';
import { cloudinary } from '../config/cloudinary.js';
import { isAllowedImageUrl } from '../config/cloudinary.js';
import { requireAdmin } from '../middleware/requireAdmin.js';
import { Cook } from '../models/Cook.js';
import { Collection } from '../models/Collection.js';
import { Recipe } from '../models/Recipe.js';
import { Report } from '../models/Report.js';
import { Review } from '../models/Review.js';
import { User } from '../models/User.js';
import { uploadFromUrl } from '../services/cloudinaryUpload.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { recomputeSummary } from './reviews.js';

const router = Router();
router.use(requireAdmin);

const idOk = (id: unknown): id is string => typeof id === 'string' && isValidObjectId(id);

// GET /api/admin/stats
router.get(
  '/stats',
  asyncHandler(async (_req, res) => {
    const [recipes, userRecipes, hidden, users, reviews, openReports] = await Promise.all([
      Recipe.countDocuments(),
      Recipe.countDocuments({ source: 'user' }),
      Recipe.countDocuments({ hidden: true }),
      User.countDocuments(),
      Review.countDocuments(),
      Report.countDocuments({ status: 'open' }),
    ]);
    res.json({ recipes, userRecipes, hidden, users, reviews, openReports, photoUpload: Boolean(cloudinary) });
  }),
);

// GET /api/admin/reports?status=open|resolved|dismissed
router.get(
  '/reports',
  asyncHandler(async (req, res) => {
    const status = z.enum(['open', 'resolved', 'dismissed']).catch('open').parse(req.query.status);
    const reports = await Report.find({ status })
      .sort({ createdAt: -1 })
      .limit(100)
      .populate('recipe', 'title slug hidden')
      .populate('review', 'comment rating user')
      .populate('cook', 'photoUrl note')
      .populate('reporter', 'name')
      .lean();

    res.json({
      items: reports.map((r) => {
        const recipe = r.recipe as unknown as { _id: unknown; title: string; slug: string; hidden?: boolean } | null;
        const review = r.review as unknown as { _id: unknown; comment: string; rating: number } | null;
        const cook = r.cook as unknown as { _id: unknown; photoUrl: string; note: string } | null;
        const reporter = r.reporter as unknown as { name: string } | null;
        return {
          id: String(r._id),
          kind: r.kind,
          reason: r.reason,
          note: r.note,
          status: r.status,
          createdAt: r.createdAt,
          reporter: reporter?.name ?? 'Conta removida',
          recipe: recipe ? { id: String(recipe._id), title: recipe.title, slug: recipe.slug, hidden: Boolean(recipe.hidden) } : null,
          review: review ? { id: String(review._id), comment: review.comment, rating: review.rating } : null,
          cook: cook ? { id: String(cook._id), photoUrl: cook.photoUrl, note: cook.note } : null,
        };
      }),
    });
  }),
);

// PATCH /api/admin/reports/:id  { status }
router.patch(
  '/reports/:id',
  asyncHandler(async (req, res) => {
    const parsed = z.object({ status: z.enum(['open', 'resolved', 'dismissed']) }).safeParse(req.body);
    if (!idOk(req.params.id) || !parsed.success) return res.status(400).json({ message: 'Dados inválidos' });
    const done = parsed.data.status !== 'open';
    const r = await Report.findByIdAndUpdate(
      req.params.id,
      done ? { status: parsed.data.status, handledBy: res.locals.userId, handledAt: new Date() } : { status: 'open', $unset: { handledBy: 1, handledAt: 1 } },
    );
    if (!r) return res.status(404).json({ message: 'Denúncia não encontrada' });
    res.json({ ok: true });
  }),
);

// DELETE /api/admin/reviews/:id  (remove o comentário e encerra as denúncias dele)
router.delete(
  '/reviews/:id',
  asyncHandler(async (req, res) => {
    if (!idOk(req.params.id)) return res.status(400).json({ message: 'Identificador inválido' });
    const review = await Review.findByIdAndDelete(req.params.id);
    if (!review) return res.status(404).json({ message: 'Comentário não encontrado' });
    await recomputeSummary(review.recipe);
    await Report.updateMany(
      { review: review._id, status: 'open' },
      { status: 'resolved', handledBy: res.locals.userId, handledAt: new Date() },
    );
    res.json({ ok: true });
  }),
);

// DELETE /api/admin/cooks/:id  (remove o "Fiz!" e encerra as denúncias dele)
router.delete(
  '/cooks/:id',
  asyncHandler(async (req, res) => {
    if (!idOk(req.params.id)) return res.status(400).json({ message: 'Identificador inválido' });
    const cook = await Cook.findByIdAndDelete(req.params.id);
    if (!cook) return res.status(404).json({ message: 'Envio não encontrado' });
    await Report.updateMany(
      { cook: cook._id, status: 'open' },
      { status: 'resolved', handledBy: res.locals.userId, handledAt: new Date() },
    );
    res.json({ ok: true });
  }),
);

const listQuery = z.object({
  q: z.string().trim().max(80).optional(),
  filter: z.enum(['all', 'user', 'hidden', 'nophoto', 'featured']).default('all'),
});

// GET /api/admin/recipes?q=&filter=
router.get(
  '/recipes',
  asyncHandler(async (req, res) => {
    const parsed = listQuery.safeParse(req.query);
    if (!parsed.success) return res.status(400).json({ message: 'Parâmetros inválidos' });
    const { q, filter } = parsed.data;
    const where: Record<string, unknown> = {};
    if (q) where.title = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    if (filter === 'user') where.source = 'user';
    if (filter === 'hidden') where.hidden = true;
    if (filter === 'nophoto') where.imageUrl = { $in: ['', null] };
    if (filter === 'featured') where.featured = true;

    const items = await Recipe.find(where)
      .select('title slug source imageUrl imageCredit hidden featured featuredOrder createdAt author')
      .sort({ createdAt: -1 })
      .limit(60)
      .populate('author', 'name')
      .lean();

    res.json({
      items: items.map((r) => ({
        id: String(r._id),
        title: r.title,
        slug: r.slug,
        source: r.source,
        imageUrl: r.imageUrl ?? '',
        imageCredit: r.imageCredit ?? '',
        hidden: Boolean(r.hidden),
        featured: Boolean(r.featured),
        author: (r.author as unknown as { name: string } | undefined)?.name ?? null,
      })),
    });
  }),
);

const patchSchema = z.object({ hidden: z.boolean().optional(), featured: z.boolean().optional() });

// PATCH /api/admin/recipes/:id  { hidden?, featured? }
router.patch(
  '/recipes/:id',
  asyncHandler(async (req, res) => {
    const parsed = patchSchema.safeParse(req.body);
    if (!idOk(req.params.id) || !parsed.success) return res.status(400).json({ message: 'Dados inválidos' });
    const recipe = await Recipe.findByIdAndUpdate(req.params.id, parsed.data);
    if (!recipe) return res.status(404).json({ message: 'Receita não encontrada' });
    res.json({ ok: true });
  }),
);

// DELETE /api/admin/recipes/:id  (só receitas publicadas por usuários; as da casa e as importadas voltariam no próximo seed/import)
router.delete(
  '/recipes/:id',
  asyncHandler(async (req, res) => {
    if (!idOk(req.params.id)) return res.status(400).json({ message: 'Identificador inválido' });
    const recipe = await Recipe.findById(req.params.id).select('source');
    if (!recipe) return res.status(404).json({ message: 'Receita não encontrada' });
    if (recipe.source !== 'user') {
      return res.status(400).json({ message: 'Receitas da casa e importadas não são apagadas: use "Ocultar".' });
    }
    await Promise.all([
      Recipe.deleteOne({ _id: recipe._id }),
      Review.deleteMany({ recipe: recipe._id }),
      Cook.deleteMany({ recipe: recipe._id }),
      Report.deleteMany({ recipe: recipe._id }),
      User.updateMany({ favorites: recipe._id }, { $pull: { favorites: recipe._id } }),
      Collection.updateMany({ recipes: recipe._id }, { $pull: { recipes: recipe._id } }),
    ]);
    res.json({ ok: true });
  }),
);

const photoSchema = z.object({
  url: z.string().url().max(500).startsWith('https://', 'Use um endereço https://'),
  credit: z.string().trim().max(80).default(''),
  creditUrl: z.string().trim().max(300).default(''),
});

// POST /api/admin/recipes/:id/photo  { url, credit?, creditUrl? }
// Se a foto já está no nosso Cloudinary, só troca o endereço; senão o Cloudinary busca a imagem e guarda na nossa conta.
router.post(
  '/recipes/:id/photo',
  asyncHandler(async (req, res) => {
    const parsed = photoSchema.safeParse(req.body);
    if (!idOk(req.params.id) || !parsed.success) {
      return res.status(400).json({ message: parsed.success ? 'Identificador inválido' : (parsed.error.issues[0]?.message ?? 'Dados inválidos') });
    }
    const recipe = await Recipe.findById(req.params.id).select('slug');
    if (!recipe) return res.status(404).json({ message: 'Receita não encontrada' });

    let imageUrl = parsed.data.url;
    if (!isAllowedImageUrl(imageUrl)) {
      if (!cloudinary) return res.status(400).json({ message: 'Para trocar por uma foto de fora, ligue o Cloudinary no server/.env.' });
      try {
        imageUrl = await uploadFromUrl(parsed.data.url, `${recipe.slug}-${Date.now().toString(36)}`);
      } catch (err) {
        return res.status(502).json({ message: err instanceof Error ? err.message : 'Não foi possível guardar a foto.' });
      }
    }
    await Recipe.updateOne(
      { _id: recipe._id },
      { imageUrl, imageCredit: parsed.data.credit, imageCreditUrl: parsed.data.creditUrl },
    );
    res.json({ ok: true, imageUrl });
  }),
);

export default router;
