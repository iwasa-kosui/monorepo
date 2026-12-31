export type Env = Readonly<{
  ASSETS: Fetcher;
  CMS: DurableObjectNamespace;
  ORIGIN: string;
  SITE_ORIGIN: string;
  GITHUB_API_URL: string;
  GITHUB_WEB_URL: string;
  GITHUB_REPOSITORY: string;
  OWNER_GITHUB_ID: string;
  AUTO_PUSH_SECONDS: string;
}>;
