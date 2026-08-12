import { Schema, model } from 'mongoose';

/** Cache dos valores nutricionais já consultados na USDA (por 100 g), para não consultar de novo. */
const per100Schema = new Schema(
  {
    kcal: Number,
    protein: Number,
    carbs: Number,
    fat: Number,
    fiber: Number,
    sugars: Number,
    sodium: Number, // mg
  },
  { _id: false },
);

const foodSchema = new Schema({
  query: { type: String, required: true, unique: true }, // termo de busca usado na USDA, em minúsculas
  found: { type: Boolean, required: true },
  description: { type: String, default: '' }, // nome do alimento na USDA
  fdcId: Number,
  per100g: per100Schema,
  checkedAt: { type: Date, default: Date.now },
});

export const Food = model('Food', foodSchema);
