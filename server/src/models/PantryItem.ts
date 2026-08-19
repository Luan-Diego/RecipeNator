import { Schema, model } from 'mongoose';

/** Item da despensa de uma pessoa: o que ela tem em casa, com quantidade e validade opcionais. */
const pantrySchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    key: { type: String, required: true }, // nome sem acentos e em minúsculas: evita item repetido
    quantity: { type: String, default: '', trim: true, maxlength: 30 }, // texto livre: "2 kg", "meio pacote"
    expiresOn: { type: String, default: '' }, // AAAA-MM-DD (vazio = sem validade informada)
  },
  { timestamps: true },
);

pantrySchema.index({ user: 1, key: 1 }, { unique: true });

export const PantryItem = model('PantryItem', pantrySchema);
