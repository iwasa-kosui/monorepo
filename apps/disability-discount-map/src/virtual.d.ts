/** 都道府県別・種類別のページへのリンク。ビルド時に scripts/seo-plugin.ts が作る */
declare module 'virtual:hubs' {
  export const HUBS: import('./seo/hubs.ts').Hubs;
}
