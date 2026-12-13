import { describe, expect, it } from 'vitest';

import { withBeacon } from './beacon.ts';

const HTML = '<html><body><p>x</p></body></html>';

describe('withBeacon', () => {
  it('トークンが無ければ何も入れない', () => {
    expect(withBeacon(HTML, undefined)).toBe(HTML);
    expect(withBeacon(HTML, '')).toBe(HTML);
  });

  it('トークンがあれば </body> の前にビーコンを入れる', () => {
    const html = withBeacon(HTML, '0123456789abcdef0123456789abcdef');
    expect(html).toContain('static.cloudflareinsights.com/beacon.min.js');
    expect(html).toContain('"token": "0123456789abcdef0123456789abcdef"');
    expect(html.indexOf('beacon.min.js')).toBeLessThan(html.indexOf('</body>'));
  });

  it('形の合わないトークンは止める', () => {
    expect(() => withBeacon(HTML, '"><script>')).toThrow();
  });
});
