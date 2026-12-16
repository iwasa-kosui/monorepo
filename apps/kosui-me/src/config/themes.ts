type Theme = Readonly<{
  slug: string;
  name: string;
  color: string;
  description: string;
  /** テーマページの <title> と見出しの補足。検索する人が使う語で、このテーマの記事が何を扱うかを書く */
  pageTitle: string;
  /** テーマページの冒頭に置く説明文。このテーマに属する記事・登壇資料に実際に書いてあることだけを書く */
  lead: string;
  /** テーマページの冒頭で「まず読んでほしい記事」として案内する記事の slug */
  featured: readonly string[];
}>;

const themes: readonly Theme[] = [
  {
    slug: 'typescript',
    name: 'TypeScript',
    color: '#3178c6',
    description: '型システム・Discriminated Union・ドメインモデリング',
    pageTitle: 'サーバサイドTypeScriptの記事一覧（型システム・ドメインモデリング）',
    lead:
      'サーバサイドTypeScriptの型システムとドメインモデリングについて書いた記事と登壇資料です。Discriminated Unionによる状態遷移の表現、メソッド記法やinterfaceの落とし穴、構造的部分型・型消去といった言語の特性、ログのPII漏洩を防ぐ設計、サーバサイドTypeScriptを選ぶ前に考えるべきことを扱っています。',
    featured: [
      'posts/2026/06/26/before-choosing-server-side-typescript',
      'posts/2025/02/20/005900',
      'posts/2025/06/02/221656',
      'posts/2025/10/23/214710',
      'posts/2026/03/16/typescript-pii-logging-defense',
    ],
  },
  {
    slug: 'architecture',
    name: 'アーキテクチャ',
    color: '#8b5cf6',
    description: '設計パターン・サービス分割・ID設計',
    pageTitle: 'ソフトウェアアーキテクチャ設計の記事一覧（サービス分割・要求分析・ID設計）',
    lead:
      'ソフトウェアアーキテクチャの設計判断について書いた記事と登壇資料です。マイクロサービスでもモノリスでもないサービスベースアーキテクチャの実践、RDRAとClaude Codeを使った要求分析、ドメインイベントを記録するコード設計、Discriminated Unionによる状態遷移の表現、内部IDの設計を、医療SaaSの共通基盤（認証基盤・ID基盤）を開発・運用する立場から扱っています。',
    featured: [
      'posts/2026/03/03/service-based-architecture',
      'posts/2026/03/15/sdd-requirements-analysis',
      'posts/2025/05/06/142842',
      'posts/2025/06/02/225249',
    ],
  },
  {
    slug: 'sre',
    name: 'SRE・運用',
    color: '#f59e0b',
    description: 'パフォーマンス・可観測性・インシデント対応',
    pageTitle: 'SRE・運用の記事一覧（ポストモーテム・インシデント対応・パフォーマンス）',
    lead:
      'SRE・運用について書いた記事と登壇資料です。Claude Codeのカスタムスキルでポストモーテムの準備を自動化する設計指針、Datadog APMとClaude Codeを使ったNode.jsのパフォーマンスチューニング、品質要求が相反するシステムの分割、開発チームが信頼性向上のためにできることを扱っています。',
    featured: [
      'posts/2026/03/claude-code-postmortem',
      'posts/2025/12/10/210415',
      'posts/2026/03/03/service-based-architecture',
    ],
  },
  {
    slug: 'team',
    name: 'チーム開発',
    color: '#10b981',
    description: 'プラクティス・プロセス改善・コードレビュー',
    pageTitle: 'チーム開発の記事一覧（要求分析・プラットフォームチーム・ドキュメント）',
    lead:
      'チーム開発のプラクティスとプロセス改善について書いた記事と登壇資料です。仕様駆動開発（SDD）の前工程としての要求分析、網羅的なPRDやDesign Docに頼らない意思決定、SaaS企業のプラットフォームチームとして大切にしていること、人数と組織のアウトプットの品質の関係を扱っています。',
    featured: [
      'posts/2026/03/15/sdd-requirements-analysis',
      'posts/2026/05/31/important-for-platform-team',
      'posts/2026/04/29/knowledge-entropy-and-normative-layer',
      'posts/2024/06/12/130408',
    ],
  },
] as const;

export type ThemeSlug = (typeof themes)[number]['slug'];

export function getTheme(slug: string): Theme | undefined {
  return themes.find((t) => t.slug === slug);
}

export function getAllThemes(): readonly Theme[] {
  return themes;
}
