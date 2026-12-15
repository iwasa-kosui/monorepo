import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

import { apiPlugin } from './scripts/api-plugin.ts';
import { seoPlugin } from './scripts/seo-plugin.ts';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    seoPlugin(),
    apiPlugin(),
  ],
  build: {
    outDir: 'dist',
  },
});
