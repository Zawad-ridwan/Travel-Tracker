import { model, Schema, type HydratedDocument, type Types } from 'mongoose';
import { SAVED_KINDS, type SavedKind } from '@tt/shared';

/** A place on someone's wishlist. */
export interface ISavedPlace {
  userId: Types.ObjectId;
  name: string;
  kind: SavedKind;
  lat: number;
  lng: number;
  countryCode: string | null;
  /** Where it came from ("g123", "wp:456", "osm:n789"), so it is saved only once. */
  ref: string;
  link: string | null;
  createdAt: Date;
}

export type SavedPlaceDocument = HydratedDocument<ISavedPlace>;

const savedPlaceSchema = new Schema<ISavedPlace>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, maxlength: 120 },
    kind: { type: String, enum: SAVED_KINDS, required: true },
    lat: { type: Number, required: true },
    lng: { type: Number, required: true },
    countryCode: { type: String, default: null },
    ref: { type: String, required: true, maxlength: 80 },
    link: { type: String, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

// One entry per place per person, newest first
savedPlaceSchema.index({ userId: 1, ref: 1 }, { unique: true });
savedPlaceSchema.index({ userId: 1, createdAt: -1 });

export const SavedPlace = model<ISavedPlace>('SavedPlace', savedPlaceSchema);
