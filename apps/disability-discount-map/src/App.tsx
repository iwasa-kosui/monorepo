import { useCallback, useEffect, useId, useMemo, useState } from 'react';

import type { Discount } from './domain/discount.ts';
import { countByGenre, matchesFilter, sortPlaces } from './domain/filter.ts';
import { Genre, type GenreId } from './domain/genre.ts';
import { type Origin, ORIGINS } from './domain/origin.ts';
import { Place } from './domain/place.ts';
import { Submission } from './domain/submission.ts';
import { summarize } from './domain/summary.ts';
import { reportSubmission } from './ui/api.ts';
import { button, checkbox, input, label, link } from './ui/dads.ts';
import { GenreIcon } from './ui/GenreIcon.tsx';
import { type Bounds, type LatLon, MapView } from './ui/MapView.tsx';
import { OriginChip } from './ui/OriginChip.tsx';
import type { PopupActions } from './ui/popup.ts';
import { type SubmitDraft, SubmitForm } from './ui/SubmitForm.tsx';
import { usePlaces, useSubmissions } from './ui/useData.ts';

const formatDistance = (km: number): string => (km < 1 ? `${Math.round(km * 1000)}m` : `${km.toFixed(1)}km`);

const formatDate = (iso: string): string => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('ja-JP', { dateStyle: 'long' });
};

const DiscountText = ({ who, discount }: Readonly<{ who: string; discount: Discount | undefined }>) =>
  discount
    ? (
      <span>
        {who} <strong className={discount.free ? 'text-green-900' : 'text-solid-gray-900'}>{discount.label}</strong>
      </span>
    )
    : null;

