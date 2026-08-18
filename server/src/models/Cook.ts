import { Schema, model } from 'mongoose';

// "Fiz essa receita!": uma marcação por pessoa em cada receita, com foto (opcional) do resultado e um comentário curto.
const cookSchema = new Schema(
  {
    recipe: { type: Schema.Types.ObjectId, ref: 'Recipe', required: true, index: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    photoUrl: { type: String, default: '' },
    note: { type: String, default: '', trim: true, maxlength: 300 },
  },
  { timestamps: true },
);

cookSchema.index({ recipe: 1, user: 1 }, { unique: true });

export const Cook = model('Cook', cookSchema);
