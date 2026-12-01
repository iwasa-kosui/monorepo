import { z } from 'zod/v4';

import { Schema } from '../../helper/schema.ts';

export const InviteIdSym = Symbol('InviteId');
const zodType = z.uuid().brand(InviteIdSym).describe('InviteId');
export type InviteId = z.output<typeof zodType>;

const schema = Schema.create<InviteId, string>(zodType);

export const InviteId = {
  ...schema,
  generate: (): InviteId => schema.orThrow(crypto.randomUUID()),
} as const;
