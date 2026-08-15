import type { PlateVariant } from './components/PlateIllustration';

export type Diet = 'vegetariana' | 'vegana' | 'sem-gluten';

/** Dados que o card de receita precisa. Campos opcionais aparecem só quando existem. */
export type RecipeCardData = {
  id: string;
  slug?: string;
  title: string;
  meta: string;
  diet?: Diet;
  /** Foto real. Sem ela, o card mostra o prato ilustrado. */
  imageUrl?: string;
  bg: string;
  plate?: { variant: PlateVariant; c1: string; c2: string; c3: string };
  time?: string;
  /** Motivo da recomendação, quando a receita foi sugerida por semelhança. */
  why?: string;
  level?: string;
  rating?: string;
};

export type RecipeDetail = {
  _id: string;
  slug: string;
  title: string;
  category: string;
  cuisine?: string;
  diets: string[];
  tags: string[];
  ingredients: { name: string; measure: string }[];
  steps: string[];
  imageUrl?: string;
  /** Crédito da foto, ex.: "Maria Silva no Pixabay". */
  imageCredit?: string;
  imageCreditUrl?: string;
  /** Tempo total estimado, em minutos. */
  prepMinutes?: number;
  language: string;
  source: string;
  sourceUrl?: string;
  /** Só em receitas publicadas por usuários. */
  author?: { name: string };
};

export type RecipePage = {
  items: RecipeCardData[];
  page: number;
  limit: number;
  total: number;
};
