import type { InstanceLocale } from './domain/instanceSettings/instanceSettings.ts';
import { BottomNav } from './ui/components/BottomNav.tsx';
import { Sidebar } from './ui/components/Sidebar.tsx';

export const renderSidebar = async (isLoggedIn: boolean, locale: InstanceLocale): Promise<string> =>
  await (<Sidebar isLoggedIn={isLoggedIn} locale={locale} />).toString();

export const renderBottomNav = async (isLoggedIn: boolean, locale: InstanceLocale): Promise<string> =>
  await (<BottomNav isLoggedIn={isLoggedIn} locale={locale} />).toString();
