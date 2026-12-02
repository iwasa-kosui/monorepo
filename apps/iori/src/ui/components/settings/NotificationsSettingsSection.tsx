import { readTranslator } from '../../api/instanceSettings.ts';
import { PushSubscriptionSection } from '../PushSubscriptionSection.tsx';
import { SettingsSection } from './SettingsSection.tsx';

export const NotificationsSettingsSection = () => {
  const t = readTranslator(document);
  return (
    <SettingsSection id='notifications' title={t('notificationsSettings.title')}>
      <PushSubscriptionSection />
    </SettingsSection>
  );
};
