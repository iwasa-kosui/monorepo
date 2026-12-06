import { useEffect, useState } from 'hono/jsx';

import type { PlainMessageKey, Translator } from '../../../i18n/translator.ts';
import { readTranslator } from '../../api/instanceSettings.ts';
import {
  addBlockedInboxDomain,
  type BlockedInboxDomain,
  fetchBlockedInboxDomains,
  removeBlockedInboxDomain,
} from '../../api/mastodonClient.ts';
import { type BlockedInboxDomainFailure, classifyBlockedInboxDomainFailure } from './blockedInboxDomainFailure.ts';
import { formatInviteDate } from './registrationInvites.ts';
import { SettingsSection } from './SettingsSection.tsx';

const failureKeys: Readonly<Record<BlockedInboxDomainFailure, PlainMessageKey>> = {
  alreadyBlocked: 'blockedInboxDomainsSettings.alreadyBlocked',
  invalidDomain: 'blockedInboxDomainsSettings.invalidDomain',
  notFound: 'blockedInboxDomainsSettings.notFound',
  forbidden: 'blockedInboxDomainsSettings.forbidden',
  failed: 'blockedInboxDomainsSettings.failed',
};

const inputClass =
  'flex-1 min-w-0 px-4 py-2 rounded-clay bg-warm-gray dark:bg-gray-700 text-charcoal dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-terracotta/30 border border-warm-gray-dark dark:border-gray-600 shadow-clay-inset';
const buttonClass =
  'px-5 py-2 bg-terracotta hover:bg-terracotta-dark disabled:opacity-50 text-white text-sm font-medium rounded-clay transition-all shadow-clay-btn hover:shadow-clay-btn-hover active:translate-y-0.5 active:scale-[0.98]';

type Props = Readonly<{
  t: Translator;
  domains: readonly BlockedInboxDomain[] | undefined;
  loadFailed: boolean;
  domain: string;
  isAdding: boolean;
  removingDomain: string | undefined;
  errorText: string | undefined;
  onDomainInput: (value: string) => void;
  onSubmit: (e: Event) => void;
  onRemove: (domain: string) => void;
}>;

export const BlockedInboxDomainsSettingsView = (
  { t, domains, loadFailed, domain, isAdding, removingDomain, errorText, onDomainInput, onSubmit, onRemove }: Props,
) => (
  <SettingsSection id='blocked-inbox-domains' title={t('blockedInboxDomainsSettings.title')}>
    <div class='bg-cream dark:bg-gray-800 rounded-clay shadow-clay dark:shadow-clay-dark p-5 space-y-3'>
      <p class='text-sm text-charcoal-light dark:text-gray-400'>{t('blockedInboxDomainsSettings.description')}</p>
      {domains === undefined
        ? (
          <p class='text-sm text-charcoal-light dark:text-gray-400'>
            {loadFailed ? t('blockedInboxDomainsSettings.loadFailed') : t('common.loading')}
          </p>
        )
        : domains.length === 0
        ? <p class='text-sm text-charcoal-light dark:text-gray-400'>{t('blockedInboxDomainsSettings.empty')}</p>
        : (
          <ul class='space-y-2'>
            {domains.map((blocked) => (
              <li
                key={blocked.domain}
                class='flex items-center justify-between gap-3 bg-warm-gray dark:bg-gray-700 rounded-clay p-3'
              >
                <span class='min-w-0 space-y-0.5'>
                  <span class='block text-sm text-charcoal dark:text-white break-all'>{blocked.domain}</span>
                  <span class='block text-xs text-charcoal-light dark:text-gray-400'>
                    {t('blockedInboxDomainsSettings.addedAt', { date: formatInviteDate(blocked.createdAt) })}
                  </span>
                </span>
                <button
                  type='button'
                  disabled={removingDomain === blocked.domain}
                  onClick={() => onRemove(blocked.domain)}
                  class={`${buttonClass} shrink-0`}
                >
                  {t('blockedInboxDomainsSettings.remove')}
                </button>
              </li>
            ))}
          </ul>
        )}
      <form onSubmit={onSubmit} class='flex gap-2'>
        <input
          type='text'
          autocomplete='off'
          value={domain}
          onInput={(e: Event) => onDomainInput((e.target as HTMLInputElement).value)}
          aria-label={t('blockedInboxDomainsSettings.domainLabel')}
          required
          class={inputClass}
        />
        <button type='submit' disabled={isAdding} class={`${buttonClass} shrink-0`}>
          {isAdding ? t('blockedInboxDomainsSettings.adding') : t('blockedInboxDomainsSettings.add')}
        </button>
      </form>
      {errorText !== undefined && (
        <p role='alert' class='text-sm text-terracotta dark:text-terracotta-light'>{errorText}</p>
      )}
    </div>
  </SettingsSection>
);

export const BlockedInboxDomainsSettingsSection = () => {
  const t = readTranslator(document);
  const [domains, setDomains] = useState<readonly BlockedInboxDomain[] | undefined>(undefined);
  const [loadFailed, setLoadFailed] = useState(false);
  const [domain, setDomain] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [removingDomain, setRemovingDomain] = useState<string | undefined>(undefined);
  const [errorText, setErrorText] = useState<string | undefined>(undefined);

  const reload = async () => {
    try {
      setDomains(await fetchBlockedInboxDomains());
      setLoadFailed(false);
    } catch {
      setLoadFailed(true);
    }
  };

  useEffect(() => {
    void reload();
  }, []);

  const handleSubmit = async (e: Event) => {
    e.preventDefault();
    if (isAdding) return;
    setIsAdding(true);
    setErrorText(undefined);
    try {
      await addBlockedInboxDomain(domain);
      setDomain('');
      await reload();
    } catch (error) {
      setErrorText(t(failureKeys[classifyBlockedInboxDomainFailure(error)]));
    } finally {
      setIsAdding(false);
    }
  };

  const handleRemove = async (target: string) => {
    if (removingDomain !== undefined) return;
    setRemovingDomain(target);
    setErrorText(undefined);
    try {
      await removeBlockedInboxDomain(target);
    } catch (error) {
      setErrorText(t(failureKeys[classifyBlockedInboxDomainFailure(error)]));
    } finally {
      setRemovingDomain(undefined);
    }
    await reload();
  };

  return (
    <BlockedInboxDomainsSettingsView
      t={t}
      domains={domains}
      loadFailed={loadFailed}
      domain={domain}
      isAdding={isAdding}
      removingDomain={removingDomain}
      errorText={errorText}
      onDomainInput={setDomain}
      onSubmit={handleSubmit}
      onRemove={handleRemove}
    />
  );
};
