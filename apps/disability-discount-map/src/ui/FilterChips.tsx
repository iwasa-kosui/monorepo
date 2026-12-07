import { Category, type CategoryId } from '../domain/category.ts';
import { Condition, type ConditionId } from '../domain/condition.ts';
import type { Prefecture } from '../domain/prefecture.ts';

type Props = Readonly<{
  conditions: ReadonlySet<ConditionId>;
  onToggleCondition: (id: ConditionId) => void;
  /** 出す条件。住民限定の場所が 1 つも無いときは「住民以外も対象」を出さない、など */
  available: readonly ConditionId[];
  categories: ReadonlySet<CategoryId>;
  onRemoveCategory: (id: CategoryId) => void;
  /** すべての条件を選べる画面を開く。count は今かかっている条件の数 */
  onOpenFilters: () => void;
  filterCount: number;
  prefecture: Prefecture | undefined;
  onClearPrefecture: () => void;
}>;

const chip = (pressed: boolean) =>
  `inline-flex min-h-10 shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-3 py-1 text-dns-14N-130 focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-black focus-visible:ring-2 focus-visible:ring-yellow-300 ${
    pressed
      ? 'border-key-900 bg-key-50 font-bold text-key-900'
      : 'border-solid-gray-420 bg-white text-solid-gray-800 hover:bg-solid-gray-50'
  }`;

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
 * よく使う条件だけを横 1 列に並べる。すべての条件は「絞り込み」から開く画面で選ぶ。
 * 選んである都道府県と種類は、ここに外せるチップとして出す
 */
export const FilterChips = (
  {
    conditions,
    onToggleCondition,
    available,
    categories,
    onRemoveCategory,
    onOpenFilters,
    filterCount,
    prefecture,
    onClearPrefecture,
  }: Props,
) => (
  <div
    role='group'
    aria-label='地域と割引の条件'
    className='flex gap-2 overflow-x-auto px-4 pb-2 pt-1 [scrollbar-width:none] md:px-6'
  >
    <button
      type='button'
      aria-haspopup='dialog'
      onClick={onOpenFilters}
      className={chip(filterCount > 0)}
    >
      <svg aria-hidden='true' viewBox='0 0 24 24' className='size-4 fill-current'>
        <path d='M3 6h10v2H3zm14 0h4v2h-4zm-2-2h2v6h-2zM3 16h4v2H3zm8 0h10v2H11zm-4-2h2v6H7z' />
      </svg>
      絞り込み{filterCount > 0 && <span aria-label={`${filterCount}件の条件`}>（{filterCount}）</span>}
    </button>
    {prefecture !== undefined && (
      <button
        type='button'
        onClick={onClearPrefecture}
        aria-label={`${prefecture}の絞り込みを外す`}
        className={chip(true)}
      >
        {prefecture}
        <Close />
      </button>
    )}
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
  </div>
);
