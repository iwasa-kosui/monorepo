import { readTranslator } from '../../api/instanceSettings.ts';
import { SettingsSection } from './SettingsSection.tsx';

export const SecuritySettingsSection = () => {
  const t = readTranslator(document);
  return (
    <SettingsSection id='security' title={t('securitySettings.title')}>
      <div class='bg-cream dark:bg-gray-800 rounded-clay shadow-clay dark:shadow-clay-dark p-5 space-y-3'>
        <p class='text-sm text-charcoal-light dark:text-gray-400'>{t('securitySettings.description')}</p>
        <a href='/settings/passkeys' class='text-sm text-terracotta hover:underline dark:text-terracotta-light'>
          {t('securitySettings.managePasskeys')}
        </a>
        <form method='post' action='/auth/sign-out'>
          <button
            type='submit'
            class='px-4 py-2 text-sm font-medium rounded-clay border border-warm-gray-dark dark:border-gray-600 text-charcoal dark:text-white hover:text-terracotta dark:hover:text-terracotta-light transition-colors'
          >
            {t('securitySettings.signOut')}
          </button>
        </form>
      </div>
    </SettingsSection>
  );
};
