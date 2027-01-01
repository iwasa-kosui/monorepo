import { HUBS } from 'virtual:hubs';

import { FAQ } from '../seo/faq.ts';
import type { HubLink } from '../seo/hubs.ts';
import { link } from './dads.ts';

const Links = ({ heading, links }: Readonly<{ heading: string; links: readonly HubLink[] }>) => (
  <section>
    <h2 className='text-std-16B-170'>{heading}</h2>
    <ul className='flex flex-wrap gap-x-4 gap-y-1'>
      {links.map((l) => (
        <li key={l.path}>
          <a className={link} href={l.path}>{l.label}（{l.count}）</a>
        </li>
      ))}
    </ul>
  </section>
);

export const FaqList = () => (
  <>
    {FAQ.map((f) => (
      <section key={f.question}>
        <h2 className='text-std-16B-170'>{f.question}</h2>
        <p>{f.answer}</p>
      </section>
    ))}
  </>
);

const details = 'open:basis-full';
const summary = `cursor-pointer ${link}`;
// PC ではフッターが一覧の下に固定されるので、開いても一覧が隠れきらない高さにして中で送る
const body = 'mt-2 space-y-3 text-std-16N-170 text-solid-gray-800 md:max-h-[40dvh] md:overflow-y-auto';

/** 都道府県別・種類別のページへのリンクと、よくある質問。検索エンジンが描いた後の画面からもたどれるように置く */
export const SiteLinks = () => (
  <>
    <details className={details}>
      <summary className={summary}>都道府県・種類の一覧</summary>
      <div className={body}>
        <Links heading='都道府県から探す' links={HUBS.prefectures} />
        <Links heading='施設の種類から探す' links={HUBS.categories} />
      </div>
    </details>
    <details className={details}>
      <summary className={summary}>よくある質問</summary>
      <div className={body}>
        <FaqList />
      </div>
    </details>
  </>
);
