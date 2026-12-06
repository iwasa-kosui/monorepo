import L from 'leaflet';
import { useEffect, useRef } from 'react';

import { Genre, type GenreId } from '../domain/genre.ts';
import type { Place } from '../domain/place.ts';
import { type PriceBadge, priceBadge } from '../domain/summary.ts';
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
}>;

// 最初は東京（23 区と多摩の東部）を映す
const TOKYO: L.LatLngBoundsLiteral = [
  [35.58, 139.4],
  [35.8, 139.88],
];

const escapeHtml = (s: string): string => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const badgeLabel = (badge: PriceBadge | undefined): string => (badge ? `、本人${badge.text}` : '');

type MarkerKind = Readonly<{ genre: GenreId; isSubmission: boolean; label: string; badge: PriceBadge | undefined }>;

// ジャンルはアイコンの形と色で見分ける（色だけに頼らない）。
// 投稿は白抜き＋破線、選んだ場所は大きくして黒で縁取る（見た目は index.css の .place-marker）
const markerIcon = ({ genre, isSubmission, badge }: MarkerKind, selected: boolean): L.DivIcon => {
  const size = selected ? 40 : 30;
  const classes = ['place-marker', isSubmission && 'is-submission', selected && 'is-selected'].filter(Boolean);
  return L.divIcon({
    className: classes.join(' '),
    html: `<span class="place-marker-body" style="--genre-color:${GENRE_COLORS[genre]}">${genreIconSvg(genre)}</span>${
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
  }: Props,
) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const markersRef = useRef(new Map<string, L.Marker>());
  const kindRef = useRef(new Map<string, MarkerKind>());
  const prevSelectedRef = useRef<string | undefined>(undefined);
  const userMarkerRef = useRef<L.CircleMarker | null>(null);
  const onSelectRef = useRef(onSelect);
  const onBoundsChangeRef = useRef(onBoundsChange);
  const popupActionsRef = useRef(popupActions);
  const onPickRef = useRef(onPick);
  const coveredRef = useRef(coveredHeight);
  const onUserPanRef = useRef(onUserPan);
  const coveredTopRef = useRef(coveredTop);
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

  const isUncovered = (map: L.Map, at: L.LatLng): boolean => {
    const p = map.latLngToContainerPoint(at);
    const size = map.getSize();
    return p.x >= 0 && p.y >= coveredTopRef.current && p.x <= size.x && p.y <= size.y - coveredRef.current;
  };

  const setSelected = (id: string, selected: boolean) => {
    const marker = markersRef.current.get(id);
    const kind = kindRef.current.get(id);
    if (!marker || !kind) return;
    marker.setIcon(markerIcon(kind, selected));
    marker.getElement()?.setAttribute('aria-label', kind.label);
    marker.setZIndexOffset(selected ? 1000 : 0);
    syncTabIndex();
  };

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
    toggleBadges();
    map.on('click', (e: L.LeafletMouseEvent) => onPickRef.current?.({ lat: e.latlng.lat, lon: e.latlng.lng }));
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
    markersRef.current.clear();
    kindRef.current.clear();
    // Tab で移る順番を、地図上の見た目の順（北から南、同じ高さなら西から東）にそろえる
    const ordered = [...places].sort((a, b) => b.lat - a.lat || a.lon - b.lon);
    for (const place of ordered) {
      const kind: MarkerKind = {
        genre: place.genre,
        isSubmission: place.discounts.every((d) => d.origin === 'submission'),
        badge: priceBadge(place),
        label: `${place.name}（${Genre.info(place.genre).label}${badgeLabel(priceBadge(place))}）`,
      };
      const marker = L.marker([place.lat, place.lon], { icon: markerIcon(kind, false), riseOnHover: true });
      marker.bindPopup(() => buildPopup(place, popupActionsRef.current), {
        maxWidth: 320,
        // 上に浮かぶ検索バーやジャンルの下に吹き出しが潜らないようにする
        autoPanPaddingTopLeft: L.point(8, coveredTopRef.current + 8),
      });
      marker.bindTooltip(place.name, { direction: 'top' });
      marker.on('click', () => onSelectRef.current(place.id));
      // キーボードで移動したときに、読み上げで場所の名前がわかるようにする
      marker.on('add', () => marker.getElement()?.setAttribute('aria-label', kind.label));
      marker.addTo(layer);
      markersRef.current.set(place.id, marker);
      kindRef.current.set(place.id, kind);
    }
    const selected = prevSelectedRef.current;
    if (selected) setSelected(selected, true);
    syncTabIndex();
  }, [places]);

  useEffect(() => {
    const prev = prevSelectedRef.current;
    if (prev && prev !== selectedId) {
      setSelected(prev, false);
    }
    prevSelectedRef.current = selectedId;
    if (!selectedId) return;
    setSelected(selectedId, true);
    const marker = markersRef.current.get(selectedId);
    const map = mapRef.current;
    if (!marker || !map) return;
    if (!isUncovered(map, marker.getLatLng()) || map.getZoom() < 12) {
      centerOn(map, marker.getLatLng(), Math.max(map.getZoom(), 14));
    }
    marker.openPopup();
  }, [selectedId]);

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

  // 上に浮かぶ部品の高さが変わったら、吹き出しを開いたときの寄せ方も合わせる
  useEffect(() => {
    for (const marker of markersRef.current.values()) {
      const popup = marker.getPopup();
      if (popup) popup.options.autoPanPaddingTopLeft = L.point(8, coveredTop + 8);
    }
  }, [coveredTop, places]);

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
