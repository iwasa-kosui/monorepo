const forbiddenPathMessage = (path: string) => `${path} must not be tracked`;

const isForbiddenPath = (path: string) =>
  path === 'apps/iori/workers/iori/wrangler.jsonc'
  || path.includes('/exports/')
  || path.endsWith('.ndjson')
  || /\.tfstate(?:\..+)?$/.test(path)
  || path.includes('/.terraform/')
  || path.endsWith('/.terraform')
  || path.endsWith('.tfbackend')
  || path.includes('/workers/iori/.generated/');

const isCloudflareConfigOrWorkflow = (path: string) =>
  path.startsWith('apps/iori/workers/iori/')
  || path.startsWith('.github/workflows/');

const isLocalFixture = (path: string) => path.endsWith('/wrangler.local.jsonc');

const productionBindingId =
  /(?:account_id|database_id|namespace_id|(?:preview_)?id)\s*[":=]+\s*["']?(?:[0-9a-f]{32}|[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})/i;

/**
 * Finds repository artifacts that must stay local to a deployment runner.
 */
export const findPublicArtifactViolations = (
  { files }: { files: readonly { path: string; text: string }[] },
): readonly string[] =>
  files.flatMap(({ path, text }) => {
    if (isForbiddenPath(path)) {
      return [forbiddenPathMessage(path)];
    }

    if (isCloudflareConfigOrWorkflow(path) && !isLocalFixture(path) && productionBindingId.test(text)) {
      return [`${path} contains a production Cloudflare binding ID`];
    }

    return [];
  });
