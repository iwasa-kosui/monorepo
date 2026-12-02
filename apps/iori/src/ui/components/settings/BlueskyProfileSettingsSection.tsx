import { useCallback, useEffect, useState } from 'hono/jsx';

import {
  fetchOwnBlueskyProfile,
  isBlueskyProfileConflictError,
  type OwnBlueskyProfile,
  ownBlueskyProfileSaveFailureMessage,
  updateOwnBlueskyProfile,
} from '../../api/blueskyProfileClient.ts';
import { readTranslator } from '../../api/instanceSettings.ts';
import type { BlueskyStatus } from '../../api/mastodonClient.ts';
import { useBlueskyStatus } from '../../hooks/useBlueskyStatus.ts';
import {
  BLUESKY_DESCRIPTION_MAX_GRAPHEMES,
  BLUESKY_DISPLAY_NAME_MAX_GRAPHEMES,
  type BlueskyProfileEditState,
  blueskyProfileImageProblem,
  buildBlueskyProfileFormData,
  editStateAfterSave,
  editStateOfLoaded,
  graphemeCounterLabel,
  isWithinGraphemeLimit,
  selectedImageFile,
} from '../blueskyProfileEdit.ts';
import { downscaleImageForUpload } from '../imageDownscale.ts';
import { SettingsSection } from './SettingsSection.tsx';

const FIELD_CLASS =
  'w-full px-4 py-3 rounded-clay bg-warm-gray dark:bg-gray-700 text-charcoal dark:text-white focus:outline-none focus:ring-2 focus:ring-terracotta/30 border border-warm-gray-dark dark:border-gray-600 shadow-clay-inset mb-1 transition-all';
const LABEL_CLASS = 'block text-charcoal-light dark:text-gray-400 text-sm mb-1';
const COUNTER_CLASS = 'text-xs mb-3';
const CHECKBOX_LABEL_CLASS = 'flex items-center gap-2 text-sm text-charcoal-light dark:text-gray-400 mb-3';
const RETRY_BUTTON_CLASS =
  'rounded-clay bg-terracotta text-white px-4 py-2 shadow-clay-sm disabled:opacity-50 disabled:cursor-not-allowed';
const ID_PREFIX = 'bluesky-profile';
const IMAGE_ACCEPT = 'image/jpeg,image/png';

const counterClass = (text: string, max: number): string =>
  `${COUNTER_CLASS} ${isWithinGraphemeLimit(text, max) ? 'text-charcoal-light dark:text-gray-400' : 'text-terracotta'}`;

type Props = Readonly<{
  profile: OwnBlueskyProfile | undefined;
  loadFailed: boolean;
  displayName: string;
  description: string;
  isSubmitting: boolean;
  errorText: string | undefined;
  isConflict: boolean;
  savedMessage: string | undefined;
  formKey: number;
  onReload: () => void;
  onDisplayNameInput: (value: string) => void;
  onDescriptionInput: (value: string) => void;
  onSubmit: (e: Event) => void;
}>;

