import { useState } from 'hono/jsx';

import { readTranslator } from '../../api/instanceSettings.ts';
import { BlockedInboxDomainsSettingsSection } from './BlockedInboxDomainsSettingsSection.tsx';
import { BlueskyProfileSettingsSection } from './BlueskyProfileSettingsSection.tsx';
import { BlueskySettingsSection } from './BlueskySettingsSection.tsx';
import { DigestSettingsSection } from './DigestSettingsSection.tsx';
import { InstanceSettingsSection } from './InstanceSettingsSection.tsx';
import { NotificationsSettingsSection } from './NotificationsSettingsSection.tsx';
import { PluginInstallationsSettingsSection } from './PluginInstallationsSettingsSection.tsx';
import { PluginsSettingsSection } from './PluginsSettingsSection.tsx';
import { PostingSettingsSection } from './PostingSettingsSection.tsx';
import { ProfileSettingsSection } from './ProfileSettingsSection.tsx';
import { RegistrationSettingsSection } from './RegistrationSettingsSection.tsx';
import { RelaysSettingsSection } from './RelaysSettingsSection.tsx';
import { SecuritySettingsSection } from './SecuritySettingsSection.tsx';

type Props = Readonly<{
  isAdmin: boolean;
  onProfileLoaded?: () => void;
}>;

export const SettingsView = ({ isAdmin, onProfileLoaded }: Props) => {
  const t = readTranslator(document);
  const [blueskyProfileRevision, setBlueskyProfileRevision] = useState(0);
  return (
    <div>
      <h1 class='text-2xl font-bold text-charcoal dark:text-white mb-6'>{t('settingsView.title')}</h1>
      <ProfileSettingsSection
        onLoaded={onProfileLoaded}
        onBlueskyProfileSaved={() => setBlueskyProfileRevision((revision) => revision + 1)}
      />
      <NotificationsSettingsSection />
      <PostingSettingsSection />
      <DigestSettingsSection />
      <BlueskySettingsSection />
      <BlueskyProfileSettingsSection revision={blueskyProfileRevision} />
      <PluginsSettingsSection />
      {isAdmin && <InstanceSettingsSection />}
      {isAdmin && <RelaysSettingsSection />}
      {isAdmin && <RegistrationSettingsSection />}
      {isAdmin && <BlockedInboxDomainsSettingsSection />}
      {isAdmin && <PluginInstallationsSettingsSection />}
      <SecuritySettingsSection />
    </div>
  );
};
