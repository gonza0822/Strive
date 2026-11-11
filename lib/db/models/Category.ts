import mongoose, { Schema, type InferSchemaType } from "mongoose";

const categorySchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    slug: { type: String, required: true, trim: true, maxlength: 80 },
    kind: { type: String, required: true, enum: ["system", "user"] },
    ownerId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    sortOrder: { type: Number, required: true, default: 0 },
  },
  { timestamps: true },
);

categorySchema.index(
  { slug: 1 },
  { unique: true, partialFilterExpression: { kind: "system" } },
);
categorySchema.index(
  { ownerId: 1, slug: 1 },
  { unique: true, partialFilterExpression: { kind: "user" } },
);

export type CategoryDocument = InferSchemaType<typeof categorySchema> & {
  _id: mongoose.Types.ObjectId;
};

export const Category =
  mongoose.models.Category ?? mongoose.model("Category", categorySchema, "categories");