export const BlueskyProfileSettingsForm = (
  {
    profile,
    loadFailed,
    displayName,
    description,
    isSubmitting,
    errorText,
    isConflict,
    savedMessage,
    formKey,
    onReload,
    onDisplayNameInput,
    onDescriptionInput,
    onSubmit,
  }: Props,
) => {
  const t = readTranslator(document);
  return (
    <SettingsSection id='bluesky-profile' title={t('blueskyProfileSettings.title')}>
      {profile === undefined
        ? (
          <div class='space-y-3'>
            <p class='text-charcoal-light dark:text-gray-400'>
              {loadFailed ? t('blueskyProfileSettings.loadFailed') : t('common.loading')}
            </p>
            {loadFailed && (
              <button type='button' class={RETRY_BUTTON_CLASS} onClick={onReload}>
                {t('blueskyProfileSettings.retry')}
              </button>
            )}
          </div>
        )
        : (
          <form
            key={formKey}
            onSubmit={onSubmit}
            class='bg-cream dark:bg-gray-800 rounded-clay shadow-clay dark:shadow-clay-dark p-5'
          >
            <label class={LABEL_CLASS} for={`${ID_PREFIX}-display-name`}>
              {t('blueskyProfileSettings.displayName')}
            </label>
            <input
              id={`${ID_PREFIX}-display-name`}
              type='text'
              name='display_name'
              value={displayName}
              onInput={(e: Event) => onDisplayNameInput((e.currentTarget as HTMLInputElement).value)}
              class={FIELD_CLASS}
            />
            <p class={counterClass(displayName, BLUESKY_DISPLAY_NAME_MAX_GRAPHEMES)}>
              {graphemeCounterLabel(displayName, BLUESKY_DISPLAY_NAME_MAX_GRAPHEMES)}
            </p>
            <label class={LABEL_CLASS} for={`${ID_PREFIX}-description`}>
              {t('blueskyProfileSettings.description')}
            </label>
            <textarea
              id={`${ID_PREFIX}-description`}
              name='description'
              value={description}
              rows={4}
              onInput={(e: Event) => onDescriptionInput((e.currentTarget as HTMLTextAreaElement).value)}
              class={FIELD_CLASS}
            />
            <p class={counterClass(description, BLUESKY_DESCRIPTION_MAX_GRAPHEMES)}>
              {graphemeCounterLabel(description, BLUESKY_DESCRIPTION_MAX_GRAPHEMES)}
            </p>
            <label class={LABEL_CLASS} for={`${ID_PREFIX}-avatar`}>{t('blueskyProfileSettings.avatar')}</label>
            {profile.avatar !== null && (
              <img
                src={profile.avatar}
                alt={t('blueskyProfileSettings.currentAvatarAlt')}
                class='w-16 h-16 rounded-full object-cover mb-2'
              />
            )}
            <input
              id={`${ID_PREFIX}-avatar`}
              type='file'
              name='avatar'
              accept={IMAGE_ACCEPT}
              class={`${FIELD_CLASS} mb-3`}
            />
            {profile.avatar !== null && (
              <label class={CHECKBOX_LABEL_CLASS}>
                <input type='checkbox' name='remove_avatar' />
                {t('blueskyProfileSettings.removeAvatar')}
              </label>
            )}
            <label class={LABEL_CLASS} for={`${ID_PREFIX}-banner`}>{t('blueskyProfileSettings.banner')}</label>
            {profile.banner !== null && (
              <img
                src={profile.banner}
                alt={t('blueskyProfileSettings.currentBannerAlt')}
                class='w-full h-24 rounded-clay object-cover mb-2'
              />
            )}
            <input
              id={`${ID_PREFIX}-banner`}
              type='file'
              name='banner'
              accept={IMAGE_ACCEPT}
              class={`${FIELD_CLASS} mb-3`}
            />
            {profile.banner !== null && (
              <label class={CHECKBOX_LABEL_CLASS}>
                <input type='checkbox' name='remove_banner' />
                {t('blueskyProfileSettings.removeBanner')}
              </label>
            )}
            {errorText !== undefined && <p class='text-terracotta text-sm mb-3'>{errorText}</p>}
            {isConflict && (
              <div class='mb-3'>
                <button type='button' class={RETRY_BUTTON_CLASS} onClick={onReload}>
                  {t('blueskyProfileSettings.reloadAfterConflict')}
                </button>
              </div>
            )}
            {savedMessage !== undefined && (
              <p role='status' class='text-sage-dark dark:text-sage text-sm mb-3'>{savedMessage}</p>
            )}
            <div class='flex justify-end'>
              <button
                type='submit'
                disabled={isSubmitting
                  || !isWithinGraphemeLimit(displayName, BLUESKY_DISPLAY_NAME_MAX_GRAPHEMES)
                  || !isWithinGraphemeLimit(description, BLUESKY_DESCRIPTION_MAX_GRAPHEMES)}
                class='px-5 py-2 bg-terracotta hover:bg-terracotta-dark disabled:opacity-50 text-white text-sm font-medium rounded-clay transition-all shadow-clay-btn hover:shadow-clay-btn-hover active:translate-y-0.5 active:scale-[0.98]'
              >
                {isSubmitting ? t('common.saving') : t('common.save')}
              </button>
            </div>
          </form>
        )}
    </SettingsSection>
  );
};

type EditorProps = Readonly<{
  /** ほかのフォームから Bluesky のプロフィールを保存したときに増える。変わったら読み込み直す */
  revision: number;
}>;

