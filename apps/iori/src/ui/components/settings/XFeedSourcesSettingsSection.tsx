import { readTranslator } from '../../api/instanceSettings.ts';
import { useXFeedSources } from '../../hooks/useXFeedSources.ts';
import { XFeedSourceManager } from '../XFeedSourceManager.tsx';
import { SettingsSection } from './SettingsSection.tsx';

export const XFeedSourcesSettingsSection = () => {
  const t = readTranslator(document);
  const feed = useXFeedSources();
  return (
    <SettingsSection id='x-feed-sources' title={t('xFeedSourcesSettings.title')}>
      {feed.isLoading
        ? <p class='text-charcoal-light dark:text-gray-400'>{t('common.loading')}</p>
        : feed.loadError
        ? <p role='alert' class='text-charcoal-light dark:text-gray-400'>{feed.loadError}</p>
        : (
          <XFeedSourceManager
            sources={feed.sources}
            username={feed.username}
            isAdding={feed.isAdding}
            addError={feed.addError}
            togglingIds={feed.togglingIds}
            toggleError={feed.toggleError}
            onUsernameInput={feed.setUsername}
            onAdd={feed.add}
            onToggle={feed.toggle}
          />
        )}
    </SettingsSection>
  );
};
