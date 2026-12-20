import L from 'leaflet';
import { useEffect, useRef } from 'react';
import { JUTIAPA_MAP_CENTER } from '../shared/catalogs.ts';
import { BRAND_MAP_COLORS } from '../shared/verified-stations.ts';
import type { Station } from '../shared/types.ts';
import { formatDateGt, formatGtq } from '../lib/format.ts';
import type { GeoPosition } from '../lib/geo.ts';
import type { MemDepartmentReference } from '../lib/mem-reference.ts';
import { BrandLogo, getBrandPinHtml } from './BrandLogo.tsx';

interface StationMapProps {
  stations: Station[];
  selectedStationId?: string | null;
  onSelectStation?: (station: Station) => void;
  userLocation?: GeoPosition | null;
  focusUserLocationKey?: number;
  memReference?: MemDepartmentReference | null;
}

/**
 * Mapa interactivo gratuito (Leaflet + OpenStreetMap) con marcadores
 * diferenciados por color e inicial de marca (Shell, Texaco, Uno, Puma, etc.)
 * y marcador opcional de la ubicación GPS del usuario.
 */
export function StationMap({
  stations,
  selectedStationId,
  onSelectStation,
  userLocation = null,
  focusUserLocationKey = 0,
  memReference = null,
}: StationMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const userLayerRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: JUTIAPA_MAP_CENTER,
      zoom: 12,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    layerRef.current = L.layerGroup().addTo(map);
    userLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
      userLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const userLayer = userLayerRef.current;
    if (!map || !userLayer) return;

    userLayer.clearLayers();
    if (!userLocation) return;

    const pos: [number, number] = [userLocation.latitude, userLocation.longitude];
    L.circle(pos, {
      radius: Math.max(userLocation.accuracy, 25),
      color: '#2563EB',
      weight: 1.5,
      fillColor: '#3B82F6',
      fillOpacity: 0.12,
      interactive: false,
    }).addTo(userLayer);

    L.circleMarker(pos, {
      radius: 7,
      fillColor: '#2563EB',
      color: '#FFFFFF',
      weight: 2.5,
      opacity: 1,
      fillOpacity: 1,
    })
      .bindPopup('Tu ubicación actual')
      .addTo(userLayer);
  }, [userLocation]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !userLocation || focusUserLocationKey === 0) return;
    map.setView([userLocation.latitude, userLocation.longitude], 14, { animate: true });
  }, [focusUserLocationKey, userLocation]);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    const mappable = stations.filter(
      (s) => s.latitude !== null && s.longitude !== null && s.coordinates_verified
    );

    if (mappable.length === 0) {
      if (!userLocation) {
        map.setView(JUTIAPA_MAP_CENTER, 11);
      }
      return;
    }

    const bounds: L.LatLngExpression[] = [];

    for (const station of mappable) {
      const pos: [number, number] = [station.latitude!, station.longitude!];
      bounds.push(pos);
      const isSelected = station.id === selectedStationId;
      const brandStyle = BRAND_MAP_COLORS[station.brand_id] ?? {
        color: '#475569',
        short: 'G',
        label: station.brand_name ?? 'Estación',
      };

      const size = isSelected ? 40 : 34;
      const icon = L.divIcon({
        className: 'fuelgt-brand-pin',
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
        popupAnchor: [0, -size / 2],
        html: getBrandPinHtml(station.brand_id, size, isSelected),
      });

      const marker = L.marker(pos, { icon, title: station.commercial_name });

      const container = document.createElement('div');
      container.style.fontFamily = 'DM Sans, sans-serif';
      container.style.minWidth = '195px';

      const brandTag = document.createElement('div');
      brandTag.style.fontSize = '10px';
      brandTag.style.fontWeight = '700';
      brandTag.style.color = brandStyle.color;
      brandTag.style.textTransform = 'uppercase';
      brandTag.style.letterSpacing = '0.04em';
      brandTag.textContent = station.brand_name ?? brandStyle.label;
      container.appendChild(brandTag);

      const titleEl = document.createElement('div');
      titleEl.style.fontWeight = '700';
      titleEl.style.fontSize = '13px';
      titleEl.style.color = '#0F172A';
      titleEl.style.marginTop = '1px';
      titleEl.textContent = station.commercial_name;
      container.appendChild(titleEl);

      const metaEl = document.createElement('div');
      metaEl.style.fontSize = '11px';
      metaEl.style.color = '#475569';
      metaEl.style.marginTop = '2px';
      metaEl.textContent = station.address || station.municipality_name || '';
      container.appendChild(metaEl);

      const hasPrices = Boolean(
        station.latest_prices?.superior ||
          station.latest_prices?.regular ||
          station.latest_prices?.diesel
      );

      const priceEl = document.createElement('div');
      priceEl.style.fontSize = '11px';
      priceEl.style.marginTop = '8px';
      priceEl.style.paddingTop = '6px';
      priceEl.style.borderTop = '1px solid #E2E6EA';
      if (hasPrices) {
        priceEl.style.fontFamily = 'IBM Plex Mono, monospace';
        priceEl.style.color = '#0F172A';
        priceEl.textContent = `S: ${formatGtq(station.latest_prices?.superior?.price_gtq_gallon)} · R: ${formatGtq(station.latest_prices?.regular?.price_gtq_gallon)} · D: ${formatGtq(station.latest_prices?.diesel?.price_gtq_gallon)}`;
      } else if (memReference && (memReference.superior || memReference.regular || memReference.diesel)) {
        const refLabel = document.createElement('div');
        refLabel.style.fontSize = '10px';
        refLabel.style.fontWeight = '700';
        refLabel.style.color = '#1D4ED8';
        refLabel.style.marginBottom = '2px';
        refLabel.textContent = memReference.observed_at
          ? `Ref. MEM Jutiapa (${formatDateGt(memReference.observed_at)})`
          : 'Ref. MEM Jutiapa';
        priceEl.appendChild(refLabel);

        const refPrices = document.createElement('div');
        refPrices.style.fontFamily = 'IBM Plex Mono, monospace';
        refPrices.style.fontWeight = '600';
        refPrices.style.color = '#0F172A';
        refPrices.textContent = `S: ${formatGtq(memReference.superior?.price_gtq_gallon)} · R: ${formatGtq(memReference.regular?.price_gtq_gallon)} · D: ${formatGtq(memReference.diesel?.price_gtq_gallon)}`;
        priceEl.appendChild(refPrices);

        const refNote = document.createElement('div');
        refNote.style.fontSize = '10px';
        refNote.style.color = '#64748B';
        refNote.style.marginTop = '2px';
        refNote.textContent = 'Promedio departamental · sin reporte individual aún';
        priceEl.appendChild(refNote);
      } else {
        priceEl.style.color = '#64748B';
        priceEl.textContent = 'Sin precio individual reportado aún';
      }
      container.appendChild(priceEl);

      const osmLink = document.createElement('a');
      osmLink.href = `https://www.openstreetmap.org/?mlat=${station.latitude}&mlon=${station.longitude}#map=17/${station.latitude}/${station.longitude}`;
      osmLink.target = '_blank';
      osmLink.rel = 'noopener noreferrer';
      osmLink.style.display = 'inline-block';
      osmLink.style.marginTop = '6px';
      osmLink.style.fontSize = '11px';
      osmLink.style.fontWeight = '600';
      osmLink.style.color = '#1D4ED8';
      osmLink.textContent = 'Ver ubicación en OpenStreetMap →';
      container.appendChild(osmLink);

      marker.bindPopup(container);
      marker.on('click', () => onSelectStation?.(station));
      marker.addTo(layer);
    }

    if (userLocation && focusUserLocationKey > 0) {
      return;
    }

    if (bounds.length === 1) {
      map.setView(bounds[0], 15);
    } else if (bounds.length > 1) {
      map.fitBounds(L.latLngBounds(bounds), { padding: [32, 32], maxZoom: 14 });
    }
  }, [stations, selectedStationId, onSelectStation, userLocation, focusUserLocationKey, memReference]);

  const activeLegendBrands = Object.entries(BRAND_MAP_COLORS).filter(([brandId]) =>
    stations.some((s) => s.brand_id === brandId && s.coordinates_verified)
  );

  return (
    <div className="overflow-hidden rounded-2xl border border-[#E2E6EA] bg-white">
      <div ref={containerRef} className="h-[360px] w-full sm:h-[420px]" />
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E6EA] bg-[#FAFBFC] px-4 py-2.5 text-[11px] text-[#475569]">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          {activeLegendBrands.map(([id, b]) => (
            <span key={id} className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <BrandLogo brandId={id} size={18} />
              <span className="font-medium text-[#334155]">{b.label}</span>
            </span>
          ))}
          {userLocation && (
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span
                className="inline-block h-3 w-3 rounded-full border-2 border-white bg-[#2563EB] shadow-xs"
                aria-hidden="true"
              />
              <span className="font-medium text-[#1E40AF]">Tu ubicación</span>
            </span>
          )}
        </div>
        <span className="font-mono text-[11px] text-[#64748B]">
          {stations.filter((s) => s.coordinates_verified).length} ubicación(es) verificada(s)
        </span>
      </div>
    </div>
  );
}
