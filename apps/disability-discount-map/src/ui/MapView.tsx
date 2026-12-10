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
const markerIcon = ({ genre, category, isSubmission, badge }: MarkerKind, selected: boolean): L.DivIcon => {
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

// 近くに大きく出した場所があるときの小さな点（直径 12px）。投稿は白抜き＋破線
const dotStyle = ({ genre, isSubmission }: MarkerKind): L.CircleMarkerOptions => ({
  radius: 5.25,
  weight: 1.5,
  opacity: 1,
  fillOpacity: 1,
  color: isSubmission ? GENRE_COLORS[genre] : '#ffffff',
  fillColor: isSubmission ? '#ffffff' : GENRE_COLORS[genre],
  dashArray: isSubmission ? '2 2' : undefined,
});

const toKind = (place: Place): MarkerKind => {
  const badge = priceBadge(place);
  return {
    genre: place.genre,
    category: Category.of(place),
    isSubmission: place.discounts.every((d) => d.origin === 'submission'),
    badge,
    label: `${place.name}（${Genre.info(place.genre).label}${badgeLabel(badge)}）`,
  };
};

/**
 * 1 つの場所の描き方。
 * 何千もの場所をすべて DOM のマーカーにすると、地図を動かすたびにすべての位置を計算し直して重くなる。
 * そこで、どの場所も小さな点を 1 枚の canvas に描き（dot）、アイコンと値札を出す場所（tier が full）のうち
 * 画面の近くにあるものだけを DOM のマーカー（marker）にする。
 */
type Entry = {
  place: Place;
  kind: MarkerKind;
  dot: L.CircleMarker;
  marker: L.Marker | undefined;
  /** marker に今出しているのが選んだときのアイコンか */
  markerSelected: boolean;
};

/** 画面の外のどこまでを DOM のマーカーにしておくか（画面の幅・高さに対する割合）。少し動かしただけで欠けないように */
const MARKER_PAD = 0.5;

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
  const dotLayerRef = useRef<L.LayerGroup | null>(null);
  const markerLayerRef = useRef<L.LayerGroup | null>(null);
  const rendererRef = useRef<L.Canvas | null>(null);
  const entriesRef = useRef(new Map<string, Entry>());
  const prevSelectedRef = useRef<string | undefined>(undefined);
  const tierRef = useRef<ReadonlyMap<string, Tier>>(new Map());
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
    markerLayerRef.current?.eachLayer((layer) => {
      const marker = layer as L.Marker;
      marker.getElement()?.setAttribute('tabindex', bounds.contains(marker.getLatLng()) ? '0' : '-1');
    });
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
    const place = entriesRef.current.get(id)?.place;
    if (!map || !place || !showPopupRef.current) return;
    L.popup({
      maxWidth: 320,
      // 選んだマーカー（40px）の上端に吹き出しの先を合わせる
      offset: L.point(0, 7 - 20),
      // 上に浮かぶ検索バーやジャンルの下に吹き出しが潜らないようにする
      autoPanPaddingTopLeft: L.point(8, coveredTopRef.current + 8),
    })
      .setLatLng([place.lat, place.lon])
      .setContent(buildPopup(place, popupActionsRef.current))
      .openOn(map);
  };

  const onMarkerClick = (id: string) => {
    // 選んだままの場所を押したときは、閉じた吹き出しを開き直す
    if (prevSelectedRef.current === id) openPopup(id);
    else onSelectRef.current(id);
  };

  // アイコンを出す場所のうち、画面の近くにあるものだけを DOM のマーカーにする。地図を動かし終えるたびに呼ぶ
  const syncMarkers = () => {
    const map = mapRef.current;
    const layer = markerLayerRef.current;
    if (!map || !layer) return;
    const area = map.getBounds().pad(MARKER_PAD);
    const selected = prevSelectedRef.current;
    for (const [id, entry] of entriesRef.current) {
      const isSelected = id === selected;
      const wanted = isSelected
        || (tierRef.current.get(id) === 'full' && area.contains([entry.place.lat, entry.place.lon]));
      if (!wanted) {
        if (entry.marker && layer.hasLayer(entry.marker)) layer.removeLayer(entry.marker);
        continue;
      }
      if (!entry.marker) {
        const marker = L.marker([entry.place.lat, entry.place.lon], {
          icon: markerIcon(entry.kind, isSelected),
          riseOnHover: true,
        });
        marker.bindTooltip(entry.place.name, { direction: 'top' });
        marker.on('click', () => onMarkerClick(id));
        // キーボードで移動したときに、読み上げで場所の名前がわかるようにする
        marker.on('add', () => marker.getElement()?.setAttribute('aria-label', entry.kind.label));
        entry.marker = marker;
        entry.markerSelected = isSelected;
      } else if (entry.markerSelected !== isSelected) {
        entry.marker.setIcon(markerIcon(entry.kind, isSelected));
        entry.marker.getElement()?.setAttribute('aria-label', entry.kind.label);
        entry.markerSelected = isSelected;
      }
      entry.marker.setZIndexOffset(isSelected ? 1000 : 100);
      if (!layer.hasLayer(entry.marker)) layer.addLayer(entry.marker);
    }
    syncTabIndex();
  };
  const syncMarkersRef = useRef(syncMarkers);
  syncMarkersRef.current = syncMarkers;

  // 今の縮尺で、どの場所を大きく出すかを決め直す。位置は縮尺だけで決まるので、地図を動かしただけでは変わらない
  const retier = () => {
    const map = mapRef.current;
    if (!map) return;
    const zoom = map.getZoom();
    const selected = prevSelectedRef.current;
    const ids = selected !== undefined && entriesRef.current.has(selected)
      ? [selected, ...priorityRef.current.filter((id) => id !== selected)]
      : priorityRef.current;
    const points = ids.flatMap((id) => {
      const entry = entriesRef.current.get(id);
      if (!entry) return [];
      const p = map.project([entry.place.lat, entry.place.lon], zoom);
      return [{ id, x: p.x, y: p.y }];
    });
    tierRef.current = declutter(points, zoom >= SHOW_ALL_ZOOM ? 0 : MARKER_SPACING);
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
    map.on('moveend', () => syncMarkersRef.current());
    // 広域では札が重なって読めないので、ある程度寄ったときだけ出す
    const toggleBadges = () => containerRef.current?.classList.toggle('hide-badges', map.getZoom() < 10);
    map.on('zoomend', toggleBadges);
    // zoomend のあとに moveend も来るので、マーカーはそこで出し直す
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
    // 押せる広さを点より広く取る（tolerance）
    rendererRef.current = L.canvas({ padding: MARKER_PAD, tolerance: 6 });
    dotLayerRef.current = L.layerGroup().addTo(map);
    markerLayerRef.current = L.layerGroup().addTo(map);
    return () => {
      resize.disconnect();
      map.remove();
      mapRef.current = null;
      dotLayerRef.current = null;
      markerLayerRef.current = null;
      rendererRef.current = null;
      entriesRef.current.clear();
    };
  }, []);

  // 絞り込みを変えたときは、前と同じ場所の点とマーカーを使い回し、増えた・減った分だけを足し引きする
  useEffect(() => {
    const dotLayer = dotLayerRef.current;
    const markerLayer = markerLayerRef.current;
    const renderer = rendererRef.current;
    if (!dotLayer || !markerLayer || !renderer) return;
    const next = new Map<string, Place>(places.map((p) => [p.id, p]));
    for (const [id, entry] of entriesRef.current) {
      if (next.get(id) === entry.place) continue;
      dotLayer.removeLayer(entry.dot);
      if (entry.marker) markerLayer.removeLayer(entry.marker);
      entriesRef.current.delete(id);
    }
    // 北から南、同じ高さなら西から東の順に足す（マーカーに Tab で移る順番を、地図上の見た目の順にそろえる）
    const added = places.filter((p) => !entriesRef.current.has(p.id)).sort((a, b) => b.lat - a.lat || a.lon - b.lon);
    for (const place of added) {
      const kind = toKind(place);
      const dot = L.circleMarker([place.lat, place.lon], { ...dotStyle(kind), renderer });
      dot.bindTooltip(place.name, { direction: 'top', offset: [0, -4] });
      dot.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        onMarkerClick(place.id);
      });
      dot.addTo(dotLayer);
      entriesRef.current.set(place.id, { place, kind, dot, marker: undefined, markerSelected: false });
    }
    // 無料の場所を先に、あとは ID から決まる順に。北や西の場所ばかりが大きく出ないようにする
    priorityRef.current = [...places]
      .sort((a, b) =>
        Number(b.discounts.some((d) => d.target === 'disabled' && d.free))
          - Number(a.discounts.some((d) => d.target === 'disabled' && d.free))
        || stableHash(a.id) - stableHash(b.id)
      )
      .map((p) => p.id);
    retier();
    syncMarkers();
  }, [places]);

  useEffect(() => {
    prevSelectedRef.current = selectedId;
    retier();
    syncMarkers();
    if (!selectedId) {
      mapRef.current?.closePopup();
      return;
    }
    const place = entriesRef.current.get(selectedId)?.place;
    const map = mapRef.current;
    if (!place || !map) return;
    const at = L.latLng(place.lat, place.lon);
    if (!isUncovered(map, at) || map.getZoom() < 12) {
      centerOn(map, at, Math.max(map.getZoom(), 14));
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
    const place = selectedId ? entriesRef.current.get(selectedId)?.place : undefined;
    if (grew && map && place && !isUncovered(map, L.latLng(place.lat, place.lon))) {
      centerOn(map, [place.lat, place.lon], map.getZoom());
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
