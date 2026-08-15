import { Schema, model } from 'mongoose';

const ingredientSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    measure: { type: String, default: '', trim: true },
  },
  { _id: false },
);

const recipeSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 160 },
    slug: { type: String, required: true, unique: true, index: true },
    category: { type: String, required: true, index: true }, // slug em config/categories.ts
    cuisine: { type: String, default: 'Internacional' },
    diets: { type: [String], default: [], index: true }, // 'vegetariana' | 'vegana'
    tags: { type: [String], default: [] },
    ingredients: { type: [ingredientSchema], default: [] },
    steps: { type: [String], default: [] },
    imageUrl: { type: String, default: '' }, // URL da fonte (hotlink); não guardamos o arquivo
    imageCredit: { type: String, default: '' }, // nome do fotógrafo (fotos do Pixabay)
    imageCreditUrl: { type: String, default: '' }, // página da foto, para o crédito
    prepMinutes: { type: Number, min: 1, max: 1440, index: true }, // tempo total estimado, em minutos
    language: { type: String, default: 'en' }, // as receitas importadas vêm em inglês
    // Origem do conteúdo
    source: { type: String, required: true }, // ex.: 'themealdb'
    sourceId: { type: String, required: true },
    sourceUrl: { type: String, default: '' },
    isImported: { type: Boolean, default: true },
    author: { type: Schema.Types.ObjectId, ref: 'User' }, // só em receitas publicadas por usuários
    // Resumo das avaliações (recalculado a cada avaliação criada, alterada ou removida)
    // Destaque na Home ("Escolhas do RecipeNator"); menor número aparece primeiro
    // Oculta do site (moderação). A receita continua no banco.
    hidden: { type: Boolean, default: false, index: true },
    featured: { type: Boolean, default: false, index: true },
    featuredOrder: { type: Number, default: 0 },
    ratingAvg: { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 },
  },
  { timestamps: true },
);

recipeSchema.index({ source: 1, sourceId: 1 }, { unique: true });
recipeSchema.index({ title: 'text', 'ingredients.name': 'text', tags: 'text' });

export const Recipe = model('Recipe', recipeSchema);
