import { z } from 'zod';

const hostname = z.string().regex(/^[a-z0-9]+(?:[.-][a-z0-9]+)*$/);
const uuid = '[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}';
const identitySchema = z.object({
  environment: z.enum(['production', 'staging', 'local']),
  generation: z.string().regex(/^[a-z][a-z0-9]{7,19}$/),
  mainSha: z.string().regex(/^[a-f0-9]{40}$/),
  runId: z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/),
  hostname,
  workerHostname: hostname,
  smoke: z.object({
    username: z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/),
    uploadFilename: z.string().regex(new RegExp(`^${uuid}\\.(gif|jpe?g|png|webp)$`)),
    articleId: z.string().regex(new RegExp(`^${uuid}$`)),
  }).strict(),
}).strict();
const modeSchema = z.enum(['sealed', 'smoke', 'active']);
type AdmissionEnvironment = Readonly<
  {
    IORI_ADMISSION_IDENTITY?: string;
    IORI_ADMISSION_MODE?: string;
    ORIGIN?: string;
  }
>;
export type AdmissionIdentity = Readonly<z.infer<typeof identitySchema> & { mode: z.infer<typeof modeSchema> }>;
export const parseAdmission = (env: AdmissionEnvironment): AdmissionIdentity | undefined => {
  try {
    const identity = identitySchema.safeParse(JSON.parse(env.IORI_ADMISSION_IDENTITY ?? 'null'));
    const mode = modeSchema.safeParse(env.IORI_ADMISSION_MODE);
    if (!identity.success || !mode.success) return undefined;
    const origin = new URL(env.ORIGIN ?? '');
    const value = identity.data;
    if (value.environment === 'local') {
      if (
        value.hostname !== 'localhost' || origin.protocol !== 'http:' || origin.hostname !== 'localhost'
        || origin.origin !== env.ORIGIN || value.generation !== 'fixture1'
        || value.workerHostname !== 'iori-local-fixture1.fixture.workers.dev'
      ) return undefined;
      return { ...value, mode: mode.data };
    }
    if (
      origin.protocol !== 'https:' || origin.host !== value.hostname || origin.origin !== env.ORIGIN
      || !value.workerHostname.startsWith(`iori-${value.environment}-${value.generation}.`)
      || !value.workerHostname.endsWith('.workers.dev') || value.hostname.endsWith('.workers.dev')
    ) return undefined;
    return { ...value, mode: mode.data };
  } catch {
    return undefined;
  }
};
