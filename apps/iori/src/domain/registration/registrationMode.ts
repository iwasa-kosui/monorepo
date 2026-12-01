import z from 'zod/v4';

import { Schema } from '../../helper/schema.ts';

const zodType = z.enum(['admin_created', 'invite', 'open']).describe('RegistrationMode');
const schema = Schema.create<z.output<typeof zodType>, z.input<typeof zodType>>(zodType);

export type RegistrationMode = z.output<typeof zodType>;

export const RegistrationMode = {
  ...schema,
  values: zodType.options,
  default: 'invite' satisfies RegistrationMode,
} as const;
