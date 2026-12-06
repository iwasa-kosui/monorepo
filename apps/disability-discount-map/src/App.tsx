import { useCallback, useMemo, useState } from 'react';

import { countByGenre, matchesFilter, sortPlaces } from './domain/filter.ts';
import { Genre, type GenreId } from './domain/genre.ts';
import { type Origin, ORIGINS } from './domain/origin.ts';
import { Place } from './domain/place.ts';
import { Submission } from './domain/submission.ts';
import { reportSubmission } from './ui/api.ts';
import { type Bounds, type LatLon, MapView } from './ui/MapView.tsx';
import type { PopupActions } from './ui/popup.ts';
import { type SubmitDraft, SubmitForm } from './ui/SubmitForm.tsx';
import { usePlaces, useSubmissions } from './ui/useData.ts';

const formatDistance = (km: number): string => (km < 1 ? `${Math.round(km * 1000)}m` : `${km.toFixed(1)}km`);

const formatDate = (iso: string): string => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString('ja-JP', { dateStyle: 'medium', timeStyle: 'short' });
};

export const App = () => {
  const state = usePlaces();
  const subs = useSubmissions();
  const [origins, setOrigins] = useState<ReadonlySet<Origin>>(new Set(ORIGINS.map((o) => o.id)));
  const [picking, setPicking] = useState(false);
  const [draft, setDraft] = useState<SubmitDraft | undefined>(undefined);
  const [notice, setNotice] = useState<string | undefined>(undefined);
  const [genres, setGenres] = useState<ReadonlySet<GenreId>>(new Set());
  const [keyword, setKeyword] = useState('');
  const [freeOnly, setFreeOnly] = useState(false);
  const [inViewOnly, setInViewOnly] = useState(false);
  const [bounds, setBounds] = useState<Bounds | undefined>(undefined);
  const [selectedId, setSelectedId] = useState<string | undefined>(undefined);
  const [userLocation, setUserLocation] = useState<LatLon | undefined>(undefined);
  const [focus, setFocus] = useState<{ center: LatLon; zoom: number; seq: number } | undefined>(undefined);
  const [geoMessage, setGeoMessage] = useState<string | undefined>(undefined);

  const allPlaces = useMemo(
    () => [...(state.status === 'ready' ? state.data.places : []), ...subs.submissions.map(Submission.toPlace)],
    [state, subs.submissions],
  );

  // ジャンルの件数は、ジャンル以外の条件を当てた結果で数える
  const genreCounts = useMemo(
    () =>
      countByGenre(
        allPlaces.filter((p) =>
          matchesFilter(p, { genres: new Set(), keyword, freeOnly, origins, bounds: inViewOnly ? bounds : undefined })
        ),
      ),
    [allPlaces, keyword, freeOnly, origins, inViewOnly, bounds],
  );

  const mapPlaces = useMemo(
    () => allPlaces.filter((p) => matchesFilter(p, { genres, keyword, freeOnly, origins, bounds: undefined })),
    [allPlaces, genres, keyword, freeOnly, origins],
  );

  const listPlaces = useMemo(
    () =>
      sortPlaces(
        inViewOnly && bounds
          ? mapPlaces.filter((p) => matchesFilter(p, { genres, keyword, freeOnly, origins, bounds }))
          : mapPlaces,
        userLocation,
      ),
    [mapPlaces, inViewOnly, bounds, genres, keyword, freeOnly, origins, userLocation],
  );

  const toggleGenre = (id: GenreId) => {
    setGenres((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const locate = () => {
    if (!('geolocation' in navigator)) {
      setGeoMessage('この端末では現在地を使えません');
      return;
    }
    setGeoMessage('現在地を調べています…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const loc = { lat: pos.coords.latitude, lon: pos.coords.longitude };
        setUserLocation(loc);
        setFocus((prev) => ({ center: loc, zoom: 12, seq: (prev?.seq ?? 0) + 1 }));
        setGeoMessage('近い順に並べました');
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
          osmId: place.id,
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

  return (
    <div className='flex min-h-dvh flex-col bg-slate-50 text-slate-900 md:h-dvh'>
      <header className='border-b border-slate-200 bg-white px-4 py-3'>
        <h1 className='text-xl font-bold md:text-2xl'>
          <span aria-hidden='true'>♿</span> 障害者割引マップ
        </h1>
        <p className='mt-1 text-sm text-slate-700'>
          障害者割引・無料が使える場所を、ジャンルごとに地図で探せます。OpenStreetMap
          の情報、公式の割引制度、利用者の投稿をまとめています。
        </p>
      </header>

      <section aria-label='検索条件' className='space-y-3 border-b border-slate-200 bg-white px-4 py-3'>
        <div
          className='-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0'
          role='group'
          aria-label='ジャンル'
        >
          <button
            type='button'
            onClick={() => setGenres(new Set())}
            aria-pressed={genres.size === 0}
            className={`chip ${genres.size === 0 ? 'chip-on' : ''}`}
          >
            すべて
          </button>
          {Genre.all().map((g) => {
            const on = genres.has(g.id);
            const count = genreCounts.get(g.id) ?? 0;
            return (
              <button
                key={g.id}
                type='button'
                onClick={() => toggleGenre(g.id)}
                aria-pressed={on}
                className={`chip ${on ? 'chip-on' : ''} ${count === 0 && !on ? 'opacity-50' : ''}`}
                style={{ '--genre-color': g.color } as React.CSSProperties}
              >
                <span className='genre-dot' aria-hidden='true' />
                <span aria-hidden='true'>{g.emoji}</span>
                {g.label}
                <span className='text-xs opacity-80'>({count})</span>
              </button>
            );
          })}
        </div>
        <div className='flex flex-wrap items-center gap-x-4 gap-y-2'>
          <label className='flex grow items-center gap-2 sm:grow-0'>
            <span className='sr-only'>名前・住所で絞り込む</span>
            <input
              type='search'
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder='名前・住所で絞り込む（例: 京都）'
              className='w-full rounded-lg border border-slate-400 px-3 py-2 sm:w-72'
            />
          </label>
          <label className='flex items-center gap-2'>
            <input
              type='checkbox'
              checked={freeOnly}
              onChange={(e) => setFreeOnly(e.target.checked)}
              className='size-5'
            />
            無料のみ
          </label>
          <label className='flex items-center gap-2'>
            <input
              type='checkbox'
              checked={inViewOnly}
              onChange={(e) => setInViewOnly(e.target.checked)}
              className='size-5'
            />
            地図に映っている範囲だけ
          </label>
          <button
            type='button'
            onClick={locate}
            className='rounded-lg bg-blue-700 px-3 py-2 font-semibold text-white hover:bg-blue-800'
          >
            📍 現在地の近くを探す
          </button>
          {geoMessage && <span className='text-sm text-slate-700' role='status'>{geoMessage}</span>}
        </div>
        <div className='flex flex-wrap items-center gap-x-4 gap-y-2'>
          <fieldset className='flex flex-wrap items-center gap-x-4 gap-y-1'>
            <legend className='sr-only'>情報の出どころ</legend>
            {ORIGINS.map((o) => (
              <label key={o.id} className='flex items-center gap-2' title={o.description}>
                <input
                  type='checkbox'
                  checked={origins.has(o.id)}
                  onChange={() => toggleOrigin(o.id)}
                  className='size-5'
                />
                <span className={`origin-badge origin-${o.id}`}>{o.short}</span>
                {o.label}
              </label>
            ))}
          </fieldset>
          <button
            type='button'
            onClick={() => {
              setPicking((v) => !v);
              setNotice(undefined);
            }}
            disabled={!subs.available}
            title={subs.available ? undefined : '投稿機能は準備中です'}
            aria-pressed={picking}
            className='rounded-lg border-2 border-emerald-700 px-3 py-1.5 font-semibold text-emerald-800 hover:bg-emerald-50 disabled:opacity-50'
          >
            {picking ? '投稿をやめる' : '＋ 割引情報を投稿'}
          </button>
        </div>
        {picking && (
          <p className='rounded-lg bg-emerald-50 px-3 py-2 font-semibold text-emerald-900' role='status'>
            地図をクリック（タップ）して、投稿する場所を選んでください。既にある場所なら、そのピンを開いて「この場所の割引を投稿」からでも投稿できます。
          </p>
        )}
        {notice && <p className='rounded-lg bg-blue-50 px-3 py-2 text-blue-900' role='status'>{notice}</p>}
      </section>

      <main className='flex flex-1 flex-col-reverse md:min-h-0 md:flex-row'>
        <section
          aria-label='検索結果'
          className='flex flex-1 flex-col md:min-h-0 md:w-96 md:flex-none md:border-r md:border-slate-200'
        >
          <p className='border-b border-slate-200 bg-white px-4 py-2 text-sm' aria-live='polite'>
            {state.status === 'loading' && 'OpenStreetMap からデータを読み込んでいます…'}
            {state.status === 'error' && `データを読み込めませんでした（${state.message}）`}
            {state.status === 'ready' && (
              <>
                <strong className='text-base'>{listPlaces.length}</strong> 件
                <span className='ml-2 text-slate-600'>
                  （{state.fromSnapshot ? '保存データ' : 'データ取得'}: {formatDate(state.data.fetchedAt)}）
                </span>
              </>
            )}
          </p>
          <ul className='flex-1 md:min-h-0 md:overflow-y-auto'>
            {listPlaces.map((p) => {
              const info = Genre.info(p.genre);
              const selected = p.id === selectedId;
              return (
                <li key={p.id} className='border-b border-slate-200'>
                  <button
                    type='button'
                    onClick={() => setSelectedId(p.id)}
                    aria-current={selected}
                    className={`w-full px-4 py-3 text-left hover:bg-blue-50 ${selected ? 'bg-blue-100' : 'bg-white'}`}
                  >
                    <span className='flex items-center gap-2 text-xs text-slate-700'>
                      <span
                        className='genre-dot'
                        style={{ '--genre-color': info.color } as React.CSSProperties}
                        aria-hidden='true'
                      />
                      {info.emoji} {info.label}
                      {userLocation && (
                        <span className='ml-auto'>{formatDistance(Place.distanceKm(userLocation, p))}</span>
                      )}
                    </span>
                    <span className={`mt-1 block font-semibold ${p.hasName ? '' : 'text-slate-600'}`}>{p.name}</span>
                    <span className='mt-1 flex flex-wrap gap-1'>
                      {p.discounts.map((d) => (
                        <span
                          key={`${d.origin}-${d.target}-${d.source}`}
                          className={`rounded px-2 py-0.5 text-sm font-semibold ${
                            d.free ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-100 text-amber-900'
                          }`}
                        >
                          <span className={`origin-badge origin-${d.origin}`}>
                            {ORIGINS.find((o) => o.id === d.origin)?.short}
                          </span>{' '}
                          {d.target === 'disabled' ? '障害者' : '介助者'} {d.label}
                        </span>
                      ))}
                      {p.regularCharge && (
                        <span className='px-1 py-0.5 text-sm text-slate-600'>通常 {p.regularCharge}</span>
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
            {state.status === 'ready' && listPlaces.length === 0 && (
              <li className='px-4 py-6 text-sm text-slate-700'>
                条件に合う場所がありません。条件をゆるめるか、地図を動かしてみてください。
              </li>
            )}
          </ul>
        </section>
        <div className='sticky top-0 z-0 h-[50dvh] md:static md:h-auto md:flex-1'>
          <MapView
            places={mapPlaces}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onBoundsChange={onBoundsChange}
            focus={focus}
            userLocation={userLocation}
            popupActions={popupActions}
            onPick={picking ? onPick : undefined}
          />
        </div>
      </main>

      {draft && (
        <SubmitForm
          key={`${draft.lat},${draft.lon},${draft.osmId ?? ''}`}
          draft={draft}
          onClose={() => setDraft(undefined)}
          onSubmitted={() => {
            setDraft(undefined);
            setNotice('投稿しました。ありがとうございます！ 地図に「投稿・未確認」として載りました。');
            subs.reload();
          }}
        />
      )}

      <footer className='border-t border-slate-200 bg-white px-4 py-2 text-xs leading-relaxed text-slate-700'>
        「OSM」は OpenStreetMap
        の有志の登録、「制度」は公式の割引ルールを施設に当てはめたもの、「投稿・未確認」はこのサイトの利用者の投稿です。どれも古い・不足している場合があります。お出かけ前に施設へご確認ください。
        知っている割引があれば、OpenStreetMap で <code>charge:disabled</code>（例: <code>0 JPY</code>）や{' '}
        <code>fee:disabled=no</code> を登録すると、ここに表示されます（反映は最大 6 時間後）。 地図データ ©{' '}
        <a
          className='underline'
          href='https://www.openstreetmap.org/copyright'
          target='_blank'
          rel='noopener noreferrer'
        >
          OpenStreetMap contributors
        </a>
      </footer>
    </div>
  );
};
