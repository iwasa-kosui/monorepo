import z from 'zod/v4';

import { Schema } from '../../helper/schema.ts';

const zodType = z.enum(['admin', 'member']);
export type UserRole = z.infer<typeof zodType>;
const schema = Schema.create(zodType);

export const UserRole = {
  ...schema,
} as const;
