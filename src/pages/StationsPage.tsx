import { useQuery } from '@tanstack/react-query';
import {
  CheckCircle2,
  Crosshair,
  ExternalLink,
  Loader2,
  MapPin,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AddStationSheet } from '../components/AddStationSheet.tsx';
import { BrandLogo } from '../components/BrandLogo.tsx';
import { EmptyState } from '../components/EmptyState.tsx';
import { StationMap } from '../components/StationMap.tsx';
import { TrustBadge } from '../components/TrustBadge.tsx';
import { usePreferences } from '../context/PreferencesContext.tsx';
import { apiRequest, buildQueryString } from '../lib/api.ts';
import { formatDateGt, formatGtq, modalityLabel } from '../lib/format.ts';
import {
  distanceKm,
  formatDistanceKm,
  getCurrentBrowserPosition,
  type GeoPosition,
} from '../lib/geo.ts';
import { formatMemDelta, pickLatestMemReference } from '../lib/mem-reference.ts';
import { BRAND_MAP_COLORS } from '../shared/verified-stations.ts';
import type {
  Brand,
  Municipality,
  OfficialPriceRecord,
  PaginatedResponse,
  Station,
  StationPriceRecord,
} from '../shared/types.ts';

interface CatalogsResponse {
  brands: Brand[];
  municipalities: Municipality[];
}

