import { useQuery } from '@tanstack/react-query';
import { ChevronRight, MapPin, Search, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiRequest } from '../lib/api.ts';
import type { Brand, Municipality, PaginatedResponse, Station } from '../shared/types.ts';
import { BrandLogo } from './BrandLogo.tsx';

interface CatalogsResponse {
  brands: Brand[];
  municipalities: Municipality[];
}

function normalizeSearch(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function BrandPlaceSearch() {
  const navigate = useNavigate();
  const containerRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);

  const { data: catalogs } = useQuery({
    queryKey: ['catalogs'],
    queryFn: () => apiRequest<CatalogsResponse>('/catalogs'),
  });

  const { data: allStationsData } = useQuery({
    queryKey: ['stations-all-jutiapa'],
    queryFn: () =>
      apiRequest<PaginatedResponse<Station>>('/stations?department_id=dep-22&page_size=200'),
  });

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const stations = allStationsData?.items ?? [];
  const jutiapaMunicipalities = (catalogs?.municipalities ?? []).filter(
    (m) => m.department_id === 'dep-22'
  );

  const results = useMemo(() => {
    const q = normalizeSearch(query);

    const brands = (catalogs?.brands ?? [])
      .map((b) => ({
        brand: b,
        count: stations.filter((s) => s.brand_id === b.id).length,
      }))
      .filter(({ brand, count }) => {
        if (!q) return count > 0;
        return normalizeSearch(brand.name).includes(q);
      })
      .sort((a, b) => b.count - a.count)
      .slice(0, q ? 5 : 4);

    const places = jutiapaMunicipalities
      .map((m) => ({
        municipality: m,
        count: stations.filter((s) => s.municipality_id === m.id).length,
      }))
      .filter(({ municipality, count }) => {
        if (!q) return count > 0;
        return normalizeSearch(municipality.name).includes(q);
      })
      .sort((a, b) => b.count - a.count || a.municipality.name.localeCompare(b.municipality.name, 'es'))
      .slice(0, q ? 5 : 4);

    const matchedStations = q
      ? stations
          .filter(
            (s) =>
              normalizeSearch(s.commercial_name).includes(q) ||
              normalizeSearch(s.brand_name ?? '').includes(q) ||
              normalizeSearch(s.municipality_name ?? '').includes(q) ||
              normalizeSearch(s.address ?? '').includes(q)
          )
          .slice(0, 5)
      : [];

    return { brands, places, stations: matchedStations, hasQuery: Boolean(q) };
  }, [query, catalogs?.brands, jutiapaMunicipalities, stations]);

  const totalMatches =
    results.brands.length + results.places.length + results.stations.length;

  function goTo(url: string) {
    setOpen(false);
    navigate(url);
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) {
      goTo('/estaciones');
      return;
    }
    goTo(`/estaciones?q=${encodeURIComponent(trimmed)}`);
  }

  return (
    <div ref={containerRef} className="relative z-20">
      <form onSubmit={handleSubmit} role="search" aria-label="Buscar marcas o lugares">
        <div className="relative flex items-center">
          <Search
            className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#1D4ED8]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onFocus={() => setOpen(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setOpen(false);
            }}
            placeholder="Buscar marca o lugar (ej. Puma, Shell, Jutiapa, Mita...)"
            aria-label="Buscar marca, estación o municipio"
            className="h-12 w-full rounded-2xl border border-[#CBD2D9] bg-white pl-10 pr-10 text-sm text-[#0F172A] shadow-xs transition-all placeholder:text-[#94A3B8] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setOpen(true);
              }}
              aria-label="Limpiar búsqueda"
              className="absolute right-2.5 flex h-7 w-7 items-center justify-center rounded-full bg-[#F0F2F4] text-[#475569] hover:text-[#0F172A]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </form>

      {open && (
        <div className="mt-2 overflow-hidden rounded-2xl border border-[#E2E6EA] bg-white shadow-lg sm:absolute sm:left-0 sm:right-0">
          {totalMatches === 0 ? (
            <div className="px-4 py-5 text-center text-xs text-[#64748B]">
              No encontramos marcas, municipios ni estaciones para{' '}
              <strong className="text-[#0F172A]">“{query.trim()}”</strong>.
            </div>
          ) : (
            <div className="max-h-[360px] divide-y divide-[#F0F2F4] overflow-y-auto overscroll-contain">
              {results.brands.length > 0 && (
                <div className="p-2">
                  <div className="px-2 pb-1 pt-0.5 text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                    Marcas
                  </div>
                  {results.brands.map(({ brand, count }) => (
                    <button
                      key={brand.id}
                      type="button"
                      onClick={() => goTo(`/estaciones?brand=${encodeURIComponent(brand.id)}`)}
                      className="flex min-h-[44px] w-full items-center justify-between gap-2.5 rounded-xl px-2.5 py-1.5 text-left transition-colors hover:bg-[#EFF6FF] active:bg-[#EFF6FF]"
                    >
                      <span className="flex items-center gap-2.5">
                        <BrandLogo brandId={brand.id} size={28} />
                        <span className="text-xs font-semibold text-[#0F172A]">{brand.name}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] text-[#64748B]">
                        {count} {count === 1 ? 'estación' : 'estaciones'}
                        <ChevronRight className="h-3.5 w-3.5 text-[#94A3B8]" aria-hidden="true" />
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {results.places.length > 0 && (
                <div className="p-2">
                  <div className="px-2 pb-1 pt-0.5 text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                    Lugares y municipios
                  </div>
                  {results.places.map(({ municipality, count }) => (
                    <button
                      key={municipality.id}
                      type="button"
                      onClick={() =>
                        goTo(`/estaciones?municipality=${encodeURIComponent(municipality.id)}`)
                      }
                      className="flex min-h-[44px] w-full items-center justify-between gap-2.5 rounded-xl px-2.5 py-1.5 text-left transition-colors hover:bg-[#EFF6FF] active:bg-[#EFF6FF]"
                    >
                      <span className="flex items-center gap-2.5">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#EFF6FF] text-[#1D4ED8]">
                          <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                        </span>
                        <span className="text-xs font-semibold text-[#0F172A]">
                          {municipality.name}
                        </span>
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] text-[#64748B]">
                        {count > 0 ? `${count} reg.` : 'Explorar'}
                        <ChevronRight className="h-3.5 w-3.5 text-[#94A3B8]" aria-hidden="true" />
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {results.stations.length > 0 && (
                <div className="p-2">
                  <div className="px-2 pb-1 pt-0.5 text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                    Estaciones
                  </div>
                  {results.stations.map((station) => (
                    <button
                      key={station.id}
                      type="button"
                      onClick={() =>
                        goTo(
                          `/estaciones?station=${encodeURIComponent(station.id)}&q=${encodeURIComponent(
                            station.commercial_name
                          )}`
                        )
                      }
                      className="flex min-h-[48px] w-full items-center justify-between gap-2.5 rounded-xl px-2.5 py-1.5 text-left transition-colors hover:bg-[#EFF6FF] active:bg-[#EFF6FF]"
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <BrandLogo brandId={station.brand_id} size={28} />
                        <span className="min-w-0">
                          <span className="block truncate text-xs font-semibold text-[#0F172A]">
                            {station.commercial_name}
                          </span>
                          <span className="block truncate text-[10px] text-[#64748B]">
                            {station.brand_name} · {station.municipality_name}
                          </span>
                        </span>
                      </span>
                      <ChevronRight
                        className="h-3.5 w-3.5 shrink-0 text-[#94A3B8]"
                        aria-hidden="true"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
