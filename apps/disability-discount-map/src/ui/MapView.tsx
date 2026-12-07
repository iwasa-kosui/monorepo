import L from 'leaflet';
import { useEffect, useRef } from 'react';

import { Category, type CategoryId } from '../domain/category.ts';
import { Genre, type GenreId } from '../domain/genre.ts';
import type { Place } from '../domain/place.ts';
import { type PriceBadge, priceBadge } from '../domain/summary.ts';
import { declutter, stableHash, type Tier } from './declutter.ts';
import { GENRE_COLORS, genreIconSvg } from './genreIconSvg.ts';
import { buildPopup, type PopupActions } from './popup.ts';

import 'leaflet/dist/leaflet.css';

export type LatLon = Readonly<{ lat: number; lon: number }>;
export type Bounds = Readonly<{ south: number; west: number; north: number; east: number }>;

type Props = Readonly<{
  places: readonly Place[];
  selectedId: string | undefined;
  onSelect: (id: string) => void;
  onBoundsChange: (bounds: Bounds) => void;
  focus: Readonly<{ center: LatLon; zoom: number; seq: number }> | undefined;
  /** この範囲が収まるように地図を動かす */
  fit: Readonly<{ bounds: Bounds; seq: number }> | undefined;
  userLocation: LatLon | undefined;
  popupActions: PopupActions;
  /** 投稿する場所を選んでいるときだけ渡す */
  onPick: ((at: LatLon) => void) | undefined;
  /** 地図の下端のうち、上に重なった一覧で隠れている高さ（px）。場所を見せるときはその上に寄せる */
  coveredHeight: number;
  /** 地図の上端のうち、上に浮かぶ検索バーやジャンルで隠れている高さ（px） */
  coveredTop: number;
  /** 利用者が地図を指やマウスで動かし始めたとき */
  onUserPan: () => void;
  /** false なら選んだ場所の吹き出しを出さない（スマホでは画面の下に詳細を出すため） */
  showPopup: boolean;
  /** マーカー以外の地図の場所を押したとき（投稿する場所を選んでいるときは呼ばない） */
  onBackgroundClick: () => void;
}>;

// 最初は東京（23 区と多摩の東部）を映す
const TOKYO: L.LatLngBoundsLiteral = [
  [35.58, 139.4],
  [35.8, 139.88],
];

const escapeHtml = (s: string): string => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const badgeLabel = (badge: PriceBadge | undefined): string => (badge ? `、本人${badge.text}` : '');

/** 大きく出すマーカーどうしの間隔（px）。値札の幅も入れて決めている */
const MARKER_SPACING = 52;
/** ここまで寄ったら、重なっていてもすべて大きく出す */
const SHOW_ALL_ZOOM = 17;

type MarkerKind = Readonly<
  {
    genre: GenreId;
    category: CategoryId | undefined;
    isSubmission: boolean;
    label: string;
    badge: PriceBadge | undefined;
  }
>;

// ジャンルはアイコンの形と色で見分ける（色だけに頼らない）。
// 投稿は白抜き＋破線、選んだ場所は大きくして黒で縁取る（見た目は index.css の .place-marker）
// 近くに大きく出した場所があるものは、小さな点にして地図を読めるようにする（tier が dot）。押せる広さは点より広く取る
const markerIcon = (
  { genre, category, isSubmission, badge }: MarkerKind,
  selected: boolean,
  tier: Tier = 'full',
): L.DivIcon => {
  if (tier === 'dot' && !selected) {
    return L.divIcon({
      className: `place-marker is-dot${isSubmission ? ' is-submission' : ''}`,
      html: `<span class="place-marker-dot" style="--genre-color:${GENRE_COLORS[genre]}"></span>`,
      iconSize: [22, 22],
      iconAnchor: [11, 11],
      tooltipAnchor: [0, -8],
      popupAnchor: [0, -8],
    });
  }
  const size = selected ? 40 : 30;
  const classes = ['place-marker', isSubmission && 'is-submission', selected && 'is-selected'].filter(Boolean);
  return L.divIcon({
    className: classes.join(' '),
    html: `<span class="place-marker-body" style="--genre-color:${GENRE_COLORS[genre]}">${
      genreIconSvg(genre, category)
    }</span>${
      badge
        ? `<span class="place-marker-badge${badge.free ? ' is-free' : ''}" aria-hidden="true">${
          escapeHtml(badge.text)
        }</span>`
        : ''
    }`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    tooltipAnchor: [0, -size / 2],
    popupAnchor: [0, -size / 2],
  });
};

