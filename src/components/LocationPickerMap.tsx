import L from 'leaflet';
import { useEffect, useRef } from 'react';
import { JUTIAPA_MAP_CENTER } from '../shared/catalogs.ts';

interface LocationPickerMapProps {
  latitude: number | null;
  longitude: number | null;
  onChange: (latitude: number, longitude: number) => void;
  focusKey?: number;
}

/**
 * Mapa interactivo para fijar o ajustar la ubicación de una estación
 * tocando/haciendo clic directamente sobre el mapa.
 */
export function LocationPickerMap({
  latitude,
  longitude,
  onChange,
  focusKey = 0,
}: LocationPickerMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.CircleMarker | null>(null);
  const onChangeRef = useRef(onChange);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialCenter: [number, number] =
      latitude !== null && longitude !== null ? [latitude, longitude] : JUTIAPA_MAP_CENTER;

    const map = L.map(containerRef.current, {
      center: initialCenter,
      zoom: latitude !== null && longitude !== null ? 16 : 12,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    map.on('click', (event: L.LeafletMouseEvent) => {
      const lat = Number(event.latlng.lat.toFixed(6));
      const lng = Number(event.latlng.lng.toFixed(6));
      onChangeRef.current(lat, lng);
    });

    mapRef.current = map;

    // Asegura el cálculo correcto del viewport cuando el mapa se abre dentro de un modal/sheet
    const timer = window.setTimeout(() => {
      map.invalidateSize();
    }, 180);

    return () => {
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (latitude === null || longitude === null) {
      if (markerRef.current) {
        markerRef.current.remove();
        markerRef.current = null;
      }
      return;
    }

    const latLng: [number, number] = [latitude, longitude];
    if (!markerRef.current) {
      markerRef.current = L.circleMarker(latLng, {
        radius: 10,
        fillColor: '#0F5C4D',
        color: '#FFFFFF',
        weight: 3,
        opacity: 1,
        fillOpacity: 1,
      }).addTo(map);
    } else {
      markerRef.current.setLatLng(latLng);
    }
  }, [latitude, longitude]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || latitude === null || longitude === null || focusKey === 0) return;
    map.setView([latitude, longitude], Math.max(map.getZoom(), 16), { animate: true });
  }, [focusKey, latitude, longitude]);

  return (
    <div className="overflow-hidden rounded-xl border border-[#CBD2D9] bg-[#F8FAFC]">
      <div ref={containerRef} className="h-[220px] w-full sm:h-[250px]" />
      <div className="border-t border-[#E2E6EA] bg-[#FAFBFC] px-3 py-1.5 text-[11px] text-[#475569]">
        Toca cualquier punto del mapa para fijar o ajustar la ubicación exacta de la estación.
      </div>
    </div>
  );
}
