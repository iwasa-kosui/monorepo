import { type CSSProperties, type ReactNode, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';

import { type AnalyticsEvent, normalizeKeyword } from './analytics/event.ts';
import { Category, type CategoryId } from './domain/category.ts';
import { Condition, type ConditionId } from './domain/condition.ts';
import type { Discount } from './domain/discount.ts';
import {
  countByCategory,
  countByGenre,
  countByPrefecture,
  matchesFilter,
  type PlaceFilter,
  sortPlaces,
} from './domain/filter.ts';
import { Genre, type GenreId } from './domain/genre.ts';
import { Place } from './domain/place.ts';
import type { Prefecture } from './domain/prefecture.ts';
import { placesBounds, suggest, type Suggestion } from './domain/search.ts';
import { Submission } from './domain/submission.ts';
import { summarize } from './domain/summary.ts';
import { reportSubmission } from './ui/api.ts';
import { button, focusRing, link } from './ui/dads.ts';
import { FilterChips } from './ui/FilterChips.tsx';
import { FilterDialog } from './ui/FilterDialog.tsx';
import { GenreChips } from './ui/GenreChips.tsx';
import { GenreIcon } from './ui/GenreIcon.tsx';
import { InstallBanner } from './ui/InstallBanner.tsx';
import { type Bounds, type LatLon, MapView } from './ui/MapView.tsx';
import { PlaceSheet } from './ui/PlaceSheet.tsx';
import type { PopupActions } from './ui/popup.ts';
import { SearchBar } from './ui/SearchBar.tsx';
import { searchFromUrl, syncSearchUrl } from './ui/searchUrl.ts';
import { placeIdFromUrl, syncPlaceUrl } from './ui/share.ts';
import { cycle } from './ui/sheet.ts';
import { SubmissionChip } from './ui/SubmissionChip.tsx';
import { type SubmitDraft, SubmitForm } from './ui/SubmitForm.tsx';
import { track } from './ui/track.ts';
import { useBottomSheet, useIsNarrow, useOverlayBottom } from './ui/useBottomSheet.ts';
import { usePlaces, useSubmissions } from './ui/useData.ts';
import { useInstallPrompt } from './ui/useInstallPrompt.ts';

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

/** 一覧と詳細に出す、その場所の種類。カテゴリが分かればそれを、無ければジャンルを出す */
const placeKind = (place: Place): string => {
  const category = Category.of(place);
  return category === undefined ? Genre.info(place.genre).label : Category.info(category).label;
};

/** 一覧に一度に出す件数 */
const LIST_PAGE = 50;

const toggled = <T,>(set: ReadonlySet<T>, id: T): Set<T> => {
  const next = new Set(set);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return next;
};

export const App = () => {
  const ids = { keyword: useId(), list: useId(), map: useId() };
  const [filtersOpen, setFiltersOpen] = useState(false);
  const state = usePlaces();
  const subs = useSubmissions();
  // 条件を付けた URL（?q=…&genre=…）で開いたら、その条件から始める
  const [initial] = useState(() => searchFromUrl(window.location.href));
  const [genres, setGenres] = useState<ReadonlySet<GenreId>>(initial.genres);
  const [categories, setCategories] = useState<ReadonlySet<CategoryId>>(initial.categories);
  const [keyword, setKeyword] = useState(initial.keyword);
  const [conditions, setConditions] = useState<ReadonlySet<ConditionId>>(initial.conditions);
  const [prefecture, setPrefecture] = useState<Prefecture | undefined>(initial.prefecture);
  const [showChains, setShowChains] = useState(initial.showChains);
  const [showParking, setShowParking] = useState(initial.showParking);
  const [bounds, setBounds] = useState<Bounds | undefined>(undefined);
  const [selectedId, setSelectedId] = useState<string | undefined>(undefined);
  const [userLocation, setUserLocation] = useState<LatLon | undefined>(undefined);
  const [focus, setFocus] = useState<{ center: LatLon; zoom: number; seq: number } | undefined>(undefined);
  const [fit, setFit] = useState<{ bounds: Bounds; seq: number } | undefined>(undefined);
  const [geoMessage, setGeoMessage] = useState<string | undefined>(undefined);
  const [picking, setPicking] = useState(false);
  const [mapFull, setMapFull] = useState(false);
  const narrow = useIsNarrow();
  // 地図の上に浮かぶ部品（スマホは検索バー、PC はジャンル）。場所を見せるときはこの下に寄せる
  const [searchRef, searchBottom] = useOverlayBottom<HTMLFormElement>(narrow);
  const [chipsRef, chipsBottom] = useOverlayBottom<HTMLFieldSetElement>(narrow);
  // スマホではジャンルも検索バーの下に浮かせるので、どちらの画面でもジャンルの下端までが隠れる
  const mapTopInset = Math.max(searchBottom, chipsBottom);
  // スマホで一覧を広げきっても、検索バーは隠さない
  const sheet = useBottomSheet(narrow, narrow ? mapTopInset + 4 : 0);
  const { setSnap } = sheet;
  // スマホで地図を見せたい操作のあとは、一覧を下げて地図を広くする
  const showMap = useCallback(() => {
    if (narrow) setSnap('peek');
  }, [narrow, setSnap]);
  const showList = () => {
    if (narrow) setSnap('full');
  };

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
  const selectedPlace = useMemo(
    () => (selectedId ? allPlaces.find((p) => p.id === selectedId) : undefined),
    [allPlaces, selectedId],
  );
  const detailOpen = narrow && selectedPlace !== undefined;
  // 場所を開いて中身を見たら、役に立ったと分かったところで「ホーム画面に追加」を勧める
  const [engaged, setEngaged] = useState(false);
  useEffect(() => {
    if (selectedId !== undefined) setEngaged(true);
  }, [selectedId]);
  const install = useInstallPrompt(engaged);
  const closeDetail = useCallback(() => setSelectedId(undefined), []);

  // 利用の計測（誰の操作かは送らない）。開かれた場所と、そこから公式サイトや電話へ進んだ数を数える
  const openedId = selectedPlace?.id;
  const openedGenre = selectedPlace?.genre;
  useEffect(() => {
    if (openedId !== undefined && openedGenre !== undefined) {
      track({ type: 'place_open', placeId: openedId, genre: openedGenre });
    }
  }, [openedId, openedGenre]);
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const a = e.target instanceof Element ? e.target.closest('a[href]') : null;
      if (!(a instanceof HTMLAnchorElement)) return;
      if (a.protocol === 'tel:') track({ type: 'outbound', placeId: openedId, kind: 'tel' });
      else if (/^https?:$/.test(a.protocol) && a.host !== window.location.host) {
        track({ type: 'outbound', placeId: openedId, kind: 'web', host: a.host.slice(0, 100) });
      }
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, [openedId]);
  // スマホで選んだ場所の詳細は、吹き出しではなく画面の下に出す。地図はその上に場所を寄せる
  const [detailCovered, setDetailCovered] = useState(0);

  // 共有された URL（?place=…）で開いたら、データが揃ったところでその場所を選ぶ
  const sharedIdRef = useRef(placeIdFromUrl(window.location.href));
  useEffect(() => {
    const id = sharedIdRef.current;
    if (id === undefined || !allPlaces.some((p) => p.id === id)) return;
    sharedIdRef.current = undefined;
    setSelectedId(id);
  }, [allPlaces]);
  // 選んでいる場所をアドレスバーの URL に映す。共有された場所を選ぶ前に消さないよう、それまでは待つ
  useEffect(() => {
    if (sharedIdRef.current !== undefined && selectedId === undefined) return;
    sharedIdRef.current = undefined;
    syncPlaceUrl(selectedId);
  }, [selectedId]);

  useEffect(() => syncSearchUrl({ keyword, genres, categories, conditions, prefecture, showChains, showParking }), [
    keyword,
    genres,
    categories,
    conditions,
    prefecture,
    showChains,
    showParking,
  ]);

  const toggleGenre = (id: GenreId) => setGenres((prev) => toggled(prev, id));
  const toggleCategory = (id: CategoryId) => setCategories((prev) => toggled(prev, id));
  const toggleCondition = (id: ConditionId) => setConditions((prev) => toggled(prev, id));

  // チェーンの店と駐車場は数が多く、ほかの場所が埋もれるので、最初は出さない。
  // ジャンル・種類・キーワードで名指ししたときは、探しているものなので出す
  const explicit = genres.size > 0 || categories.size > 0 || keyword.trim() !== '';
  const filter: PlaceFilter = useMemo(
    () => ({
      genres,
      categories,
      keyword,
      conditions,
      prefecture,
      hideChains: !showChains && !explicit,
      hideParking: !showParking && !explicit,
      bounds: undefined,
    }),
    [genres, categories, keyword, conditions, prefecture, showChains, showParking, explicit],
  );
  // ジャンルや種類を選ぶと上の 2 つは外れなくなるので、件数もそれらを含めて数える
  const countFilter: PlaceFilter = useMemo(() => ({ ...filter, hideChains: false, hideParking: false }), [filter]);

  // ジャンルの件数は、ジャンル以外の条件を当てた結果で数える
  const genreCounts = useMemo(
    () => countByGenre(allPlaces.filter((p) => matchesFilter(p, { ...countFilter, genres: new Set() }))),
    [allPlaces, countFilter],
  );
  // カテゴリの件数も同じく、カテゴリ以外の条件を当てた結果で数える
  const categoryCounts = useMemo(
    () => countByCategory(allPlaces.filter((p) => matchesFilter(p, { ...countFilter, categories: new Set() }))),
    [allPlaces, countFilter],
  );

  // 都道府県の件数は、都道府県と地図の範囲以外の条件を当てた結果で数える（地図の外の県も選べるように）
  const prefectureCounts = useMemo(
    () => countByPrefecture(allPlaces.filter((p) => matchesFilter(p, { ...filter, prefecture: undefined }))),
    [allPlaces, filter],
  );

  const mapPlaces = useMemo(() => allPlaces.filter((p) => matchesFilter(p, filter)), [allPlaces, filter]);

  // 一覧には地図の外の場所も出す。現在地（無ければ地図の中心）から近い順に並べるので、見ている所の場所が先に来る
  const listOrigin = useMemo(
    () =>
      userLocation
        ?? (bounds ? { lat: (bounds.south + bounds.north) / 2, lon: (bounds.west + bounds.east) / 2 } : undefined),
    [userLocation, bounds],
  );
  const listPlaces = useMemo(() => sortPlaces(mapPlaces, listOrigin, keyword), [mapPlaces, listOrigin, keyword]);
  const inViewCount = useMemo(
    () => (bounds ? mapPlaces.filter((p) => matchesFilter(p, { ...filter, bounds })).length : mapPlaces.length),
    [mapPlaces, bounds, filter],
  );
  // 全国分を一度に並べると重いので、少しずつ出す。条件を変えたら最初の数に戻す
  const [shown, setShown] = useState(LIST_PAGE);
  useEffect(() => setShown(LIST_PAGE), [filter]);

  // 住民限定の場所が 1 つも無いうちは、「住民以外も対象」で絞っても変わらないので出さない
  const availableConditions = useMemo(() => {
    const hasResidentsOnly = allPlaces.some(Condition.residentsOnly);
    return Condition.ids.filter((id) => id !== 'openToAll' || hasResidentsOnly || conditions.has(id));
  }, [allPlaces, conditions]);

  const suggestions = useMemo(() => suggest(allPlaces, keyword), [allPlaces, keyword]);

  // 探された条件と当たった件数を数える。入力の途中を送らないよう、条件が落ち着いてから 1 回だけ送る
  const ready = state.status === 'ready';
  const hits = listPlaces.length;
  const lastSearchRef = useRef('');
  useEffect(() => {
    const normalized = normalizeKeyword(keyword);
    if (!ready || (normalized === '' && genres.size + categories.size + conditions.size === 0 && !prefecture)) return;
    const timer = setTimeout(() => {
      const event: AnalyticsEvent = {
        type: 'search',
        keyword: normalized,
        genres: [...genres],
        categories: [...categories],
        conditions: [...conditions],
        prefecture,
        hits,
      };
      const key = JSON.stringify(event);
      if (key === lastSearchRef.current) return;
      lastSearchRef.current = key;
      track(event);
    }, 2000);
    return () => clearTimeout(timer);
  }, [ready, keyword, genres, categories, conditions, prefecture, hits]);

  const fitToMatches = () => {
    if (mapPlaces.length === 0) return;
    const lats = mapPlaces.map((p) => p.lat);
    const lons = mapPlaces.map((p) => p.lon);
    setFit((prev) => ({
      bounds: { south: Math.min(...lats), west: Math.min(...lons), north: Math.max(...lats), east: Math.max(...lons) },
      seq: (prev?.seq ?? 0) + 1,
    }));
  };

  const clearFilters = () => {
    setGenres(new Set());
    setCategories(new Set());
    setConditions(new Set());
    setPrefecture(undefined);
    setKeyword('');
  };

  // 都道府県を選んだら、その県の場所が収まるように地図も動かす（一覧は地図の範囲だけを出すため）
  const choosePrefecture = (pref: Prefecture | undefined) => {
    setPrefecture(pref);
    if (pref === undefined) return;
    const inPref = allPlaces.filter((p) => Place.prefecture(p) === pref);
    if (inPref.length === 0) return;
    setFit((prev) => ({ bounds: placesBounds(inPref), seq: (prev?.seq ?? 0) + 1 }));
  };

  const pickSuggestion = (s: Suggestion) => {
    setKeyword('');
    if (s.kind === 'category') {
      // 種類を選んだら、その種類だけにする。ジャンルの選択とぶつかると 0 件になるので外す
      setCategories(new Set([s.category]));
      setGenres(new Set());
      return;
    }
    if (s.kind === 'area') {
      // 都道府県ならその県で絞る。市区町村は地図を動かすだけにし、前に選んだ別の県の絞り込みは外す
      setPrefecture(s.prefecture);
      setFit((prev) => ({ bounds: s.bounds, seq: (prev?.seq ?? 0) + 1 }));
      showMap();
      return;
    }
    // 今の条件で地図に出ていない施設を選んだら、条件を外して見えるようにする
    if (!matchesFilter(s.place, { ...filter, keyword: '', hideChains: false, hideParking: false })) {
      setGenres(new Set());
      setCategories(new Set());
      setConditions(new Set());
      setPrefecture(undefined);
    }
    // 最初は出していないチェーンの店や駐車場を選んだら、それらも出す
    if (s.place.chain === true) setShowChains(true);
    if (s.place.genre === 'parking') setShowParking(true);
    setSelectedId(s.place.id);
    showMap();
  };

  // 確定したとき、地図の範囲に 1 件も無ければ、当たった場所が収まるように地図を広げる
  const submitSearch = () => {
    if (keyword.trim() !== '' && inViewCount === 0 && mapPlaces.length > 0) fitToMatches();
  };

  const locate = () => {
    if (!('geolocation' in navigator)) {
      setGeoMessage('この端末では現在地を使えません');
      track({ type: 'locate', result: 'unsupported' });
      return;
    }
    setGeoMessage('現在地を調べています');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const loc = { lat: pos.coords.latitude, lon: pos.coords.longitude };
        setUserLocation(loc);
        setFocus((prev) => ({ center: loc, zoom: 12, seq: (prev?.seq ?? 0) + 1 }));
        showMap();
        setGeoMessage('現在地から近い順に並べました');
        track({ type: 'locate', result: 'ok' });
      },
      () => {
        setGeoMessage('現在地を取得できませんでした');
        track({ type: 'locate', result: 'failed' });
      },
      { enableHighAccuracy: false, timeout: 10_000 },
    );
  };

  const onBoundsChange = useCallback((b: Bounds) => setBounds(b), []);

  // 地図で場所を選んだら、地図を広くして、一覧でもその場所まで送っておく（広げたときに見つけやすいように）
  const selectFromMap = useCallback((id: string) => {
    setSelectedId(id);
    showMap();
  }, [showMap]);
  // 選んだ場所がまだ一覧に出ていない所にあれば、そこまで出す
  useEffect(() => {
    const index = selectedId ? listPlaces.findIndex((p) => p.id === selectedId) : -1;
    if (index >= shown) setShown(index + 1);
  }, [selectedId, listPlaces, shown]);
  useEffect(() => {
    const list = sheet.refs.scrollerRef.current;
    const item = selectedId ? document.getElementById(`${ids.list}-${selectedId}`) : null;
    if (!list || !item) return;
    const top = item.getBoundingClientRect().top - list.getBoundingClientRect().top + list.scrollTop;
    if (top < list.scrollTop || top + item.offsetHeight > list.scrollTop + list.clientHeight) {
      list.scrollTop = top;
    }
  }, [selectedId, shown, ids.list, sheet.refs.scrollerRef]);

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

  const togglePicking = () => {
    setPicking((v) => !v);
    setNotice(undefined);
    showMap();
  };

  const anyFilter = genres.size + categories.size + conditions.size > 0 || prefecture !== undefined
    || keyword.trim() !== '';

  const genreChips = (
    <GenreChips
      ref={chipsRef}
      selected={genres}
      counts={state.status === 'ready' ? genreCounts : undefined}
      onToggle={toggleGenre}
      onClear={() => setGenres(new Set())}
      narrow={narrow}
    />
  );

  // 一覧の場所を取らないよう、ふだんは 1〜2 行にする。説明とライセンスの詳細は「このサイトについて」を開いたときに出す
  const footer = (
    <footer className='flex flex-wrap items-baseline gap-x-4 gap-y-1 border-t border-solid-gray-420 px-4 py-2 text-dns-14N-130 text-solid-gray-700 md:px-6'>
      <details className='open:basis-full'>
        <summary className={`cursor-pointer ${link}`}>このサイトについて</summary>
        <div className='mt-2 space-y-2 text-std-16N-170 text-solid-gray-800'>
          <p>
            公式に案内されている割引と、利用者の投稿をまとめています。
            情報は古い・不足している場合があります。お出かけ前に施設へご確認ください。
          </p>
          <p>知っている割引があれば、このサイトで投稿してください。</p>
          <p className='text-dns-14N-130 text-solid-gray-700'>
            店舗データは{' '}
            <a className={link} href='https://cdla.dev/permissive-2-0/' target='_blank' rel='noopener noreferrer'>
              CDLA Permissive 2.0
            </a>{' '}
            ほかのライセンスで提供されています。
            {state.status === 'ready' && (
              <>
                データ取得日: {formatDate(state.data.fetchedAt)}
                {state.fromSnapshot && '（保存データ）'}
              </>
            )}
          </p>
          <p className='text-dns-14N-130 text-solid-gray-700'>
            サイトを良くするため、訪問数と、探された条件・開かれた施設などの操作の回数を数えています。 Cookie
            は使わず、だれの操作かは記録しません。現在地も送りません。訪問数の計測には{' '}
            <a
              className={link}
              href='https://www.cloudflare.com/web-analytics/'
              target='_blank'
              rel='noopener noreferrer'
            >
              Cloudflare Web Analytics
            </a>{' '}
            を使っています。ブラウザーで「追跡を拒否」（Do Not Track / Global Privacy Control）
            にしていると、操作の回数は送りません。
          </p>
        </div>
      </details>
      <a className={link} href='/discounts/'>割引の制度の一覧</a>
      {install.method !== 'none' && !install.visible && (
        <button type='button' onClick={install.open} className={link}>
          {narrow ? 'ホーム画面に追加' : 'アプリとして追加'}
        </button>
      )}
      <p className='basis-full'>
        ©{' '}
        <a
          className={link}
          href='https://www.openstreetmap.org/copyright'
          target='_blank'
          rel='noopener noreferrer'
        >
          OpenStreetMap
        </a>{' '}
        contributors・{' '}
        <a
          className={link}
          href='https://docs.overturemaps.org/attribution/'
          target='_blank'
          rel='noopener noreferrer'
        >
          Overture Maps
        </a>
      </p>
    </footer>
  );

  const statusText: ReactNode = state.status === 'loading'
    ? 'データを読み込んでいます'
    : state.status === 'error'
    ? `データを読み込めませんでした（${state.message}）`
    : (
      <>
        <strong className='text-std-17B-170'>{listPlaces.length}</strong>件
        <span className='text-dns-14N-130 text-solid-gray-700'>（地図の範囲に{inViewCount}件）</span>
      </>
    );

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
      {/* スマホでは見出しを読み上げ用にだけ残し、画面は地図と検索バーに譲る（投稿は検索バーの右にある） */}
      <header
        inert={mapFull}
        className='flex items-center justify-between gap-4 border-b border-solid-gray-420 px-6 py-3 max-md:sr-only'
      >
        <div>
          <h1 className='text-std-20B-150 text-solid-gray-900'>障害者割引マップ</h1>
          <p className='text-dns-14N-130 text-solid-gray-700'>障害者手帳で割引・無料になる場所の地図</p>
        </div>
        {!narrow && (
          <button
            type='button'
            onClick={togglePicking}
            disabled={!subs.available}
            aria-pressed={picking}
            className={`${button.outline} ${button.sm} shrink-0`}
          >
            割引情報を投稿
          </button>
        )}
      </header>

      {
        /* スマホ: 地図を全面に敷き、検索バーを上に浮かせ、一覧は下から引き出すシートに載せる。
          PC: 左に検索と一覧、右に地図。ジャンルは地図の上端に浮かせて、一覧の高さを確保する。
          どちらも Tab の順番は 検索 → ジャンル → 一覧 → 地図 */
      }
      <div
        ref={sheet.refs.containerRef}
        className='relative min-h-0 flex-1 max-md:overflow-hidden md:grid md:grid-cols-[26rem_1fr] md:grid-rows-[auto_1fr]'
      >
        <div inert={mapFull} className='md:col-start-1 md:row-start-1 md:border-r md:border-solid-gray-420'>
          <SearchBar
            ref={searchRef}
            id={ids.keyword}
            keyword={keyword}
            onKeyword={setKeyword}
            suggestions={suggestions}
            onPick={pickSuggestion}
            onSearch={submitSearch}
            narrow={narrow}
            onFocus={showList}
            onBack={narrow && sheet.snap === 'full'
              ? () => {
                if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
                setSnap('half');
              }
              : undefined}
            post={{ onClick: togglePicking, disabled: !subs.available, pressed: picking }}
          />
          {/* スマホでは Google マップのように、ジャンルを検索バーのすぐ下に浮かせる */}
          {narrow && genreChips}
        </div>
        <aside
          ref={sheet.refs.sheetRef}
          inert={mapFull}
          aria-label='絞り込みと検索結果'
          style={sheet.sheetStyle}
          className={`flex min-h-0 flex-col bg-white max-md:absolute max-md:inset-x-0 max-md:top-0 max-md:z-[700] max-md:rounded-t-16 max-md:shadow-[0_-2px_12px_rgb(0_0_0/0.18)] md:col-start-1 md:row-start-2 md:border-r md:border-solid-gray-420 ${
            sheet.dragging
              ? ''
              : 'max-md:transition-transform max-md:duration-300 max-md:ease-out motion-reduce:transition-none'
          }`}
        >
          {/* 地図の右下に出す現在地ボタン。シートと一緒に上下する */}
          {narrow && sheet.snap !== 'full' && (
            <button
              type='button'
              onClick={locate}
              aria-label='現在地から探す'
              className={`absolute bottom-full right-3 mb-3 grid size-12 place-items-center rounded-full bg-white text-key-900 shadow-2 ${focusRing}`}
            >
              <svg aria-hidden='true' viewBox='0 0 24 24' className='size-6 fill-current'>
                <path d='M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8m8.94 3A9 9 0 0 0 13 3.06V1h-2v2.06A9 9 0 0 0 3.06 11H1v2h2.06A9 9 0 0 0 11 20.94V23h2v-2.06A9 9 0 0 0 20.94 13H23v-2zM12 19a7 7 0 1 1 0-14 7 7 0 0 1 0 14' />
              </svg>
            </button>
          )}
          {/* 「ホーム画面に追加」は一覧の邪魔をしないよう、シートの上（地図の上）に小さく浮かせる。詳細を見ている間は出さない */}
          {narrow && sheet.snap !== 'full' && !detailOpen && (
            <InstallBanner
              prompt={install}
              narrow
              className='absolute bottom-full left-3 right-[4.5rem] mb-3'
            />
          )}
          {narrow && (
            <div className='touch-pan-x'>
              <button
                type='button'
                onClick={() => setSnap(cycle(sheet.snap))}
                aria-label={sheet.snap === 'full' ? '一覧を下げて地図を広く表示' : '一覧を広げる'}
                className={`flex w-full justify-center rounded-t-16 pb-1 pt-2.5 ${focusRing}`}
              >
                <span className='h-1.5 w-10 rounded-full bg-solid-gray-420' />
              </button>
              {/* 読み上げは下の一覧の前にある件数で行う */}
              <p aria-hidden='true' className='px-4 pb-0.5 text-dns-16N-130'>{statusText}</p>
            </div>
          )}
          {/* PC では地図の上端に浮かせる（aside は位置の基準にしないので、外側の入れ物に対して置かれる） */}
          {!narrow && genreChips}
          {/* シートを下げきっても、ここまでは見せる */}
          <div ref={sheet.refs.peekRef} className='max-md:touch-pan-x md:pt-1'>
            <FilterChips
              conditions={conditions}
              onToggleCondition={toggleCondition}
              available={availableConditions}
              categories={categories}
              onRemoveCategory={toggleCategory}
              onOpenFilters={() => setFiltersOpen(true)}
              filterCount={genres.size + categories.size + conditions.size + (prefecture === undefined ? 0 : 1)
                + Number(showChains && !explicit) + Number(showParking && !explicit)}
              prefecture={prefecture}
              onClearPrefecture={() => setPrefecture(undefined)}
            />
          </div>
          {geoMessage && (
            <p role='status' className='px-4 pt-2 text-dns-14N-130 text-solid-gray-700 md:px-6'>{geoMessage}</p>
          )}

          {notice && (
            <div
              role='status'
              className='mx-4 mt-4 rounded-8 border border-success-2 bg-green-50 px-4 py-3 text-std-16N-170 md:mx-6'
            >
              {notice}
            </div>
          )}

          {/* スマホでは同じ件数をシートの上端に出しているので、ここは読み上げ用にだけ残す */}
          <div className='flex items-center justify-between gap-3 px-4 max-md:contents md:px-6 md:pb-2 md:pt-3'>
            <p className='text-dns-16N-130 max-md:sr-only' aria-live='polite'>
              {statusText}
            </p>
            {!narrow && (
              <button type='button' onClick={locate} className={`${button.text} ${button.sm} shrink-0`}>
                現在地から探す
              </button>
            )}
          </div>
          {state.status === 'ready' && inViewCount === 0 && listPlaces.length > 0 && (
            <div className='px-4 pb-3 md:px-6'>
              <button type='button' onClick={fitToMatches} className={`${button.outline} ${button.sm}`}>
                地図を動かして、すべての場所を映す
              </button>
            </div>
          )}

          <ul
            ref={sheet.refs.scrollerRef}
            id={ids.list}
            tabIndex={-1}
            // キーボードで一覧に入ったら、スマホでもシートを広げて見えるようにする
            onFocus={(e) => {
              if (e.target.matches(':focus-visible')) showList();
            }}
            className={`min-h-0 flex-1 overflow-y-auto overscroll-contain border-t border-solid-gray-200 ${
              narrow && sheet.snap !== 'full' ? 'touch-none overflow-y-hidden' : ''
            }`}
          >
            {listPlaces.slice(0, shown).map((p) => {
              const s = summarize(p);
              const selected = p.id === selectedId;
              return (
                <li key={p.id} id={`${ids.list}-${p.id}`} className='border-b border-solid-gray-200'>
                  <button
                    type='button'
                    onClick={() => {
                      setSelectedId(p.id);
                      showMap();
                    }}
                    aria-current={selected}
                    className={`block w-full border-l-4 px-4 py-2.5 text-left hover:bg-solid-gray-50 md:px-6 ${
                      selected ? 'border-key-900 bg-key-50' : 'border-transparent'
                    } focus-visible:outline focus-visible:outline-4 focus-visible:-outline-offset-4 focus-visible:outline-black`}
                  >
                    <span className='flex items-start gap-2.5'>
                      <span className='mt-1'>
                        <GenreIcon genre={p.genre} category={Category.of(p)} />
                      </span>
                      <span className='min-w-0 flex-1'>
                        <span className='block text-std-17B-170 leading-snug text-solid-gray-900'>{p.name}</span>
                        <span className='block text-dns-14N-130 text-solid-gray-700'>
                          {[
                            placeKind(p),
                            p.area ? Place.areaLabel(p.area) : p.address,
                            userLocation ? formatDistance(Place.distanceKm(userLocation, p)) : undefined,
                          ].filter(Boolean).join('・')}
                        </span>
                        <span className='mt-0.5 flex flex-wrap gap-x-3 text-dns-16N-130'>
                          <DiscountText who='本人' discount={s.disabled} />
                          <DiscountText who='介助者' discount={s.assistant} />
                        </span>
                      </span>
                      {p.photo && (
                        // 名前は隣にあるので飾り扱い。出典は詳細の写真の下に出す
                        <img
                          src={p.photo.thumb}
                          alt=''
                          loading='lazy'
                          decoding='async'
                          referrerPolicy='no-referrer'
                          // 読めなかった写真は、壊れた絵を出さずに消す
                          onError={(e) => {
                            e.currentTarget.hidden = true;
                          }}
                          className='size-[4.5rem] shrink-0 rounded-8 bg-solid-gray-100 object-cover'
                        />
                      )}
                    </span>
                    <span className='ml-[1.875rem] flex flex-wrap items-center gap-x-3 gap-y-1 empty:hidden'>
                      {s.origin === 'submission' && <SubmissionChip />}
                      {Condition.residentsOnly(p) && (
                        <span className='inline-flex items-center rounded-4 border border-solid-gray-700 bg-white px-1.5 py-0.5 text-dns-14N-120 text-solid-gray-800'>
                          住民限定
                        </span>
                      )}
                      {p.regularCharge && (
                        <span className='text-dns-14N-130 text-solid-gray-700'>通常料金 {p.regularCharge}</span>
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
            {listPlaces.length > shown && (
              <li className='px-4 py-4 md:px-6'>
                <button
                  type='button'
                  onClick={() => setShown((n) => n + LIST_PAGE)}
                  className={`${button.outline} ${button.md} w-full`}
                >
                  さらに表示（残り{listPlaces.length - shown}件）
                </button>
              </li>
            )}
            {state.status === 'ready' && listPlaces.length === 0 && (
              <li className='space-y-3 px-4 py-6 text-std-16N-170 md:px-6'>
                <p>条件に合う場所がありません。条件をゆるめてください。</p>
                {anyFilter && (
                  <button type='button' onClick={clearFilters} className={`${button.outline} ${button.sm}`}>
                    条件をすべて外す
                  </button>
                )}
                {narrow && <li>{footer}</li>}
              </li>
            )}
          </ul>

          {/* PC では一覧の下に固定する。スマホは一覧の高さを取らないよう、一覧の最後に置いてスクロールさせる */}
          {!narrow && footer}
        </aside>
        {/* スマホでは検索バーとシートの下に敷く。isolate で Leaflet の部品がそれらより前に出ないようにする */}
        <div
          id={ids.map}
          tabIndex={-1}
          className={mapFull
            ? 'fixed inset-0 z-[1100] bg-white'
            : 'relative isolate max-md:absolute max-md:inset-0 md:col-start-2 md:row-span-2 md:row-start-1'}
          style={{ '--map-top-inset': `${mapFull ? 0 : mapTopInset}px` } as CSSProperties}
        >
          <MapView
            places={mapPlaces}
            selectedId={selectedId}
            onSelect={selectFromMap}
            onBoundsChange={onBoundsChange}
            focus={focus}
            fit={fit}
            userLocation={userLocation}
            popupActions={popupActions}
            onPick={picking ? onPick : undefined}
            coveredHeight={detailOpen ? Math.max(sheet.coveredHeight, detailCovered) : sheet.coveredHeight}
            coveredTop={mapFull ? 0 : mapTopInset}
            onUserPan={showMap}
            showPopup={!narrow}
            onBackgroundClick={closeDetail}
          />
          <button
            type='button'
            aria-pressed={mapFull}
            onClick={() => setMapFull((v) => !v)}
            className={`${button.outline} ${button.sm} absolute right-3 top-[calc(var(--map-top-inset)+0.75rem)] z-[600] shadow-1 max-md:hidden`}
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
          {!narrow && (
            <InstallBanner
              prompt={install}
              narrow={false}
              className='absolute bottom-6 left-3 z-[600] w-[24rem] max-w-[calc(100%-1.5rem)]'
            />
          )}
          {picking && (
            <div
              role='status'
              className='absolute inset-x-3 top-[calc(var(--map-top-inset)+0.75rem)] z-[500] flex md:top-[calc(var(--map-top-inset)+4rem)] items-center justify-between gap-3 rounded-8 border border-key-900 bg-white px-4 py-3 shadow-2'
            >
              <span className='text-std-16N-170'>
                地図を{narrow ? 'タップ' : 'クリック'}して、投稿する場所を選んでください
              </span>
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
        {detailOpen && selectedPlace && (
          <PlaceSheet
            place={selectedPlace}
            actions={popupActions}
            onClose={closeDetail}
            container={sheet.container}
            topInset={searchBottom + 8}
            onCoveredChange={setDetailCovered}
          />
        )}
      </div>

      {filtersOpen && (
        <FilterDialog
          onClose={() => setFiltersOpen(false)}
          count={listPlaces.length}
          anyFilter={genres.size + categories.size + conditions.size > 0 || prefecture !== undefined || showChains
            || showParking}
          // キーワードはこの画面に無いので、そのまま残す
          onClear={() => {
            setGenres(new Set());
            setCategories(new Set());
            setConditions(new Set());
            setPrefecture(undefined);
            setShowChains(false);
            setShowParking(false);
          }}
          conditions={conditions}
          availableConditions={availableConditions}
          onToggleCondition={toggleCondition}
          prefecture={prefecture}
          prefectureCounts={prefectureCounts}
          onPrefecture={choosePrefecture}
          genres={genres}
          genreCounts={genreCounts}
          onToggleGenre={toggleGenre}
          categories={categories}
          categoryCounts={categoryCounts}
          onToggleCategory={toggleCategory}
          extras={[
            { id: 'chain', label: 'チェーン店も表示', pressed: showChains, onToggle: () => setShowChains((v) => !v) },
            { id: 'parking', label: '駐車場も表示', pressed: showParking, onToggle: () => setShowParking((v) => !v) },
          ].map((e) => ({ ...e, pressed: e.pressed || explicit, disabled: explicit }))}
        />
      )}
      {draft && (
        <SubmitForm
          key={`${draft.lat},${draft.lon},${draft.osmId ?? ''}`}
          draft={draft}
          onClose={() => setDraft(undefined)}
          onSubmitted={() => {
            track({ type: 'submit' });
            setDraft(undefined);
            setNotice('投稿しました。地図に「利用者の投稿」として表示しています。');
            subs.reload();
          }}
        />
      )}
    </div>
  );
};