export const MapView = (
  {
    places,
    selectedId,
    onSelect,
    onBoundsChange,
    focus,
    fit,
    userLocation,
    popupActions,
    onPick,
    coveredHeight,
    coveredTop,
    onUserPan,
    showPopup,
    onBackgroundClick,
  }: Props,
) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const markersRef = useRef(new Map<string, L.Marker>());
  const kindRef = useRef(new Map<string, MarkerKind>());
  const placesRef = useRef(new Map<string, Place>());
  const prevSelectedRef = useRef<string | undefined>(undefined);
  const tierRef = useRef(new Map<string, Tier>());
  /** 大きく出す場所を決めるときの優先の順 */
  const priorityRef = useRef<readonly string[]>([]);
  const userMarkerRef = useRef<L.CircleMarker | null>(null);
  const onSelectRef = useRef(onSelect);
  const onBoundsChangeRef = useRef(onBoundsChange);
  const popupActionsRef = useRef(popupActions);
  const onPickRef = useRef(onPick);
  const coveredRef = useRef(coveredHeight);
  const onUserPanRef = useRef(onUserPan);
  const coveredTopRef = useRef(coveredTop);
  const showPopupRef = useRef(showPopup);
  const onBackgroundClickRef = useRef(onBackgroundClick);
  showPopupRef.current = showPopup;
  onBackgroundClickRef.current = onBackgroundClick;
  coveredRef.current = coveredHeight;
  coveredTopRef.current = coveredTop;
  onUserPanRef.current = onUserPan;
  onSelectRef.current = onSelect;
  onBoundsChangeRef.current = onBoundsChange;
  popupActionsRef.current = popupActions;
  onPickRef.current = onPick;

  // 地図に映っていないマーカーには Tab で移れないようにする
  const syncTabIndex = () => {
    const map = mapRef.current;
    if (!map) return;
    const bounds = map.getBounds();
    for (const marker of markersRef.current.values()) {
      marker.getElement()?.setAttribute('tabindex', bounds.contains(marker.getLatLng()) ? '0' : '-1');
    }
  };
  const syncTabIndexRef = useRef(syncTabIndex);
  syncTabIndexRef.current = syncTabIndex;

  // 一覧や検索バーに隠れていない部分の真ん中に来るように動かす。
  // 動かしている途中に吹き出しを開くと、検索バーの下に潜らないよう寄せる処理が効かないので、アニメーションはしない
  const centerOn = (map: L.Map, at: L.LatLngExpression, zoom: number) => {
    const shift = (coveredRef.current - coveredTopRef.current) / 2;
    map.setView(map.unproject(map.project(at, zoom).add([0, shift]), zoom), zoom, { animate: false });
  };

  // マーカーと値札が端に掛からないよう、少し内側まで入っていれば見えているとみなす
  const isUncovered = (map: L.Map, at: L.LatLng): boolean => {
    const p = map.latLngToContainerPoint(at);
    const size = map.getSize();
    const m = 32;
    return p.x >= m && p.y >= coveredTopRef.current + m && p.x <= size.x - m
      && p.y <= size.y - coveredRef.current - m;
  };

  // 選んだ場所の吹き出しを開く。スマホでは画面の下に詳細を出すので開かない
  const openPopup = (id: string) => {
    const map = mapRef.current;
    const marker = markersRef.current.get(id);
    const place = placesRef.current.get(id);
    if (!map || !marker || !place || !showPopupRef.current) return;
    L.popup({
      maxWidth: 320,
      // 選んだマーカー（40px）の上端に吹き出しの先を合わせる
      offset: L.point(0, 7 - 20),
      // 上に浮かぶ検索バーやジャンルの下に吹き出しが潜らないようにする
      autoPanPaddingTopLeft: L.point(8, coveredTopRef.current + 8),
    })
      .setLatLng(marker.getLatLng())
      .setContent(buildPopup(place, popupActionsRef.current))
      .openOn(map);
  };

  const setSelected = (id: string, selected: boolean) => {
    const marker = markersRef.current.get(id);
    const kind = kindRef.current.get(id);
    if (!marker || !kind) return;
    const tier = tierRef.current.get(id) ?? 'full';
    marker.setIcon(markerIcon(kind, selected, tier));
    marker.getElement()?.setAttribute('aria-label', kind.label);
    marker.setZIndexOffset(selected ? 1000 : tier === 'full' ? 100 : 0);
    syncTabIndex();
  };

  // 今の縮尺で、どの場所を大きく出すかを決め直す。位置は縮尺だけで決まるので、地図を動かしただけでは変わらない
  const retier = () => {
    const map = mapRef.current;
    if (!map) return;
    const zoom = map.getZoom();
    const selected = prevSelectedRef.current;
    const ids = selected !== undefined && markersRef.current.has(selected)
      ? [selected, ...priorityRef.current.filter((id) => id !== selected)]
      : priorityRef.current;
    const points = ids.flatMap((id) => {
      const marker = markersRef.current.get(id);
      if (!marker) return [];
      const p = map.project(marker.getLatLng(), zoom);
      return [{ id, x: p.x, y: p.y }];
    });
    const tiers = declutter(points, zoom >= SHOW_ALL_ZOOM ? 0 : MARKER_SPACING);
    for (const [id, tier] of tiers) {
      if (tierRef.current.get(id) === tier) continue;
      tierRef.current.set(id, tier);
      const marker = markersRef.current.get(id);
      const kind = kindRef.current.get(id);
      if (!marker || !kind) continue;
      marker.setIcon(markerIcon(kind, id === selected, tier));
      marker.getElement()?.setAttribute('aria-label', kind.label);
      marker.setZIndexOffset(id === selected ? 1000 : tier === 'full' ? 100 : 0);
    }
    syncTabIndex();
  };
  const retierRef = useRef(retier);
  retierRef.current = retier;

  useEffect(() => {
    if (!containerRef.current) return;
    const map = L.map(containerRef.current).fitBounds(TOKYO);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);
    const report = () => {
      const b = map.getBounds();
      onBoundsChangeRef.current({ south: b.getSouth(), west: b.getWest(), north: b.getNorth(), east: b.getEast() });
    };
    map.on('moveend', report);
    map.on('dragstart', () => onUserPanRef.current());
    map.on('moveend', () => syncTabIndexRef.current());
    // 広域では札が重なって読めないので、ある程度寄ったときだけ出す
    const toggleBadges = () => containerRef.current?.classList.toggle('hide-badges', map.getZoom() < 10);
    map.on('zoomend', toggleBadges);
    map.on('zoomend', () => retierRef.current());
    toggleBadges();
    map.on('click', (e: L.LeafletMouseEvent) => {
      const pick = onPickRef.current;
      if (pick) pick({ lat: e.latlng.lat, lon: e.latlng.lng });
      else onBackgroundClickRef.current();
    });
    report();
    // 全画面にしたときなど、入れ物の大きさが変わったら地図を描き直す
    const resize = new ResizeObserver(() => map.invalidateSize());
    resize.observe(containerRef.current);
    mapRef.current = map;
    layerRef.current = L.layerGroup().addTo(map);
    return () => {
      resize.disconnect();
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const layer = layerRef.current;
    if (!layer) return;
    layer.clearLayers();
    tierRef.current.clear();
    markersRef.current.clear();
    kindRef.current.clear();
    placesRef.current.clear();
    // Tab で移る順番を、地図上の見た目の順（北から南、同じ高さなら西から東）にそろえる
    const ordered = [...places].sort((a, b) => b.lat - a.lat || a.lon - b.lon);
    for (const place of ordered) {
      const kind: MarkerKind = {
        genre: place.genre,
        category: Category.of(place),
        isSubmission: place.discounts.every((d) => d.origin === 'submission'),
        badge: priceBadge(place),
        label: `${place.name}（${Genre.info(place.genre).label}${badgeLabel(priceBadge(place))}）`,
      };
      const marker = L.marker([place.lat, place.lon], { icon: markerIcon(kind, false), riseOnHover: true });
      marker.bindTooltip(place.name, { direction: 'top' });
      marker.on('click', () => {
        // 選んだままの場所を押したときは、閉じた吹き出しを開き直す
        if (prevSelectedRef.current === place.id) openPopup(place.id);
        else onSelectRef.current(place.id);
      });
      // キーボードで移動したときに、読み上げで場所の名前がわかるようにする
      marker.on('add', () => marker.getElement()?.setAttribute('aria-label', kind.label));
      marker.addTo(layer);
      markersRef.current.set(place.id, marker);
      kindRef.current.set(place.id, kind);
      placesRef.current.set(place.id, place);
    }
    // 無料の場所を先に、あとは ID から決まる順に。北や西の場所ばかりが大きく出ないようにする
    priorityRef.current = [...places]
      .sort((a, b) =>
        Number(b.discounts.some((d) => d.target === 'disabled' && d.free))
          - Number(a.discounts.some((d) => d.target === 'disabled' && d.free))
        || stableHash(a.id) - stableHash(b.id)
      )
      .map((p) => p.id);
    const selected = prevSelectedRef.current;
    if (selected) setSelected(selected, true);
    retier();
  }, [places]);

  useEffect(() => {
    const prev = prevSelectedRef.current;
    if (prev && prev !== selectedId) {
      setSelected(prev, false);
    }
    prevSelectedRef.current = selectedId;
    if (!selectedId) {
      mapRef.current?.closePopup();
      return;
    }
    setSelected(selectedId, true);
    retier();
    const marker = markersRef.current.get(selectedId);
    const map = mapRef.current;
    if (!marker || !map) return;
    if (!isUncovered(map, marker.getLatLng()) || map.getZoom() < 12) {
      centerOn(map, marker.getLatLng(), Math.max(map.getZoom(), 14));
    }
    map.closePopup();
    openPopup(selectedId);
  }, [selectedId]);

  // 下に重なる部品が高くなって、選んだ場所が隠れたら見える所まで動かす（スマホで詳細を出したときなど）
  const prevCoveredRef = useRef(coveredHeight);
  useEffect(() => {
    const grew = coveredHeight > prevCoveredRef.current;
    prevCoveredRef.current = coveredHeight;
    const map = mapRef.current;
    const marker = selectedId ? markersRef.current.get(selectedId) : undefined;
    if (grew && map && marker && !isUncovered(map, marker.getLatLng())) {
      centerOn(map, marker.getLatLng(), map.getZoom());
    }
  }, [coveredHeight]);

  // スマホと PC を行き来したら、吹き出しを出すかどうかを合わせる
  useEffect(() => {
    mapRef.current?.closePopup();
    if (showPopup && prevSelectedRef.current) openPopup(prevSelectedRef.current);
  }, [showPopup]);

  useEffect(() => {
    const map = mapRef.current;
    if (focus && map) centerOn(map, [focus.center.lat, focus.center.lon], focus.zoom);
  }, [focus]);

  useEffect(() => {
    if (!fit) return;
    const { south, west, north, east } = fit.bounds;
    mapRef.current?.fitBounds(
      [
        [south, west],
        [north, east],
      ],
      {
        paddingTopLeft: [32, 32 + coveredTopRef.current],
        paddingBottomRight: [32, 32 + coveredRef.current],
        maxZoom: 15,
      },
    );
  }, [fit]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    userMarkerRef.current?.remove();
    userMarkerRef.current = null;
    if (userLocation) {
      userMarkerRef.current = L.circleMarker([userLocation.lat, userLocation.lon], {
        radius: 7,
        color: '#ffffff',
        weight: 3,
        fillColor: '#0877d7',
        fillOpacity: 1,
      })
        .bindTooltip('現在地')
        .addTo(map);
    }
  }, [userLocation]);

  useEffect(() => {
    containerRef.current?.classList.toggle('picking', onPick !== undefined);
  }, [onPick]);

  return (
    <div
      ref={containerRef}
      className='h-full w-full'
      role='application'
      aria-label='障害者割引が使える場所の地図'
    />
  );
};
