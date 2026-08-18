import { Schema, model } from 'mongoose';

export const REPORT_REASONS = ['spam', 'ofensivo', 'copia', 'incorreto', 'outro'] as const;

const reportSchema = new Schema(
  {
    kind: { type: String, enum: ['recipe', 'review', 'cook'], required: true },
    recipe: { type: Schema.Types.ObjectId, ref: 'Recipe', required: true, index: true },
    review: { type: Schema.Types.ObjectId, ref: 'Review' },
    cook: { type: Schema.Types.ObjectId, ref: 'Cook' },
    reporter: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    reason: { type: String, enum: REPORT_REASONS, required: true },
    note: { type: String, default: '', trim: true, maxlength: 500 },
    status: { type: String, enum: ['open', 'resolved', 'dismissed'], default: 'open', index: true },
    handledBy: { type: Schema.Types.ObjectId, ref: 'User' },
    handledAt: { type: Date },
  },
  { timestamps: true },
);

export const Report = model('Report', reportSchema);