export function StationsPage() {
  const { preferences } = usePreferences();
  const [search, setSearch] = useState('');
  const [municipalityId, setMunicipalityId] = useState('');
  const [brandId, setBrandId] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [addSheetOpen, setAddSheetOpen] = useState(false);
  const [userLocation, setUserLocation] = useState<GeoPosition | null>(null);
  const [focusUserKey, setFocusUserKey] = useState(0);
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [addedBanner, setAddedBanner] = useState<string | null>(null);

  const { data: catalogs } = useQuery({
    queryKey: ['catalogs'],
    queryFn: () => apiRequest<CatalogsResponse>('/catalogs'),
  });

  // Cargar todas las estaciones del departamento para calcular conteos reales por marca
  const allStationsQuery = useQuery({
    queryKey: ['stations-all-jutiapa'],
    queryFn: () =>
      apiRequest<PaginatedResponse<Station>>('/stations?department_id=dep-22&page_size=200'),
  });

  const { data: stationsData, isLoading } = useQuery({
    queryKey: ['stations', municipalityId, brandId, search],
    queryFn: () =>
      apiRequest<PaginatedResponse<Station>>(
        `/stations${buildQueryString({
          department_id: 'dep-22',
          municipality_id: municipalityId || undefined,
          brand_id: brandId || undefined,
          search: search.trim() || undefined,
          page_size: 100,
        })}`
      ),
  });

  const memRefQuery = useQuery({
    queryKey: ['mem-reference-jutiapa'],
    queryFn: () =>
      apiRequest<PaginatedResponse<OfficialPriceRecord>>(
        '/prices/official?department_id=dep-22&page_size=20'
      ),
  });

  const memReference = useMemo(
    () => pickLatestMemReference(memRefQuery.data?.items ?? []),
    [memRefQuery.data?.items]
  );
  const hasMemReference =
    preferences.showMemBaseline &&
    Boolean(memReference.superior || memReference.regular || memReference.diesel);

  const detailQuery = useQuery({
    queryKey: ['station-detail', selectedId],
    queryFn: () =>
      apiRequest<{ station: Station; history: StationPriceRecord[] }>(`/stations/${selectedId}`),
    enabled: Boolean(selectedId),
  });

  const rawStations = stationsData?.items ?? [];
  const allStations = allStationsQuery.data?.items ?? [];
  const jutiapaMunicipalities = (catalogs?.municipalities ?? []).filter(
    (m) => m.department_id === 'dep-22'
  );

  const stationsWithDistance = useMemo(() => {
    const mapped = rawStations.map((station) => {
      const dist =
        userLocation && station.latitude !== null && station.longitude !== null
          ? distanceKm(
              userLocation.latitude,
              userLocation.longitude,
              station.latitude,
              station.longitude
            )
          : null;
      return { station, distance: dist };
    });

    if (userLocation) {
      mapped.sort((a, b) => {
        if (a.distance === null && b.distance === null) return 0;
        if (a.distance === null) return 1;
        if (b.distance === null) return -1;
        return a.distance - b.distance;
      });
    }

    return mapped;
  }, [rawStations, userLocation]);

  const stations = stationsWithDistance.map((item) => item.station);

  const brandChips = (catalogs?.brands ?? [])
    .map((b) => ({
      id: b.id,
      name: b.name,
      count: allStations.filter((s) => s.brand_id === b.id).length,
      color: BRAND_MAP_COLORS[b.id]?.color ?? '#475569',
    }))
    .filter((b) => b.count > 0);

  async function handleLocateMe() {
    setGeoError(null);
    setGeoLoading(true);
    try {
      const pos = await getCurrentBrowserPosition();
      setUserLocation(pos);
      setFocusUserKey((k) => k + 1);
    } catch (err) {
      setGeoError(err instanceof Error ? err.message : 'No se pudo obtener tu ubicación.');
    } finally {
      setGeoLoading(false);
    }
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-bold text-[#0F172A]">
            Mapa de marcas en Jutiapa
          </h2>
          <p className="mt-0.5 text-xs text-[#64748B]">
            Ubicaciones públicas verificadas diferenciadas por marca. Activa tu ubicación o agrega una nueva estación.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleLocateMe}
            disabled={geoLoading}
            className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#CBD2D9] bg-white px-3.5 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC] disabled:opacity-60 sm:flex-none"
          >
            {geoLoading ? (
              <Loader2 className="h-4 w-4 animate-spin text-[#2563EB]" aria-hidden="true" />
            ) : (
              <Crosshair className="h-4 w-4 text-[#2563EB]" aria-hidden="true" />
            )}
            {geoLoading ? 'Ubicando...' : 'Cerca de mí'}
          </button>

          <button
            type="button"
            onClick={() => {
              setAddedBanner(null);
              setAddSheetOpen(true);
            }}
            className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0F5C4D] px-4 text-xs font-semibold text-white hover:bg-[#0B463A] sm:flex-none"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Agregar estación
          </button>
        </div>
      </div>

      {userLocation && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#2563EB]/25 bg-[#EFF6FF] px-3.5 py-2 text-xs text-[#1E40AF]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#2563EB]" aria-hidden="true" />
            Ordenando por cercanía a tu ubicación (±{userLocation.accuracy} m).
          </span>
          <button
            type="button"
            onClick={() => {
              setUserLocation(null);
              setFocusUserKey(0);
            }}
            className="font-semibold underline hover:text-[#1D4ED8]"
          >
            Quitar ubicación
          </button>
        </div>
      )}

      {geoError && (
        <div className="flex items-start justify-between gap-2 rounded-xl border border-[#A16207]/25 bg-[#FEFCE8] px-3.5 py-2.5 text-xs text-[#854D0E]">
          <span>{geoError}</span>
          <button
            type="button"
            onClick={() => setGeoError(null)}
            aria-label="Cerrar aviso"
            className="shrink-0 text-[#854D0E]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {addedBanner && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-[#0F5C4D]/25 bg-[#EAF3F1] px-3.5 py-2.5 text-xs text-[#0F5C4D]">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            {addedBanner}
          </span>
          <button
            type="button"
            onClick={() => setAddedBanner(null)}
            aria-label="Cerrar aviso"
            className="shrink-0 text-[#0F5C4D]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Chips táctiles de marcas (mobile-first horizontal scroll) */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
        <button
          type="button"
          onClick={() => {
            setBrandId('');
            setSelectedId(null);
          }}
          className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
            brandId === ''
              ? 'border-[#0F5C4D] bg-[#0F5C4D] text-white'
              : 'border-[#E2E6EA] bg-white text-[#334155]'
          }`}
        >
          Todas ({allStations.length})
        </button>

        {brandChips.map((chip) => {
          const active = brandId === chip.id;
          return (
            <button
              key={chip.id}
              type="button"
              onClick={() => {
                setBrandId(active ? '' : chip.id);
                setSelectedId(null);
              }}
              className={`inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-xl border px-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                active
                  ? 'border-[#0F172A] bg-[#0F172A] text-white'
                  : 'border-[#E2E6EA] bg-white text-[#334155]'
              }`}
            >
              <BrandLogo brandId={chip.id} size={20} />
              {chip.name} ({chip.count})
            </button>
          );
        })}
      </div>

      {/* Mapa interactivo de marcas */}
      <StationMap
        stations={stations}
        selectedStationId={selectedId}
        onSelectStation={(s) => setSelectedId(s.id)}
        userLocation={userLocation}
        focusUserLocationKey={focusUserKey}
        memReference={hasMemReference ? memReference : null}
      />

      {/* Buscador y municipio */}
      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-[#E2E6EA] bg-white p-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-[#475569]">Buscar estación o zona</span>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#94A3B8]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Ej. Terminal, Estadio, El Progreso..."
              className="h-10 w-full rounded-xl border border-[#CBD2D9] bg-white pl-9 pr-3 text-xs text-[#0F172A] focus:border-[#0F5C4D] focus:outline-none"
            />
          </div>
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-[#475569]">Municipio</span>
          <select
            value={municipalityId}
            onChange={(e) => setMunicipalityId(e.target.value)}
            className="h-10 rounded-xl border border-[#CBD2D9] bg-white px-3 text-xs text-[#0F172A] focus:border-[#0F5C4D] focus:outline-none"
          >
            <option value="">Todos los municipios</option>
            {jutiapaMunicipalities.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Lista de estaciones y detalle */}
      {isLoading ? (
        <div className="h-44 animate-pulse rounded-2xl border border-[#E2E6EA] bg-white" />
      ) : stationsWithDistance.length === 0 ? (
        <EmptyState
          icon={MapPin}
          title="Sin estaciones para este filtro"
          description="Prueba seleccionando otra marca o municipio, o agrega una nueva estación."
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <div className="space-y-2.5 lg:col-span-2">
            {stationsWithDistance.map(({ station, distance }) => {
              const isSelected = station.id === selectedId;
              return (
                <button
                  key={station.id}
                  type="button"
                  onClick={() => setSelectedId(station.id)}
                  className={`flex w-full items-start gap-3.5 rounded-2xl border bg-white p-4 text-left transition-all active:scale-[0.99] ${
                    isSelected
                      ? 'border-[#0F5C4D] ring-2 ring-[#0F5C4D]/15'
                      : 'border-[#E2E6EA] hover:border-[#CBD2D9]'
                  }`}
                >
                  <BrandLogo brandId={station.brand_id} size={42} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-bold text-[#0F172A]">
                        {station.commercial_name}
                      </span>
                      <div className="flex items-center gap-2 text-[11px]">
                        {distance !== null && (
                          <span className="font-mono font-semibold text-[#2563EB]">
                            a {formatDistanceKm(distance)}
                          </span>
                        )}
                        <span className="font-semibold text-[#475569]">
                          {station.municipality_name}
                        </span>
                      </div>
                    </div>
                    {station.address && (
                      <div className="mt-0.5 text-xs text-[#64748B] line-clamp-2">
                        {station.address}
                      </div>
                    )}
                    <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#475569]">
                      {station.latest_prices?.superior ||
                      station.latest_prices?.regular ||
                      station.latest_prices?.diesel ? (
                        <span className="font-mono font-semibold text-[#0F172A]">
                          S: {formatGtq(station.latest_prices?.superior?.price_gtq_gallon)} · R:{' '}
                          {formatGtq(station.latest_prices?.regular?.price_gtq_gallon)} · D:{' '}
                          {formatGtq(station.latest_prices?.diesel?.price_gtq_gallon)}
                        </span>
                      ) : hasMemReference ? (
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className="font-mono font-semibold text-[#334155]">
                            S: {formatGtq(memReference.superior?.price_gtq_gallon)} · R:{' '}
                            {formatGtq(memReference.regular?.price_gtq_gallon)} · D:{' '}
                            {formatGtq(memReference.diesel?.price_gtq_gallon)}
                          </span>
                          <span className="rounded bg-[#EAF3F1] px-1.5 py-0.5 text-[10px] font-semibold text-[#0F5C4D]">
                            Ref. MEM Jutiapa
                          </span>
                        </div>
                      ) : (
                        <span className="text-[#64748B]">
                          {station.coordinates_verified
                            ? 'Ubicación verificada · sin reporte de precio individual aún'
                            : 'Sin coordenadas registradas aún'}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <aside className="h-fit rounded-2xl border border-[#E2E6EA] bg-white p-5">
            {!selectedId ? (
              <div className="py-6 text-center text-xs text-[#64748B]">
                Toca un pin en el mapa o una estación de la lista para ver su dirección, enlace en OpenStreetMap e historial.
              </div>
            ) : detailQuery.isLoading ? (
              <div className="h-40 animate-pulse rounded-xl bg-[#F3F5F7]" />
            ) : detailQuery.data ? (
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <BrandLogo brandId={detailQuery.data.station.brand_id} size={38} />
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold uppercase tracking-wide text-[#0F5C4D]">
                        {detailQuery.data.station.brand_name}
                      </div>
                      <h3 className="truncate text-sm font-bold text-[#0F172A]">
                        {detailQuery.data.station.commercial_name}
                      </h3>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedId(null)}
                    aria-label="Cerrar detalle"
                    className="flex h-9 w-9 items-center justify-center rounded-full text-[#64748B] hover:bg-[#F0F2F4]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <dl className="space-y-2 border-t border-[#E2E6EA] pt-3 text-xs">
                  <div>
                    <dt className="text-[11px] text-[#64748B]">Dirección / referencia</dt>
                    <dd className="text-[#0F172A]">
                      {detailQuery.data.station.address || 'No registrada'}
                    </dd>
                  </div>
                  {detailQuery.data.station.source_notes && (
                    <div>
                      <dt className="text-[11px] text-[#64748B]">Fuente de ubicación</dt>
                      <dd className="text-[#475569]">{detailQuery.data.station.source_notes}</dd>
                    </div>
                  )}
                  {detailQuery.data.station.latitude != null &&
                    detailQuery.data.station.longitude != null && (
                      <div className="pt-1">
                        <a
                          href={`https://www.openstreetmap.org/?mlat=${detailQuery.data.station.latitude}&mlon=${detailQuery.data.station.longitude}#map=17/${detailQuery.data.station.latitude}/${detailQuery.data.station.longitude}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#0F5C4D] px-3 text-xs font-semibold text-white hover:bg-[#0B463A]"
                        >
                          Abrir en OpenStreetMap
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                      </div>
                    )}
                </dl>

                {hasMemReference && (
                  <div className="rounded-xl border border-[#0F5C4D]/20 bg-[#EAF3F1]/60 p-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-[#0F5C4D]">
                        Referencia oficial MEM · Jutiapa
                      </span>
                      {memReference.observed_at && (
                        <span className="font-mono text-[10px] text-[#475569]">
                          {formatDateGt(memReference.observed_at)}
                        </span>
                      )}
                    </div>
                    <div className="mt-2 grid grid-cols-3 gap-2 text-center">
                      <div>
                        <div className="text-[10px] text-[#475569]">Superior</div>
                        <div className="font-mono text-xs font-bold text-[#0F172A]">
                          {formatGtq(memReference.superior?.price_gtq_gallon)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-[#475569]">Regular</div>
                        <div className="font-mono text-xs font-bold text-[#0F172A]">
                          {formatGtq(memReference.regular?.price_gtq_gallon)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-[#475569]">Diésel</div>
                        <div className="font-mono text-xs font-bold text-[#0F172A]">
                          {formatGtq(memReference.diesel?.price_gtq_gallon)}
                        </div>
                      </div>
                    </div>
                    <p className="mt-2 text-[10px] leading-snug text-[#475569]">
                      Promedio departamental reportado por el MEM (servicio completo). El precio
                      real de esta estación puede variar.
                    </p>
                  </div>
                )}

                <div className="border-t border-[#E2E6EA] pt-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-semibold text-[#0F172A]">
                      Precios reportados ({detailQuery.data.history.length})
                    </div>
                    <Link
                      to="/colaboradores"
                      className="text-[11px] font-semibold text-[#0F5C4D] hover:underline"
                    >
                      Reportar precio
                    </Link>
                  </div>
                  {detailQuery.data.history.length === 0 ? (
                    <p className="mt-1.5 text-xs text-[#64748B]">
                      Sin reporte individual aún; arriba se muestra la referencia oficial del MEM para
                      Jutiapa.
                    </p>
                  ) : (
                    <ul className="mt-2 max-h-60 divide-y divide-[#F0F2F4] overflow-y-auto text-xs">
                      {detailQuery.data.history.map((h) => {
                        const memBase =
                          h.fuel_code === 'superior'
                            ? memReference.superior?.price_gtq_gallon
                            : h.fuel_code === 'regular'
                              ? memReference.regular?.price_gtq_gallon
                              : memReference.diesel?.price_gtq_gallon;
                        const delta = formatMemDelta(h.price_gtq_gallon, memBase);
                        return (
                          <li key={h.id} className="flex items-center justify-between gap-2 py-2">
                            <div>
                              <div className="font-medium text-[#0F172A]">{h.fuel_name}</div>
                              <div className="text-[11px] text-[#64748B]">
                                {formatDateGt(h.observed_at)} · {modalityLabel(h.service_modality)}
                              </div>
                              {delta && (
                                <div className="text-[10px] font-medium text-[#0F5C4D]">
                                  {delta}
                                </div>
                              )}
                            </div>
                            <div className="text-right">
                              <div className="font-mono font-semibold text-[#0F172A]">
                                {formatGtq(h.price_gtq_gallon)}
                              </div>
                              <TrustBadge label={h.trust_label} />
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </div>
            ) : null}
          </aside>
        </div>
      )}

      <AddStationSheet
        open={addSheetOpen}
        onClose={() => setAddSheetOpen(false)}
        brands={catalogs?.brands ?? []}
        municipalities={jutiapaMunicipalities}
        onCreated={(station) => {
          setBrandId('');
          setMunicipalityId('');
          setSearch('');
          setSelectedId(station.id);
          setAddedBanner(`Estación "${station.commercial_name}" agregada al mapa.`);
        }}
      />
    </div>
  );
}

