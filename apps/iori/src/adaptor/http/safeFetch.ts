import { RA } from '@iwasa-kosui/result';

import { blockedReason } from '../../domain/feedSource/feedSourceUrl.ts';
import { decodeBody } from './decodeBody.ts';

export const safeFetchUserAgent = (origin: string): string => `iori/1.0 (+${origin})`;

export type SafeFetchMethod = 'GET' | 'HEAD' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export type SafeFetchOptions = Readonly<{
  timeoutMs: number;
  maxBytes: number;
  maxRedirects: number;
  method?: SafeFetchMethod;
  headers?: Readonly<Record<string, string>>;
  body?: string;
  rejectUrl?: (url: URL) => string | undefined;
  acceptContentType?: (contentType: string | undefined) => boolean;
}>;

export type SafeFetchResult = Readonly<{
  status: number;
  body?: string;
  etag: string | null;
  lastModified: string | null;
  finalUrl: string;
  contentType?: string;
}>;

export type SafeFetchBytesResult = Readonly<{
  status: number;
  bytes?: Uint8Array;
  etag: string | null;
  lastModified: string | null;
  finalUrl: string;
  contentType?: string;
}>;

export type SafeFetchResponseResult = Readonly<{
  status: number;
  statusText: string;
  headers: Headers;
  bytes: Uint8Array<ArrayBuffer>;
  finalUrl: string;
}>;

export type SafeFetchErrorReason =
  | 'invalid_url'
  | 'blocked_url'
  | 'too_many_redirects'
  | 'too_large'
  | 'unsupported_content_type'
  | 'timeout'
  | 'http_status'
  | 'network';

export type SafeFetchError = Readonly<{
  type: 'SafeFetchError';
  reason: SafeFetchErrorReason;
  message: string;
  status?: number;
}>;

export type SafeFetcher = Readonly<{
  fetchText: (url: string, options: SafeFetchOptions) => RA<SafeFetchResult, SafeFetchError>;
  fetchBytes: (url: string, options: SafeFetchOptions) => RA<SafeFetchBytesResult, SafeFetchError>;
  fetchResponse: (url: string, options: SafeFetchOptions) => RA<SafeFetchResponseResult, SafeFetchError>;
}>;

type Deps = Readonly<{
  origin: string;
  fetch?: typeof fetch;
  now?: () => Date;
}>;

const safeFetchError = (
  reason: SafeFetchErrorReason,
  message: string,
  status?: number,
): SafeFetchError => ({ type: 'SafeFetchError', reason, message, ...(status === undefined ? {} : { status }) });

const parseTarget = (value: string, rejectUrl?: (url: URL) => string | undefined): URL | SafeFetchError => {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return safeFetchError('invalid_url', `Invalid URL: ${value}`);
  }
  const reason = blockedReason(url) ?? rejectUrl?.(url);
  return reason === undefined ? url : safeFetchError('blocked_url', `${reason}: ${url.origin}`);
};

const isRedirect = (status: number): boolean => status >= 300 && status < 400 && status !== 304;

const CROSS_ORIGIN_STRIPPED_HEADERS: ReadonlySet<string> = new Set(['authorization', 'cookie', 'proxy-authorization']);

const withoutCredentials = (headers: Readonly<Record<string, string>>): Record<string, string> =>
  Object.fromEntries(
    Object.entries(headers).filter(([name]) => !CROSS_ORIGIN_STRIPPED_HEADERS.has(name.toLowerCase())),
  );

const followsRedirects = (method: SafeFetchMethod | undefined): boolean =>
  method === undefined || method === 'GET' || method === 'HEAD';