const BlueskyProfileSettingsEditor = ({ revision }: EditorProps) => {
  const t = readTranslator(document);
  const [edit, setEdit] = useState<BlueskyProfileEditState<OwnBlueskyProfile> | undefined>(undefined);
  const [loadFailed, setLoadFailed] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorText, setErrorText] = useState<string | undefined>(undefined);
  const [isConflict, setIsConflict] = useState(false);
  const [savedMessage, setSavedMessage] = useState<string | undefined>(undefined);
  const [formKey, setFormKey] = useState(0);

  const profile = edit?.profile;
  const displayName = edit?.form.displayName ?? '';
  const description = edit?.form.description ?? '';

  const setFormValue = (patch: Partial<BlueskyProfileEditState<OwnBlueskyProfile>['form']>) =>
    setEdit((prev) => prev === undefined ? prev : { ...prev, form: { ...prev.form, ...patch } });

  const load = useCallback(async () => {
    setEdit(editStateOfLoaded(await fetchOwnBlueskyProfile()));
    setLoadFailed(false);
    setIsConflict(false);
    setErrorText(undefined);
    setFormKey((key) => key + 1);
  }, []);

  const reload = useCallback(() => {
    setLoadFailed(false);
    load().catch((error) => {
      console.error('Failed to load the Bluesky profile:', error);
      setLoadFailed(true);
      setErrorText(t('blueskyProfileSettings.loadFailed'));
    });
  }, [load]);

  useEffect(() => {
    reload();
  }, [reload, revision]);

  const prepareImage = async (
    value: FormDataEntryValue | null,
    label: string,
  ): Promise<Readonly<{ file: File | undefined; problem: string | undefined }>> => {
    const selected = selectedImageFile(value);
    if (selected === undefined) return { file: undefined, problem: undefined };
    const file = await downscaleImageForUpload(selected);
    return { file, problem: blueskyProfileImageProblem(file, label) };
  };

  const handleSubmit = async (e: Event) => {
    e.preventDefault();
    if (isSubmitting || profile === undefined) return;
    const form = new FormData(e.currentTarget as HTMLFormElement);
    setSavedMessage(undefined);
    setErrorText(undefined);
    setIsConflict(false);
    setIsSubmitting(true);
    try {
      const avatar = await prepareImage(form.get('avatar'), t('blueskyProfileSettings.avatarName'));
      const banner = await prepareImage(form.get('banner'), t('blueskyProfileSettings.bannerName'));
      const problem = avatar.problem ?? banner.problem;
      if (problem !== undefined) {
        setErrorText(problem);
        return;
      }
      const saved = await updateOwnBlueskyProfile(buildBlueskyProfileFormData({
        displayName,
        description,
        avatar: avatar.file,
        banner: banner.file,
        removeAvatar: form.get('remove_avatar') !== null,
        removeBanner: form.get('remove_banner') !== null,
        swapCid: profile.cid,
      }));
      setFormKey((key) => key + 1);
      setSavedMessage(t('blueskyProfileSettings.saved'));
      const refetched = await fetchOwnBlueskyProfile().catch((error) => {
        console.error('Failed to reload the Bluesky profile:', error);
        return undefined;
      });
      setEdit((prev) => prev === undefined ? prev : editStateAfterSave(prev, saved, refetched));
    } catch (error) {
      setErrorText(ownBlueskyProfileSaveFailureMessage(error));
      setIsConflict(isBlueskyProfileConflictError(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <BlueskyProfileSettingsForm
      profile={profile}
      loadFailed={loadFailed}
      displayName={displayName}
      description={description}
      isSubmitting={isSubmitting}
      errorText={errorText}
      isConflict={isConflict}
      savedMessage={savedMessage}
      formKey={formKey}
      onReload={reload}
      onDisplayNameInput={(value) => setFormValue({ displayName: value })}
      onDescriptionInput={(value) => setFormValue({ description: value })}
      onSubmit={handleSubmit}
    />
  );
};

type GateProps = Readonly<{
  status: BlueskyStatus | undefined;
  revision?: number | undefined;
}>;

// status.enabled は、ログイン中のユーザーが Bluesky のアカウントをつないでいるときだけ true になる
export const BlueskyProfileSettingsGate = ({ status, revision }: GateProps) =>
  status?.enabled === true ? <BlueskyProfileSettingsEditor revision={revision ?? 0} /> : null;

type SectionProps = Readonly<{ revision?: number | undefined }>;

export const BlueskyProfileSettingsSection = ({ revision }: SectionProps) => {
  const { status } = useBlueskyStatus();
  return <BlueskyProfileSettingsGate status={status} revision={revision} />;
};
