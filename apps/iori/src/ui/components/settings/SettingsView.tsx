import { useState } from 'hono/jsx';

import { BlueskyProfileSettingsSection } from './BlueskyProfileSettingsSection.tsx';
import { BlueskySettingsSection } from './BlueskySettingsSection.tsx';
import { InstanceSettingsSection } from './InstanceSettingsSection.tsx';
import { NotificationsSettingsSection } from './NotificationsSettingsSection.tsx';
import { PluginsSettingsSection } from './PluginsSettingsSection.tsx';
import { PostingSettingsSection } from './PostingSettingsSection.tsx';
import { ProfileSettingsSection } from './ProfileSettingsSection.tsx';
import { RegistrationSettingsSection } from './RegistrationSettingsSection.tsx';
import { RelaysSettingsSection } from './RelaysSettingsSection.tsx';
import { SecuritySettingsSection } from './SecuritySettingsSection.tsx';
import { XFeedSourcesSettingsSection } from './XFeedSourcesSettingsSection.tsx';

type Props = Readonly<{
  isAdmin: boolean;
  onProfileLoaded?: () => void;
}>;

export const SettingsView = ({ isAdmin, onProfileLoaded }: Props) => {
  const [blueskyProfileRevision, setBlueskyProfileRevision] = useState(0);
  return (
    <div>
      <h1 class='text-2xl font-bold text-charcoal dark:text-white mb-6'>設定</h1>
      <ProfileSettingsSection
        onLoaded={onProfileLoaded}
        onBlueskyProfileSaved={() => setBlueskyProfileRevision((revision) => revision + 1)}
      />
      <NotificationsSettingsSection />
      <PostingSettingsSection />
      <BlueskySettingsSection />
      <BlueskyProfileSettingsSection revision={blueskyProfileRevision} />
      <PluginsSettingsSection />
      {isAdmin && <InstanceSettingsSection />}
      {isAdmin && <RelaysSettingsSection />}
      {isAdmin && <RegistrationSettingsSection />}
      <SecuritySettingsSection />
      {isAdmin && <XFeedSourcesSettingsSection />}
    </div>
  );
};
