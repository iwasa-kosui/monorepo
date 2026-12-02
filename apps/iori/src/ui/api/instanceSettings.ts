import { InstanceLocale } from '../../domain/instanceSettings/instanceSettings.ts';
import { createTranslator, type Translator } from '../../i18n/translator.ts';

export type InstanceSettingsBody = Readonly<{
  siteName: string;
  siteDescription: string;
  aboutText: string;
  timeZone: string;
  locale: 'ja';
  botPersona: string;
}>;

export type FetchedInstanceSettings = Readonly<Omit<InstanceSettingsBody, 'botPersona'> & { botPersona?: string }>;

export type SaveInstanceSettingsOutcome =
  | Readonly<{ ok: true; settings: InstanceSettingsBody }>
  | Readonly<{ ok: false; message: string }>;

const path = '/api/iori/v1/instance-settings';

export const fetchInstanceSettingsOrThrow = async (): Promise<FetchedInstanceSettings> => {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return await response.json() as FetchedInstanceSettings;
};

const failureMessage = (status: number, t: Translator): string => {
  if (status === 400) return t('instanceSettings.invalidInput');
  if (status === 401 || status === 403) return t('instanceSettings.adminOnly');
  return t('instanceSettings.saveFailed');
};

export const saveInstanceSettings = async (
  settings: InstanceSettingsBody,
  t: Translator = createTranslator(InstanceLocale.fallback),
): Promise<SaveInstanceSettingsOutcome> => {
  try {
    const response = await fetch(path, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settings),
    });
    if (!response.ok) return { ok: false, message: failureMessage(response.status, t) };
    return { ok: true, settings: await response.json() as InstanceSettingsBody };
  } catch {
    return { ok: false, message: t('instanceSettings.networkFailed') };
  }
};

export const supportedTimeZones = (): readonly string[] => {
  const supportedValuesOf = (Intl as { supportedValuesOf?: (key: string) => string[] }).supportedValuesOf;
  return supportedValuesOf === undefined ? [] : supportedValuesOf('timeZone');
};

export const readSiteName = (doc: Document, fallbackHost: string): string => {
  const siteName = doc.getElementById('root')?.dataset.siteName;
  return siteName === undefined || siteName === '' ? fallbackHost : siteName;
};

export const readLocale = (doc: Document): InstanceLocale => {
  const parsed = InstanceLocale.parse(doc.getElementById('root')?.dataset.locale);
  return parsed.ok ? parsed.val : InstanceLocale.fallback;
};

export const readTranslator = (doc: Document): Translator => createTranslator(readLocale(doc));

const isValidTimeZone = (value: string): boolean => {
  try {
    new Intl.DateTimeFormat(undefined, { timeZone: value });
    return true;
  } catch {
    return false;
  }
};

export const readTimeZone = (doc: Document): string | undefined => {
  const timeZone = doc.getElementById('root')?.dataset.timeZone;
  return timeZone === undefined || timeZone === '' || !isValidTimeZone(timeZone) ? undefined : timeZone;
};
