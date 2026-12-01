import { model, Schema, type HydratedDocument, type Types } from 'mongoose';

/** One journal page per day. */
export interface IJournalEntry {
  userId: Types.ObjectId;
  /** The writer's own date, YYYY-MM-DD. */
  date: string;
  text: string;
  mood: string;
  tripId: Types.ObjectId | null;
  xpAwarded: number;
  createdAt: Date;
  updatedAt: Date;
}

export type JournalEntryDocument = HydratedDocument<IJournalEntry>;

const journalSchema = new Schema<IJournalEntry>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    date: { type: String, required: true },
    text: { type: String, required: true, maxlength: 5000 },
    mood: { type: String, default: '😀' },
    tripId: { type: Schema.Types.ObjectId, ref: 'Trip', default: null },
    xpAwarded: { type: Number, default: 0 },
  },
  { timestamps: true },
);

journalSchema.index({ userId: 1, date: -1 }, { unique: true });

export const JournalEntry = model<IJournalEntry>('JournalEntry', journalSchema);
