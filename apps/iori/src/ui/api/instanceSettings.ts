export type InstanceSettingsBody = Readonly<{
  siteName: string;
  siteDescription: string;
  aboutText: string;
  timeZone: string;
  locale: 'ja';
  botPersona: string;
}>;

export type SaveInstanceSettingsOutcome =
  | Readonly<{ ok: true; settings: InstanceSettingsBody }>
  | Readonly<{ ok: false; message: string }>;

const path = '/api/iori/v1/instance-settings';

export const fetchInstanceSettingsOrThrow = async (): Promise<InstanceSettingsBody> => {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return await response.json() as InstanceSettingsBody;
};

const failureMessage = (status: number): string => {
  if (status === 400) {
    return '入力内容が正しくありません。サイト名は 1〜100 文字、タイムゾーンは IANA の名前で入力してください';
  }
  if (status === 401 || status === 403) return 'この設定を変更できるのは管理者だけです';
  return '設定を保存できませんでした';
};

export const saveInstanceSettings = async (settings: InstanceSettingsBody): Promise<SaveInstanceSettingsOutcome> => {
  try {
    const response = await fetch(path, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settings),
    });
    if (!response.ok) return { ok: false, message: failureMessage(response.status) };
    return { ok: true, settings: await response.json() as InstanceSettingsBody };
  } catch {
    return { ok: false, message: '通信に失敗しました。もう一度お試しください' };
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
