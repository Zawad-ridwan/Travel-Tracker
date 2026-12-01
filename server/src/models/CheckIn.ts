import { model, Schema, type HydratedDocument, type Model, type Types } from 'mongoose';
import { TRANSPORT_MODE_IDS, type TransportMode } from '@tt/shared';

export interface ICheckInPhoto {
  _id: Types.ObjectId;
  url: string;
  publicId: string;
  createdAt: Date;
}

/** "I'm here": a moment of a journey, with where, how you got there and photos. */
export interface ICheckIn {
  userId: Types.ObjectId;
  tripId: Types.ObjectId | null;
  placeName: string;
  city: string;
  countryCode: string | null;
  lat: number;
  lng: number;
  note: string;
  mode: TransportMode;
  distanceKm: number;
  co2Kg: number;
  localDate: string;
  localTime: string;
  photos: ICheckInPhoto[];
  /** XP this check-in earned (taken back if it is deleted). */
  xpAwarded: number;
  createdAt: Date;
  updatedAt: Date;
}

type CheckInProps = { photos: Types.DocumentArray<ICheckInPhoto> };
type CheckInModel = Model<ICheckIn, object, CheckInProps>;
export type CheckInDocument = HydratedDocument<ICheckIn, CheckInProps>;

const photoSchema = new Schema<ICheckInPhoto>(
  {
    url: { type: String, required: true },
    publicId: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

const checkInSchema = new Schema<ICheckIn, CheckInModel>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    tripId: { type: Schema.Types.ObjectId, ref: 'Trip', default: null },
    placeName: { type: String, required: true, maxlength: 120 },
    city: { type: String, default: '', maxlength: 80 },
    countryCode: { type: String, default: null },
    lat: { type: Number, required: true },
    lng: { type: Number, required: true },
    note: { type: String, default: '', maxlength: 1000 },
    mode: { type: String, enum: TRANSPORT_MODE_IDS, default: 'walk' },
    distanceKm: { type: Number, default: 0, min: 0 },
    co2Kg: { type: Number, default: 0, min: 0 },
    localDate: { type: String, required: true },
    localTime: { type: String, required: true },
    photos: { type: [photoSchema], default: [] },
    xpAwarded: { type: Number, default: 0 },
  },
  { timestamps: true },
);

checkInSchema.index({ userId: 1, createdAt: -1 });
checkInSchema.index({ userId: 1, tripId: 1, createdAt: 1 });

export const CheckIn = model<ICheckIn, CheckInModel>('CheckIn', checkInSchema);
