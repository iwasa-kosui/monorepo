/**
 * 実在する「カ」で始まるカタカナ4文字の社名を、スロットのリール用に前半と後半に分けたもの。
 */
export const FRONTS = [
  'カケ',
  'カオ',
  'カミ',
  'カウ',
  'カラ',
  'カチ',
  'カク',
  'カン',
  'カナ',
  'カヤ',
] as const;

export type Front = (typeof FRONTS)[number];

export const BACKS = [
  'ハシ',
  'ナビ',
  'ナシ',
  'シェ',
  'クリ',
  'タス',
  'ヤス',
  'リー',
  'ック',
] as const;

export type Back = (typeof BACKS)[number];

export type Company = {
  readonly front: Front;
  readonly back: Back;
  /** URL に使う、英小文字の名前 */
  readonly slug: string;
  /** 「株式会社」の付き方まで含めた正式な社名 */
  readonly legalName: string;
  /** 何をしている会社か。です・ます調で、各社の公式サイトで確かめたことだけを書く（2026年12月） */
  readonly business: string;
  /** 確かめた公式サイト */
  readonly url: string;
};

export const COMPANIES = [
  {
    front: 'カケ',
    back: 'ハシ',
    slug: 'kakehashi',
    legalName: '株式会社カケハシ',
    business: '薬局向けの電子薬歴「Musubi」をはじめ、薬局の仕事をデジタルで支えるサービスを提供しています。',
    url: 'https://www.kakehashi.life/',
  },
  {
    front: 'カオ',
    back: 'ナビ',
    slug: 'kaonavi',
    legalName: '株式会社カオナビ',
    business:
      'タレントマネジメントシステム「カオナビ」を提供し、社員一人ひとりの情報を人事に生かせるようにしています。',
    url: 'https://www.kaonavi.jp/',
  },
  {
    front: 'カミ',
    back: 'ナシ',
    slug: 'kaminashi',
    legalName: '株式会社カミナシ',
    business: '現場で使う紙の帳票や、設備保全の記録をデジタルに置き換える「カミナシ」シリーズを提供しています。',
    url: 'https://kaminashi.jp/',
  },
  {
    front: 'カウ',
    back: 'シェ',
    slug: 'kauche',
    legalName: '株式会社カウシェ',
    business: '「誰かと一緒に」を楽しむお買い物アプリ「カウシェ」を運営しています。',
    url: 'https://about.kauche.com/',
  },
  {
    front: 'カラ',
    back: 'クリ',
    slug: 'karakuri',
    legalName: 'カラクリ株式会社',
    business:
      'コンタクトセンター向けのAIプラットフォームを提供しています。国産のLLM「KARAKURI LM」の研究開発にも取り組んでいます。',
    url: 'https://about.karakuri.ai/',
  },
  {
    front: 'カチ',
    back: 'タス',
    slug: 'katitas',
    legalName: '株式会社カチタス',
    business: '中古住宅を買い取ってリフォームし、販売する「中古住宅再生事業」を手がけています。',
    url: 'https://katitas.co.jp/',
  },
  {
    front: 'カク',
    back: 'ヤス',
    slug: 'kakuyasu',
    legalName: '株式会社カクヤス',
    business:
      '「なんでも酒やカクヤス」として、お酒や食品を飲食店やご家庭に届けています。親会社は2025年に社名を「ひとまいる」に改めました。',
    url: 'https://www.hitomile.co.jp/business/',
  },
  {
    front: 'カン',
    back: 'リー',
    slug: 'canly',
    legalName: '株式会社カンリー',
    business: 'Googleマップなどに載る店舗の情報やクチコミを、まとめて管理できる「カンリー」を提供しています。',
    url: 'https://jp.can-ly.com/',
  },
  {
    front: 'カナ',
    back: 'リー',
    slug: 'canary',
    legalName: '株式会社カナリー',
    business: '物件探しアプリ「カナリー」と、不動産仲介会社向けの「カナリークラウド」を提供しています。',
    url: 'https://corp.canary-app.jp/',
  },
  {
    front: 'カヤ',
    back: 'ック',
    slug: 'kayac',
    legalName: '株式会社カヤック',
    business: '「面白法人」を名乗り、Web広告の企画・制作やゲーム、まちづくりなど、幅広い事業を手がけています。',
    url: 'https://www.kayac.com/',
  },
] as const satisfies readonly Company[];

export const companyName = (parts: { readonly front: Front; readonly back: Back }): string =>
  `${parts.front}${parts.back}`;

export const findCompany = (front: Front, back: Back): Company | undefined =>
  COMPANIES.find((company) => company.front === front && company.back === back);

export const findCompanyBySlug = (slug: string): Company | undefined =>
  COMPANIES.find((company) => company.slug === slug);
