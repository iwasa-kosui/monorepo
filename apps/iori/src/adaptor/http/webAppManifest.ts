import type { InstanceSettings } from '../../domain/instanceSettings/instanceSettings.ts';

const SHORT_NAME_MAX_LENGTH = 12;

export const buildWebAppManifest = (settings: InstanceSettings) => ({
  name: settings.siteName,
  short_name: Array.from(settings.siteName).slice(0, SHORT_NAME_MAX_LENGTH).join(''),
  description: settings.siteDescription,
  start_url: '/',
  display: 'standalone',
  background_color: '#f9fafb',
  theme_color: '#111827',
  orientation: 'portrait-primary',
  icons: [
    {
      src: '/icon-192.png',
      sizes: '192x192',
      type: 'image/png',
      purpose: 'any maskable',
    },
    {
      src: '/icon-512.png',
      sizes: '512x512',
      type: 'image/png',
      purpose: 'any maskable',
    },
  ],
});
