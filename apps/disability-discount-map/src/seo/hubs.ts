/** 都道府県別・種類別のページへのリンク（src/seo/pages.ts が作る） */
export type HubLink = Readonly<{ path: string; label: string; count: number }>;
export type Hubs = Readonly<{ prefectures: readonly HubLink[]; categories: readonly HubLink[] }>;