export const App = () => {
  const ids = { keyword: useId(), list: useId(), map: useId() };
  const state = usePlaces();
  const subs = useSubmissions();
  const [genres, setGenres] = useState<ReadonlySet<GenreId>>(new Set());
  const [keyword, setKeyword] = useState('');
  const [freeOnly, setFreeOnly] = useState(false);
  const [origins, setOrigins] = useState<ReadonlySet<Origin>>(new Set(ORIGINS.map((o) => o.id)));
  const [bounds, setBounds] = useState<Bounds | undefined>(undefined);
  const [selectedId, setSelectedId] = useState<string | undefined>(undefined);
  const [userLocation, setUserLocation] = useState<LatLon | undefined>(undefined);
  const [focus, setFocus] = useState<{ center: LatLon; zoom: number; seq: number } | undefined>(undefined);
  const [fit, setFit] = useState<{ bounds: Bounds; seq: number } | undefined>(undefined);
  const [geoMessage, setGeoMessage] = useState<string | undefined>(undefined);
  const [picking, setPicking] = useState(false);
  const [mapFull, setMapFull] = useState(false);

  // 全画面の地図は Esc で閉じる
  useEffect(() => {
    if (!mapFull) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) setMapFull(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [mapFull]);
  const [draft, setDraft] = useState<SubmitDraft | undefined>(undefined);
  const [notice, setNotice] = useState<string | undefined>(undefined);

  const allPlaces = useMemo(
    () => [...(state.status === 'ready' ? state.data.places : []), ...subs.submissions.map(Submission.toPlace)],
    [state, subs.submissions],
  );

  const toggleGenre = (id: GenreId) =>
    setGenres((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  // ジャンルの件数は、ジャンル以外の条件を当てた結果で数える
  const genreCounts = useMemo(
    () =>
      countByGenre(
        allPlaces.filter((p) => matchesFilter(p, { genres: new Set(), keyword, freeOnly, origins, bounds })),
      ),
    [allPlaces, keyword, freeOnly, origins, bounds],
  );

  const mapPlaces = useMemo(
    () => allPlaces.filter((p) => matchesFilter(p, { genres, keyword, freeOnly, origins, bounds: undefined })),
    [allPlaces, genres, keyword, freeOnly, origins],
  );

  // 一覧と検索は、地図に映っている範囲だけにする（全国分を並べると重く、探しにくいため）
  const listPlaces = useMemo(
    () =>
      sortPlaces(
        bounds ? mapPlaces.filter((p) => matchesFilter(p, { genres, keyword, freeOnly, origins, bounds })) : mapPlaces,
        userLocation,
      ),
    [mapPlaces, bounds, genres, keyword, freeOnly, origins, userLocation],
  );

  // 条件に合うのに地図の外にある件数。キーワードで探したときや、範囲内に 1 件も無いときに案内する
  const outsideCount = mapPlaces.length - listPlaces.length;
  const showOutside = state.status === 'ready' && outsideCount > 0
    && (keyword.trim() !== '' || listPlaces.length === 0);
  const fitToMatches = () => {
    if (mapPlaces.length === 0) return;
    const lats = mapPlaces.map((p) => p.lat);
    const lons = mapPlaces.map((p) => p.lon);
    setFit((prev) => ({
      bounds: { south: Math.min(...lats), west: Math.min(...lons), north: Math.max(...lats), east: Math.max(...lons) },
      seq: (prev?.seq ?? 0) + 1,
    }));
  };

  const locate = () => {
    if (!('geolocation' in navigator)) {
      setGeoMessage('この端末では現在地を使えません');
      return;
    }
    setGeoMessage('現在地を調べています');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const loc = { lat: pos.coords.latitude, lon: pos.coords.longitude };
        setUserLocation(loc);
        setFocus((prev) => ({ center: loc, zoom: 12, seq: (prev?.seq ?? 0) + 1 }));
        setGeoMessage('現在地から近い順に並べました');
      },
      () => setGeoMessage('現在地を取得できませんでした'),
      { enableHighAccuracy: false, timeout: 10_000 },
    );
  };

  const onBoundsChange = useCallback((b: Bounds) => setBounds(b), []);

  const toggleOrigin = (id: Origin) => {
    setOrigins((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const popupActions: PopupActions = useMemo(
    () => ({
      canPost: subs.available,
      onPostHere: (place) =>
        setDraft({
          lat: place.lat,
          lon: place.lon,
          name: place.hasName ? place.name : '',
          genre: place.genre,
          osmId: Place.osmId(place),
        }),
      onReport: async (place) => {
        await reportSubmission(place.id.slice('submission/'.length));
        subs.reload();
      },
    }),
    [subs],
  );

  const onPick = useCallback((at: LatLon) => {
    setPicking(false);
    setDraft({ lat: at.lat, lon: at.lon, name: '', genre: 'other', osmId: undefined });
  }, []);

  const activeFilterCount = Number(freeOnly) + (ORIGINS.length - origins.size);

  return (
    <div className='flex h-dvh flex-col bg-white font-sans text-solid-gray-800'>
      <a
        href={`#${ids.list}`}
        className='sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-[1000] focus:rounded-4 focus:bg-yellow-300 focus:px-3 focus:py-2 focus:outline-4 focus:outline-black'
      >
        検索結果の一覧へ移動
      </a>
      <a
        href={`#${ids.map}`}
        className='sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-[1000] focus:rounded-4 focus:bg-yellow-300 focus:px-3 focus:py-2 focus:outline-4 focus:outline-black'
      >
        地図へ移動
      </a>
      <header
        inert={mapFull}
        className='flex items-center justify-between gap-4 border-b border-solid-gray-420 px-4 py-3 md:px-6'
      >
        <div>
          <h1 className='text-std-20B-150 text-solid-gray-900'>障害者割引マップ</h1>
          <p className='hidden text-dns-14N-130 text-solid-gray-700 sm:block'>
            障害者手帳で割引・無料になる場所の地図
          </p>
        </div>
        <button
          type='button'
          onClick={() => {
            setPicking((v) => !v);
            setNotice(undefined);
          }}
          disabled={!subs.available}
          aria-pressed={picking}
          className={`${button.outline} ${button.sm} shrink-0`}
        >
          割引情報を投稿
        </button>
      </header>

      <div className='flex min-h-0 flex-1 flex-col md:flex-row'>
        <aside
          inert={mapFull}
          aria-label='検索'
          className='flex min-h-0 flex-1 flex-col overflow-y-auto bg-white md:order-1 md:w-[26rem] md:flex-none md:overflow-visible md:border-r md:border-solid-gray-420'
        >
          <form
            role='search'
            onSubmit={(e) => e.preventDefault()}
            className='space-y-4 border-b border-solid-gray-420 px-4 py-4 md:px-6 md:py-5'
          >
            <div className='space-y-2'>
              <label htmlFor={ids.keyword} className={label}>施設名・地名</label>
              <input
                id={ids.keyword}
                type='search'
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder='例: 立川、美術館、上野'
                className={input}
              />
            </div>
            <fieldset className='space-y-2'>
              <legend className={`${label} flex w-full items-baseline justify-between gap-2`}>
                <span>
                  ジャンル<span className='text-dns-14N-130 text-solid-gray-700'>（いくつでも選べます）</span>
                </span>
              </legend>
              <div className='flex flex-wrap gap-2'>
                {Genre.all().map((g) => {
                  const checked = genres.has(g.id);
                  return (
                    <label key={g.id} className='relative'>
                      <input
                        type='checkbox'
                        checked={checked}
                        onChange={() => toggleGenre(g.id)}
                        className='peer sr-only'
                      />
                      <span
                        className={`flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border py-1 pr-3 pl-1.5 text-dns-16N-130 peer-focus-visible:outline peer-focus-visible:outline-4 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-black peer-focus-visible:ring-2 peer-focus-visible:ring-yellow-300 ${
                          checked
                            ? 'border-key-900 bg-key-50 font-bold text-key-900'
                            : 'border-solid-gray-420 bg-white text-solid-gray-800 hover:bg-solid-gray-50'
                        }`}
                      >
                        <GenreIcon genre={g.id} />
                        {g.label}
                        {/* 読み込みが終わるまでは件数を出さない（「0件」と誤解されるため） */}
                        {state.status === 'ready' && (
                          <span className='text-dns-14N-130'>{genreCounts.get(g.id) ?? 0}</span>
                        )}
                        {checked && (
                          <svg aria-hidden='true' viewBox='0 0 24 24' className='size-4 fill-current'>
                            <path d='M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z' />
                          </svg>
                        )}
                      </span>
                    </label>
                  );
                })}
              </div>
              {genres.size > 0 && (
                <button
                  type='button'
                  onClick={() => setGenres(new Set())}
                  className={`${button.text} ${button.sm}`}
                >
                  ジャンルの選択を解除（{genres.size}件を選択中）
                </button>
              )}
            </fieldset>
            <div className='relative'>
              <details className='group'>
                <summary className='inline-flex min-h-11 cursor-pointer list-none items-center gap-1 rounded-4 text-std-16B-170 text-key-900 underline underline-offset-[calc(3/16*1rem)] hover:decoration-[calc(3/16*1rem)] focus-visible:bg-yellow-300 focus-visible:outline focus-visible:outline-4 focus-visible:outline-black [&::-webkit-details-marker]:hidden'>
                  <svg
                    aria-hidden='true'
                    viewBox='0 0 24 24'
                    className='size-5 shrink-0 transition-transform group-open:rotate-180'
                  >
                    <path fill='currentColor' d='M12 17.1 3 8l1-1 8 8 8-8 1 1z' />
                  </svg>
                  詳しい条件{activeFilterCount > 0 && (
                    <span className='text-dns-14N-130'>（{activeFilterCount}件を指定中）</span>
                  )}
                </summary>
                <div className='mt-2 space-y-1 pl-1'>
                  <label className='flex items-center gap-3 py-1 text-std-16N-170'>
                    <input
                      type='checkbox'
                      checked={freeOnly}
                      onChange={(e) => setFreeOnly(e.target.checked)}
                      className={checkbox}
                    />
                    無料の場所だけ
                  </label>
                  <fieldset className='pt-2'>
                    <legend className='text-std-16B-170'>情報源</legend>
                    {ORIGINS.map((o) => (
                      <label key={o.id} className='flex items-start gap-3 py-1'>
                        <input
                          type='checkbox'
                          checked={origins.has(o.id)}
                          onChange={() => toggleOrigin(o.id)}
                          className={`${checkbox} mt-0.5`}
                        />
                        <span>
                          <span className='block text-std-16N-170'>{o.label}</span>
                          <span className='block text-dns-14N-130 text-solid-gray-700'>{o.description}</span>
                        </span>
                      </label>
                    ))}
                  </fieldset>
                </div>
              </details>
              <button type='button' onClick={locate} className={`${button.text} ${button.sm} absolute right-0 top-1`}>
                現在地から探す
              </button>
            </div>
            {geoMessage && <p role='status' className='text-dns-14N-130 text-solid-gray-700'>{geoMessage}</p>}
          </form>

          {notice && (
            <div
              role='status'
              className='mx-4 mt-4 rounded-8 border border-success-2 bg-green-50 px-4 py-3 text-std-16N-170 md:mx-6'
            >
              {notice}
            </div>
          )}

          <p className='px-4 pb-2 pt-4 text-dns-16N-130 md:px-6' aria-live='polite'>
            {state.status === 'loading' && 'データを読み込んでいます'}
            {state.status === 'error' && `データを読み込めませんでした（${state.message}）`}
            {state.status === 'ready' && (
              <>
                地図の範囲に<strong className='text-std-17B-170'>{listPlaces.length}</strong>件
              </>
            )}
          </p>
          {showOutside && (
            <div className='px-4 pb-3 md:px-6'>
              <button type='button' onClick={fitToMatches} className={`${button.outline} ${button.sm}`}>
                地図の外にも{outsideCount}件あります。地図を広げて表示
              </button>
            </div>
          )}

          <ul
            id={ids.list}
            tabIndex={-1}
            className='flex-1 border-t border-solid-gray-200 md:min-h-0 md:overflow-y-auto'
          >
            {listPlaces.map((p) => {
              const s = summarize(p);
              const selected = p.id === selectedId;
              return (
                <li key={p.id} className='border-b border-solid-gray-200'>
                  <button
                    type='button'
                    onClick={() => setSelectedId(p.id)}
                    aria-current={selected}
                    className={`block w-full border-l-4 px-4 py-3 text-left hover:bg-solid-gray-50 md:px-6 ${
                      selected ? 'border-key-900 bg-key-50' : 'border-transparent'
                    } focus-visible:outline focus-visible:outline-4 focus-visible:-outline-offset-4 focus-visible:outline-black`}
                  >
                    <span className='flex items-baseline justify-between gap-2 text-dns-14N-130 text-solid-gray-700'>
                      <span className='flex items-center gap-1.5'>
                        <GenreIcon genre={p.genre} />
                        {Genre.info(p.genre).label}
                      </span>
                      {userLocation && <span>{formatDistance(Place.distanceKm(userLocation, p))}</span>}
                    </span>
                    <span className='mt-1 block text-std-17B-170 text-solid-gray-900'>{p.name}</span>
                    {p.area && (
                      <span className='block text-dns-14N-130 text-solid-gray-700'>{Place.areaLabel(p.area)}</span>
                    )}
                    <span className='flex flex-wrap gap-x-3 text-std-16N-170'>
                      <DiscountText who='本人' discount={s.disabled} />
                      <DiscountText who='介助者' discount={s.assistant} />
                    </span>
                    <span className='mt-1 flex flex-wrap items-center gap-x-3 gap-y-1'>
                      <OriginChip origin={s.origin} />
                      {p.regularCharge && (
                        <span className='text-dns-14N-130 text-solid-gray-700'>通常料金 {p.regularCharge}</span>
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
            {state.status === 'ready' && listPlaces.length === 0 && (
              <li className='px-4 py-6 text-std-16N-170 md:px-6'>
                条件に合う場所がありません。条件をゆるめるか、地図を動かしてください。
              </li>
            )}
          </ul>

          <footer className='space-y-2 border-t border-solid-gray-420 px-4 py-3 text-dns-14N-130 text-solid-gray-700 md:px-6'>
            <details>
              <summary className={`cursor-pointer ${link}`}>このサイトについて</summary>
              <div className='mt-2 space-y-2 text-std-16N-170 text-solid-gray-800'>
                <p>
                  OpenStreetMap に登録された料金、公式に案内されている割引制度、利用者の投稿をまとめています。
                  情報は古い・不足している場合があります。お出かけ前に施設へご確認ください。
                </p>
                <p>
                  知っている割引があれば、このサイトで投稿するか、OpenStreetMap に <code>charge:disabled</code> や{' '}
                  <code>fee:disabled=no</code> を登録してください。
                </p>
                {state.status === 'ready' && (
                  <p className='text-dns-14N-130 text-solid-gray-700'>
                    データ取得日: {formatDate(state.data.fetchedAt)}
                    {state.fromSnapshot && '（保存データ）'}
                  </p>
                )}
              </div>
            </details>
            <p>
              地図データ ©{' '}
              <a
                className={link}
                href='https://www.openstreetmap.org/copyright'
                target='_blank'
                rel='noopener noreferrer'
              >
                OpenStreetMap contributors
              </a>
            </p>
          </footer>
        </aside>
        {/* Tab の順番は ヘッダー → 検索 → 一覧 → 地図 にしたいので、地図は DOM では最後に置き、スマホでは見た目だけ上に出す。スマホでは地図の高さを固定し、検索と一覧だけを下でスクロールさせる */}
        <div
          id={ids.map}
          tabIndex={-1}
          className={mapFull
            ? 'fixed inset-0 z-[1100] bg-white'
            : 'relative order-first h-[40dvh] shrink-0 border-b border-solid-gray-420 md:order-2 md:h-auto md:flex-1 md:border-b-0'}
        >
          <MapView
            places={mapPlaces}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onBoundsChange={onBoundsChange}
            focus={focus}
            fit={fit}
            userLocation={userLocation}
            popupActions={popupActions}
            onPick={picking ? onPick : undefined}
          />
          <button
            type='button'
            aria-pressed={mapFull}
            onClick={() => setMapFull((v) => !v)}
            className={`${button.outline} ${button.sm} absolute right-3 top-3 z-[600] shadow-1`}
          >
            <svg aria-hidden='true' viewBox='0 0 24 24' width='20' height='20' fill='currentColor'>
              <path
                d={mapFull
                  ? 'M8 3v5H3v2h7V3zm8 0h-2v7h7V8h-5zM3 14v2h5v5h2v-7zm11 0v7h2v-5h5v-2z'
                  : 'M3 3v7h2V5h5V3zm11 0v2h5v5h2V3zM3 14v7h7v-2H5v-5zm16 0v5h-5v2h7v-7z'}
              />
            </svg>
            {mapFull ? '元に戻す' : '全画面'}
          </button>
          {picking && (
            <div
              role='status'
              className='absolute inset-x-3 top-16 z-[500] flex items-center justify-between gap-3 rounded-8 border border-key-900 bg-white px-4 py-3 shadow-2'
            >
              <span className='text-std-16N-170'>地図をクリックして、投稿する場所を選んでください</span>
              <button
                type='button'
                onClick={() => setPicking(false)}
                className={`${button.text} ${button.sm} shrink-0`}
              >
                やめる
              </button>
            </div>
          )}
        </div>
      </div>

      {draft && (
        <SubmitForm
          key={`${draft.lat},${draft.lon},${draft.osmId ?? ''}`}
          draft={draft}
          onClose={() => setDraft(undefined)}
          onSubmitted={() => {
            setDraft(undefined);
            setNotice('投稿しました。地図に「利用者の投稿」として表示しています。');
            subs.reload();
          }}
        />
      )}
    </div>
  );
};
