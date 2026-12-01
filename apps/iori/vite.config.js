import { defineConfig } from 'vite';

export default defineConfig({
  esbuild: {
    jsxImportSource: 'hono/jsx/dom',
  },
  build: {
    rollupOptions: {
      input: {
        home: './src/ui/pages/home.tsx',
        remoteUser: './src/ui/pages/remoteUser.tsx',
        localUser: './src/ui/pages/localUser.tsx',
        localPost: './src/ui/pages/localPost.tsx',
        blueskyPost: './src/ui/pages/blueskyPost.tsx',
        articles: './src/ui/pages/articles.tsx',
        articleDetail: './src/ui/pages/articleDetail.tsx',
        signIn: './src/ui/pages/signIn.tsx',
        signUp: './src/ui/pages/signUp.tsx',
        settingsPasskeys: './src/ui/pages/settingsPasskeys.tsx',
        follow: './src/ui/pages/follow.tsx',
        about: './src/ui/pages/about.tsx',
        notifications: './src/ui/pages/notifications.tsx',
        likedPosts: './src/ui/pages/likedPosts.tsx',
        bookmarks: './src/ui/pages/bookmarks.tsx',
        federatedTimeline: './src/ui/pages/federatedTimeline.tsx',
        search: './src/ui/pages/search.tsx',
        settings: './src/ui/pages/settings.tsx',
        xPosts: './src/ui/pages/xPosts.tsx',
        blueskyProfile: './src/ui/pages/blueskyProfile.tsx',
        messages: './src/ui/pages/messages.tsx',
        blueskyFeeds: './src/ui/pages/blueskyFeeds.tsx',
        navPrefetch: './src/ui/pages/navPrefetch.ts',
        notificationBadge: './src/ui/pages/notificationBadge.ts',
      },
      output: {
        entryFileNames: 'static/[name].js',
        chunkFileNames: 'static/chunks/[name]-[hash].js',
        assetFileNames: 'static/chunks/[name]-[hash][extname]',
      },
    },
  },
});
