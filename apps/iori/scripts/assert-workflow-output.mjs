import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const cloudflareTokenAssignment = /\b(?:CLOUDFLARE_(?:API_)?TOKEN|CF_API_TOKEN)\s*[=:]\s*\S+/i;
const vapidPrivateKeyAssignment = /\bVAPID_PRIVATE_KEY\s*[=:]\s*\S+/i;
const cloudflareUuid =
  /\b(?:cloudflare|wrangler|account[_ -]?id|database[_ -]?id|namespace[_ -]?id|queue[_ -]?id|binding)\b.*\b[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\b/i;
const cloudflareHexId =
  /\b(?:cloudflare|wrangler|account[_ -]?id|database[_ -]?id|namespace[_ -]?id|queue[_ -]?id|zone[_ -]?id|binding)\b.*\b[0-9a-f]{32}\b/i;
const cloudflareToken = /\b(?:cloudflare|wrangler)\b.*\b[A-Za-z0-9_-]{40,}\b/i;
const standaloneToken = /\b[A-Za-z0-9_-]{48,}\b/;
const sqlDataExport = /\b(?:INSERT\s+INTO|COPY\s+\S+\s+FROM)\b/i;

/**
 * Returns safe category names for values that must not be emitted by a public
 * workflow. It deliberately never includes the matched value in its result.
 *
 * @param {string} text
 * @returns {readonly string[]}
 */
export const assertWorkflowOutput = (text) => {
  const violations = new Set();
  if (text.includes(repositoryRoot)) violations.add('absolute repository path');
  if (standaloneToken.test(text)) violations.add('Cloudflare API token');

  for (const line of text.split(/\r?\n/)) {
    if (vapidPrivateKeyAssignment.test(line)) violations.add('VAPID private key');
    if (cloudflareTokenAssignment.test(line) || cloudflareToken.test(line)) violations.add('Cloudflare API token');
    if (cloudflareUuid.test(line) || cloudflareHexId.test(line)) {
      violations.add('Cloudflare binding UUID');
    }
    if (sqlDataExport.test(line)) violations.add('SQL data export');
  }

  return [...violations];
};

const isMain = process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  let output = '';
  for await (const chunk of process.stdin) output += chunk;
  const violations = assertWorkflowOutput(output);
  if (violations.length > 0) {
    console.error(`Unsafe workflow output: ${violations.join(', ')}`);
    process.exitCode = 1;
  }
}
