import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const sourceOf = (name: string): string => readFileSync(new URL(`./${name}`, import.meta.url), 'utf8');

const hint = '横にスクロールできます';

describe('図が領域の幅を超えるときの表示', () => {
  it('横にスクロールできることの表示は、図が領域の幅に収まるときは表示しない', () => {
    expect(sourceOf('figure.css')).toMatch(/\.cfig-scroll-hint \{\n\s+display: none;/);
  });

  it('シーケンスの図は、領域の幅に合わせて縮めず、横にスクロールできる間だけ、横にスクロールできることを表示する', () => {
    const figure = sourceOf('SequenceFigure.astro');
    expect(figure).toContain(hint);
    expect(figure).toContain('min-width: calc(var(--lanes) * var(--lane-min) + var(--fig-end));');
    expect(figure).toContain(
      [
        '.cfig.sequence[data-scroll="start"] .cfig-scroll-hint,',
        '.cfig.sequence[data-scroll="middle"] .cfig-scroll-hint,',
        '.cfig.sequence[data-scroll="end"] .cfig-scroll-hint {',
        '  display: block;',
      ].join('\n'),
    );
    expect(figure).not.toContain('.cfig.sequence[data-scroll="none"] .cfig-scroll-hint');
  });

  it('シーケンスの図のレーンの見出しは、単語の途中で折り返さない', () => {
    const head = /\n\.head \{[^}]+\}/.exec(sourceOf('SequenceFigure.astro'))?.[0] ?? '';
    expect(head).toContain('word-break: keep-all;');
  });

  it.each(['TableGrowthFigure.astro', 'MigrationCountFigure.astro'])(
    '%s は、図の幅の下限より領域が狭いときに、横にスクロールできることを表示する',
    (name) => {
      const source = sourceOf(name);
      const min = /min-width: ([\d.]+)rem;/.exec(source)?.[1];
      expect(min).toBeDefined();
      expect(source).toContain(`@container (width < ${min}rem) {\n  .cfig-scroll-hint {\n    display: block;`);
      expect(source).toContain(hint);
    },
  );
});
