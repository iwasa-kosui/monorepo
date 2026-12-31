import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    // 波打ち際は、サイト本体のヒーローと同じ実装で描く
    alias: { '@shore': fileURLToPath(new globalThis.URL('../kosui-me/src/components/ShoreHero', import.meta.url)) },
  },
  build: { outDir: 'dist' },
});
