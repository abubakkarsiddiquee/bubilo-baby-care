
import { Schema, model } from 'mongoose';

const userSchema = new Schema(
  {
    googleSub: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },

    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      maxlength: 320,
    },

    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    picture: {
      type: String,
      maxlength: 2048,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

export const UserModel = model('User', userSchema);
