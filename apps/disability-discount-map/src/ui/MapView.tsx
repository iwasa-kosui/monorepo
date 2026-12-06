import L from 'leaflet';
import { useEffect, useRef } from 'react';

import { Genre } from '../domain/genre.ts';
import type { Place } from '../domain/place.ts';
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
  userLocation: LatLon | undefined;
  popupActions: PopupActions;
  /** 投稿する場所を選んでいるときだけ渡す */
  onPick: ((at: LatLon) => void) | undefined;
}>;

const JAPAN_CENTER: L.LatLngTuple = [36.2, 138.0];

export const MapView = (
  { places, selectedId, onSelect, onBoundsChange, focus, userLocation, popupActions, onPick }: Props,
) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const markersRef = useRef(new Map<string, L.CircleMarker>());
  const userMarkerRef = useRef<L.CircleMarker | null>(null);
  const onSelectRef = useRef(onSelect);
  const onBoundsChangeRef = useRef(onBoundsChange);
  const popupActionsRef = useRef(popupActions);
  const onPickRef = useRef(onPick);
  onSelectRef.current = onSelect;
  onBoundsChangeRef.current = onBoundsChange;
  popupActionsRef.current = popupActions;
  onPickRef.current = onPick;

  useEffect(() => {
    if (!containerRef.current) return;
    const map = L.map(containerRef.current, { center: JAPAN_CENTER, zoom: 5 });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);
    const report = () => {
      const b = map.getBounds();
      onBoundsChangeRef.current({ south: b.getSouth(), west: b.getWest(), north: b.getNorth(), east: b.getEast() });
    };
    map.on('moveend', report);
    map.on('click', (e: L.LeafletMouseEvent) => onPickRef.current?.({ lat: e.latlng.lat, lon: e.latlng.lng }));
    report();
    mapRef.current = map;
    layerRef.current = L.layerGroup().addTo(map);
    return () => {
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
    for (const place of places) {
      const info = Genre.info(place.genre);
      const isSubmission = place.discounts.every((d) => d.origin === 'submission');
      const marker = L.circleMarker([place.lat, place.lon], {
        radius: 9,
        color: isSubmission ? info.color : '#ffffff',
        weight: isSubmission ? 3 : 2,
        dashArray: isSubmission ? '3 3' : undefined,
        fillColor: isSubmission ? '#ffffff' : info.color,
        fillOpacity: 0.95,
      });
      marker.bindPopup(() => buildPopup(place, popupActionsRef.current), { maxWidth: 320 });
      marker.bindTooltip(place.name, { direction: 'top', offset: [0, -8] });
      marker.on('click', () => onSelectRef.current(place.id));
      marker.addTo(layer);
      markersRef.current.set(place.id, marker);
    }
  }, [places]);

  useEffect(() => {
    if (!selectedId) return;
    const marker = markersRef.current.get(selectedId);
    const map = mapRef.current;
    if (!marker || !map) return;
    if (!map.getBounds().contains(marker.getLatLng()) || map.getZoom() < 12) {
      map.setView(marker.getLatLng(), Math.max(map.getZoom(), 14));
    }
    marker.bringToFront();
    marker.openPopup();
  }, [selectedId]);

  useEffect(() => {
    if (focus) mapRef.current?.setView([focus.center.lat, focus.center.lon], focus.zoom);
  }, [focus]);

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
        fillColor: '#2563eb',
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
