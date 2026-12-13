import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

import { seoPlugin } from './scripts/seo-plugin.ts';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    // 訪問数の計測（Cloudflare Web Analytics）。トークンが無ければビーコンは入らない
    seoPlugin({ beaconToken: process.env.CF_WEB_ANALYTICS_TOKEN }),
  ],
  build: {
    outDir: 'dist',
  },
});
