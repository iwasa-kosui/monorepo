import { Category, type CategoryId } from '../domain/category.ts';
import { Condition, type ConditionId } from '../domain/condition.ts';
import { Prefecture } from '../domain/prefecture.ts';

type Props = Readonly<{
  conditions: ReadonlySet<ConditionId>;
  onToggleCondition: (id: ConditionId) => void;
  /** 出す条件。住民限定の場所が 1 つも無いときは「住民以外も対象」を出さない、など */
  available: readonly ConditionId[];
  categories: ReadonlySet<CategoryId>;
  onRemoveCategory: (id: CategoryId) => void;
  /** 最初は外してあるものを出すかどうか（チェーン店・駐車場） */
  extras: readonly Readonly<{ id: string; label: string; pressed: boolean; disabled: boolean; onToggle: () => void }>[];
  prefecture: Prefecture | undefined;
  /** ほかの条件に合う場所の、都道府県ごとの数。1 件も無い県は選択肢に出さない */
  prefectureCounts: ReadonlyMap<Prefecture, number>;
  onPrefecture: (prefecture: Prefecture | undefined) => void;
}>;

const chip = (pressed: boolean) =>
  `inline-flex min-h-11 shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-3 py-1 text-dns-16N-130 focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-black focus-visible:ring-2 focus-visible:ring-yellow-300 ${
    pressed
      ? 'border-key-900 bg-key-50 font-bold text-key-900'
      : 'border-solid-gray-420 bg-white text-solid-gray-800 hover:bg-solid-gray-50'
  }`;

const SELECT_ARROW =
  `bg-[url("data:image/svg+xml,%3Csvg%20xmlns='http://www.w3.org/2000/svg'%20viewBox='0%200%2024%2024'%3E%3Cpath%20fill='%231a1a1a'%20d='M12%2017.1%203%208l1-1%208%208%208-8%201%201z'/%3E%3C/svg%3E")] bg-no-repeat bg-[length:0.875rem_0.875rem] bg-[position:right_0.75rem_center] forced-colors:appearance-auto forced-colors:bg-none`;

const Check = () => (
  <svg aria-hidden='true' viewBox='0 0 24 24' className='size-4 fill-current'>
    <path d='M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z' />
  </svg>
);

const Close = () => (
  <svg aria-hidden='true' viewBox='0 0 24 24' className='size-4 fill-current'>
    <path d='M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z' />
  </svg>
);

/**
 * 割引の条件の絞り込み。押すたびに切り替わるチップを横 1 列に並べる。
 * 検索の候補から選んだカテゴリも、ここに外せるチップとして出す
 */
export const FilterChips = (
  {
    conditions,
    onToggleCondition,
    available,
    categories,
    onRemoveCategory,
    extras,
    prefecture,
    prefectureCounts,
    onPrefecture,
  }: Props,
) => (
  <div
    role='group'
    aria-label='地域と割引の条件'
    className='flex gap-2 overflow-x-auto px-4 py-1.5 [scrollbar-width:none] md:px-6'
  >
    {/* 見た目はチップ、中身はネイティブの選択肢（スマホでは端末の選択画面が出る） */}
    <select
      aria-label='都道府県'
      value={prefecture ?? ''}
      onChange={(e) => onPrefecture(Prefecture.is(e.target.value) ? e.target.value : undefined)}
      className={`${chip(prefecture !== undefined)} ${SELECT_ARROW} cursor-pointer appearance-none pr-8`}
    >
      <option value=''>都道府県</option>
      {Prefecture.all.filter((p) => p === prefecture || (prefectureCounts.get(p) ?? 0) > 0).map((p) => (
        <option key={p} value={p}>{p}（{prefectureCounts.get(p) ?? 0}）</option>
      ))}
    </select>
    {Category.all().filter((c) => categories.has(c.id)).map((c) => (
      <button
        key={c.id}
        type='button'
        onClick={() => onRemoveCategory(c.id)}
        aria-label={`${c.label}の絞り込みを外す`}
        className={chip(true)}
      >
        {c.label}
        <Close />
      </button>
    ))}
    {available.map((id) => {
      const info = Condition.info(id);
      const pressed = conditions.has(id);
      return (
        <button
          key={id}
          type='button'
          aria-pressed={pressed}
          title={info.description}
          onClick={() => onToggleCondition(id)}
          className={chip(pressed)}
        >
          {pressed && <Check />}
          {info.label}
        </button>
      );
    })}
    {extras.map((e) => (
      <button
        key={e.id}
        type='button'
        aria-pressed={e.pressed}
        // ジャンルや種類、キーワードで探している間は、いつも出しているので切り替えられない
        disabled={e.disabled}
        onClick={e.onToggle}
        className={`${chip(e.pressed)} disabled:opacity-60`}
      >
        {e.pressed && <Check />}
        {e.label}
      </button>
    ))}
  </div>
);