const readBytes = async (
  response: Response,
  maxBytes: number,
): Promise<Uint8Array<ArrayBuffer> | SafeFetchError> => {
  const declared = Number(response.headers.get('Content-Length'));
  if (Number.isFinite(declared) && declared > maxBytes) {
    await response.body?.cancel();
    return safeFetchError('too_large', `Response is larger than ${maxBytes} bytes.`);
  }
  if (response.body === null) return new Uint8Array(0);
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    received += value.byteLength;
    if (received > maxBytes) {
      await reader.cancel();
      return safeFetchError('too_large', `Response is larger than ${maxBytes} bytes.`);
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(received);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
};

export const createSafeFetcher = (deps: Deps): SafeFetcher => {
  const userAgent = safeFetchUserAgent(deps.origin);
  const fetchImpl: typeof fetch = deps.fetch ?? ((input, init) => fetch(input, init));

  const request = async <T>(
    url: string,
    options: SafeFetchOptions,
    onResponse: (response: Response, target: URL) => RA<T, SafeFetchError>,
    returnRedirectWithoutLocation: boolean,
  ): RA<T, SafeFetchError> => {
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, options.timeoutMs);
    const method = options.method ?? 'GET';
    try {
      let current = url;
      let headers: Record<string, string> = { 'User-Agent': userAgent, ...options.headers };
      for (let redirects = 0;; redirects += 1) {
        const target = parseTarget(current, options.rejectUrl);
        if (!(target instanceof URL)) return RA.err(target);
        const response = await fetchImpl(target.href, {
          method,
          redirect: 'manual',
          signal: controller.signal,
          headers,
          ...(options.body === undefined ? {} : { body: options.body }),
        });
        if (isRedirect(response.status) && followsRedirects(options.method)) {
          const location = response.headers.get('Location');
          if (location === null && returnRedirectWithoutLocation) return await onResponse(response, target);
          await response.body?.cancel();
          if (location === null) {
            return RA.err(safeFetchError('http_status', 'Redirect without Location.', response.status));
          }
          if (redirects >= options.maxRedirects) {
            return RA.err(safeFetchError('too_many_redirects', `More than ${options.maxRedirects} redirects.`));
          }
          let next: URL;
          try {
            next = new URL(location, target);
          } catch {
            return RA.err(safeFetchError('invalid_url', `Invalid redirect location: ${location}`));
          }
          if (next.origin !== target.origin) headers = withoutCredentials(headers);
          current = next.href;
          continue;
        }
        return await onResponse(response, target);
      }
    } catch (error) {
      if (timedOut) return RA.err(safeFetchError('timeout', `Timed out after ${options.timeoutMs} ms.`));
      return RA.err(safeFetchError('network', error instanceof Error ? error.message : String(error)));
    } finally {
      clearTimeout(timer);
    }
  };

  const fetchBytes = (
    url: string,
    options: SafeFetchOptions,
  ): RA<SafeFetchBytesResult, SafeFetchError> =>
    request(url, options, async (response, target) => {
      const contentType = response.headers.get('Content-Type') ?? undefined;
      const meta = {
        status: response.status,
        etag: response.headers.get('ETag'),
        lastModified: response.headers.get('Last-Modified'),
        finalUrl: target.href,
        ...(contentType === undefined ? {} : { contentType }),
      };
      if (response.status === 304) {
        await response.body?.cancel();
        return RA.ok(meta);
      }
      if (!response.ok) {
        await response.body?.cancel();
        return RA.err(safeFetchError('http_status', `Unexpected status ${response.status}.`, response.status));
      }
      if (options.acceptContentType !== undefined && !options.acceptContentType(contentType)) {
        await response.body?.cancel();
        return RA.err(
          safeFetchError('unsupported_content_type', `Unsupported content type: ${contentType ?? 'none'}.`),
        );
      }
      const bytes = await readBytes(response, options.maxBytes);
      return bytes instanceof Uint8Array ? RA.ok({ ...meta, bytes }) : RA.err(bytes);
    }, false);

  const fetchResponse = (
    url: string,
    options: SafeFetchOptions,
  ): RA<SafeFetchResponseResult, SafeFetchError> =>
    request(url, options, async (response, target) => {
      const bytes = await readBytes(response, options.maxBytes);
      return bytes instanceof Uint8Array
        ? RA.ok({
          status: response.status,
          statusText: response.statusText,
          headers: response.headers,
          bytes,
          finalUrl: target.href,
        })
        : RA.err(bytes);
    }, true);

  const fetchText = async (
    url: string,
    options: SafeFetchOptions,
  ): RA<SafeFetchResult, SafeFetchError> => {
    const fetched = await fetchBytes(url, options);
    if (!fetched.ok) return fetched;
    const { bytes, ...meta } = fetched.val;
    return RA.ok(bytes === undefined ? meta : { ...meta, body: decodeBody(bytes, meta.contentType) });
  };

  return { fetchText, fetchBytes, fetchResponse };
};
