import mongoose from 'mongoose';

export const { Schema, model } = mongoose;
export const ref = (name, required = true) => ({ type: Schema.Types.ObjectId, ref: name, required });
export const options = { timestamps: true };
