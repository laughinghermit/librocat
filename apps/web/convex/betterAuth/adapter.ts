// The database functions Better Auth's Convex adapter calls into this
// component (create, find, update, delete over the tables in schema.ts, and
// the atomic consume/increment Better Auth 1.7 uses for single-use codes).
import { createApi } from "@convex-dev/better-auth";
import { createAuthOptions } from "../auth";
import schema from "./schema";

export const {
  create,
  findOne,
  findMany,
  updateOne,
  updateMany,
  deleteOne,
  deleteMany,
  consumeOne,
  incrementOne,
} = createApi(schema, createAuthOptions);
