import { Schema, model } from 'mongoose';

/** Preço que a pessoa paga por um ingrediente em uma loja. Guardamos também o preço por kg, litro ou unidade. */
const priceSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    key: { type: String, required: true }, // nome sem acentos, minúsculo e no singular, usado para achar o ingrediente nas receitas
    store: { type: String, required: true, trim: true, maxlength: 40, default: 'Geral' },
    price: { type: Number, required: true, min: 0.01, max: 100000 },
    quantity: { type: Number, required: true, min: 0.001, max: 100000 },
    unit: { type: String, enum: ['g', 'kg', 'ml', 'l', 'un'], required: true },
    baseUnit: { type: String, enum: ['kg', 'l', 'un'], required: true },
    basePrice: { type: Number, required: true },
  },
  { timestamps: true },
);

// Um preço por ingrediente e loja: salvar de novo atualiza
priceSchema.index({ user: 1, key: 1, store: 1 }, { unique: true });

export const IngredientPrice = model('IngredientPrice', priceSchema);
