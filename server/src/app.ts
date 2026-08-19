import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import adminRouter from './routes/admin.js';
import authRouter from './routes/auth.js';
import categoriesRouter from './routes/categories.js';
import collectionsRouter from './routes/collections.js';
import cooksRouter from './routes/cooks.js';
import discoverRouter from './routes/discover.js';
import nutritionRouter from './routes/nutrition.js';
import pantryRouter from './routes/pantry.js';
import pricesRouter from './routes/prices.js';
import favoritesRouter from './routes/favorites.js';
import healthRouter from './routes/health.js';
import mealPlanRouter from './routes/mealPlan.js';
import recipesRouter from './routes/recipes.js';
import reportsRouter from './routes/reports.js';
import reviewsRouter from './routes/reviews.js';
import uploadsRouter from './routes/uploads.js';

export const app = express();

app.use(helmet());
app.use(cors({ origin: env.CLIENT_ORIGIN, credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

app.use('/api/health', healthRouter);
app.use('/api/auth', authRouter);
app.use('/api/recipes', reviewsRouter); // /api/recipes/:slug/reviews
app.use('/api/recipes', cooksRouter); // /api/recipes/:slug/cooks
app.use('/api/recipes', recipesRouter);
app.use('/api/categories', categoriesRouter);
app.use('/api/uploads', uploadsRouter);
app.use('/api/discover', discoverRouter);
app.use('/api/favorites', favoritesRouter);
app.use('/api/collections', collectionsRouter);
app.use('/api/prices', pricesRouter);
app.use('/api/pantry', pantryRouter);
app.use('/api/nutrition', nutritionRouter);
app.use('/api/meal-plan', mealPlanRouter);
app.use('/api/reports', reportsRouter);
app.use('/api/admin', adminRouter);
// Próximas rotas: /api/tags ...

app.use((_req, res) => {
  res.status(404).json({ message: 'Rota não encontrada' });
});

app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err);
  res.status(500).json({ message: 'Erro interno do servidor' });
});
