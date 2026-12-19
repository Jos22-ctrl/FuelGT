import { useQuery } from '@tanstack/react-query';
import { ExternalLink, Fuel } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../components/EmptyState.tsx';
import { TrustBadge } from '../components/TrustBadge.tsx';
import { apiRequest, buildQueryString } from '../lib/api.ts';
import {
  formatDateGt,
  formatGtq,
  modalityLabel,
  officialPriceKindLabel,
} from '../lib/format.ts';
import type {
  Brand,
  Municipality,
  OfficialPriceRecord,
  PaginatedResponse,
  StationPriceRecord,
} from '../shared/types.ts';

interface CatalogsResponse {
  brands: Brand[];
  municipalities: Municipality[];
}

const FUEL_CHIPS: Array<{ value: string; label: string }> = [
  { value: '', label: 'Todos' },
  { value: 'superior', label: 'Superior' },
  { value: 'regular', label: 'Regular' },
  { value: 'diesel', label: 'Diésel' },
];

export function PricesPage() {
  const [tab, setTab] = useState<'official' | 'stations'>('official');
  const [departmentId, setDepartmentId] = useState('all');
  const [municipalityId, setMunicipalityId] = useState('');
  const [fuelCode, setFuelCode] = useState('');
  const [brandId, setBrandId] = useState('');
  const [modality, setModality] = useState('');
  const [sort, setSort] = useState('date_desc');
  const [page, setPage] = useState(1);

  const { data: catalogs } = useQuery({
    queryKey: ['catalogs'],
    queryFn: () => apiRequest<CatalogsResponse>('/catalogs'),
  });

  const officialQuery = useQuery({
    queryKey: ['official-prices', departmentId, municipalityId, fuelCode, modality, sort, page],
    queryFn: () =>
      apiRequest<PaginatedResponse<OfficialPriceRecord>>(
        `/prices/official${buildQueryString({
          department_id: departmentId,
          municipality_id: municipalityId || undefined,
          fuel_code: fuelCode || undefined,
          service_modality: modality || undefined,
          sort,
          page,
          page_size: 25,
        })}`
      ),
    enabled: tab === 'official',
  });

  const stationQuery = useQuery({
    queryKey: ['station-prices', municipalityId, fuelCode, brandId, sort, page],
    queryFn: () =>
      apiRequest<PaginatedResponse<StationPriceRecord>>(
        `/prices/stations${buildQueryString({
          department_id: 'dep-22',
          municipality_id: municipalityId || undefined,
          fuel_code: fuelCode || undefined,
          brand_id: brandId || undefined,
          sort: sort === 'date_asc' ? 'date_desc' : sort,
          page,
          page_size: 25,
        })}`
      ),
    enabled: tab === 'stations',
  });

  const jutiapaMunicipalities = (catalogs?.municipalities ?? []).filter(
    (m) => m.department_id === 'dep-22'
  );

  return (
    <div className="space-y-5">
      {/* Encabezado */}
      <div>
        <h2 className="font-display text-xl font-bold text-[#0F172A]">
          Comparador de precios
        </h2>
        <p className="mt-0.5 text-xs text-[#64748B]">
          Referencias públicas del MEM separadas de estaciones individuales.
        </p>
      </div>

      {/* Tabs principales (touch-friendly 44px) */}
      <div role="tablist" className="grid grid-cols-2 rounded-2xl bg-[#E5E9EE] p-1 sm:inline-flex">
        <button
          role="tab"
          type="button"
          aria-selected={tab === 'official'}
          onClick={() => {
            setTab('official');
            setPage(1);
            setSort('date_desc');
          }}
          className={`min-h-[42px] rounded-xl px-4 text-xs font-semibold transition-all whitespace-nowrap ${
            tab === 'official'
              ? 'bg-white text-[#0F172A] shadow-xs'
              : 'text-[#475569] hover:text-[#0F172A]'
          }`}
        >
          Oficiales (MEM)
        </button>
        <button
          role="tab"
          type="button"
          aria-selected={tab === 'stations'}
          onClick={() => {
            setTab('stations');
            setPage(1);
            setSort('price_asc');
          }}
          className={`min-h-[42px] rounded-xl px-4 text-xs font-semibold transition-all whitespace-nowrap ${
            tab === 'stations'
              ? 'bg-white text-[#0F172A] shadow-xs'
              : 'text-[#475569] hover:text-[#0F172A]'
          }`}
        >
          Estaciones
        </button>
      </div>

      {/* Tira horizontal de filtros rápidos por combustible (thumb-friendly) */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
        {FUEL_CHIPS.map((chip) => (
          <button
            key={chip.value || 'all'}
            type="button"
            onClick={() => {
              setFuelCode(chip.value);
              setPage(1);
            }}
            className={`min-h-[40px] shrink-0 rounded-xl border px-4 text-xs font-semibold transition-colors whitespace-nowrap ${
              fuelCode === chip.value
                ? 'border-[#0F5C4D] bg-[#0F5C4D] text-white'
                : 'border-[#E2E6EA] bg-white text-[#334155]'
            }`}
          >
            {chip.label}
          </button>
        ))}
      </div>

      {/* Filtros complementarios */}
      <div className="grid grid-cols-2 gap-3 rounded-2xl border border-[#E2E6EA] bg-white p-4 lg:grid-cols-4">
        {tab === 'official' ? (
          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-medium text-[#475569]">Departamento</span>
            <select
              value={departmentId}
              onChange={(e) => {
                setDepartmentId(e.target.value);
                setMunicipalityId('');
                setPage(1);
              }}
              className="h-10 rounded-xl border border-[#CBD2D9] bg-white px-2.5 text-xs text-[#0F172A]"
            >
              <option value="all">Jutiapa + Guatemala</option>
              <option value="dep-22">Jutiapa</option>
              <option value="dep-01">Guatemala (Ref. capital)</option>
            </select>
          </label>
        ) : (
          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-medium text-[#475569]">Municipio (Jutiapa)</span>
            <select
              value={municipalityId}
              onChange={(e) => {
                setMunicipalityId(e.target.value);
                setPage(1);
              }}
              className="h-10 rounded-xl border border-[#CBD2D9] bg-white px-2.5 text-xs text-[#0F172A]"
            >
              <option value="">Todos</option>
              {jutiapaMunicipalities.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </label>
        )}

        {tab === 'official' ? (
          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-medium text-[#475569]">Modalidad</span>
            <select
              value={modality}
              onChange={(e) => {
                setModality(e.target.value);
                setPage(1);
              }}
              className="h-10 rounded-xl border border-[#CBD2D9] bg-white px-2.5 text-xs text-[#0F172A]"
            >
              <option value="">Todas</option>
              <option value="self_service">Autoservicio</option>
              <option value="full_service">Servicio completo</option>
            </select>
          </label>
        ) : (
          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-medium text-[#475569]">Marca</span>
            <select
              value={brandId}
              onChange={(e) => {
                setBrandId(e.target.value);
                setPage(1);
              }}
              className="h-10 rounded-xl border border-[#CBD2D9] bg-white px-2.5 text-xs text-[#0F172A]"
            >
              <option value="">Todas</option>
              {(catalogs?.brands ?? []).map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>
        )}

        <label className="col-span-2 flex flex-col gap-1 lg:col-span-2">
          <span className="text-[11px] font-medium text-[#475569]">Ordenar por</span>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="h-10 rounded-xl border border-[#CBD2D9] bg-white px-2.5 text-xs text-[#0F172A]"
          >
            <option value="date_desc">Fecha más reciente</option>
            <option value="price_asc">Menor precio (Q/gal)</option>
            <option value="price_desc">Mayor precio (Q/gal)</option>
          </select>
        </label>
      </div>

      {/* Contenido Oficiales: tarjetas en móvil, tabla en desktop */}
      {tab === 'official' &&
        (officialQuery.isLoading ? (
          <div className="space-y-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-24 animate-pulse rounded-2xl border border-[#E2E6EA] bg-white" />
            ))}
          </div>
        ) : !officialQuery.data?.items.length ? (
          <EmptyState
            icon={Fuel}
            title="No hay precios oficiales para este filtro"
            description="Prueba cambiando de modalidad o departamento para consultar los registros públicos del MEM."
          />
        ) : (
          <>
            {/* Vista Mobile: Tarjetas limpias apiladas */}
            <div className="space-y-3 md:hidden">
              {officialQuery.data.items.map((row) => (
                <article
                  key={row.id}
                  className="rounded-2xl border border-[#E2E6EA] bg-white p-4 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-sm font-bold text-[#0F172A]">{row.fuel_name}</div>
                      <div className="mt-0.5 text-xs text-[#64748B]">
                        {row.department_name} · {modalityLabel(row.service_modality)}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-mono text-xl font-bold tabular-nums text-[#0F172A]">
                        {formatGtq(row.price_gtq_gallon)}
                      </div>
                      <div className="text-[10px] text-[#64748B]">por galón</div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F0F2F4] pt-2.5 text-[11px] text-[#475569]">
                    <span className="font-mono">{formatDateGt(row.observed_at)}</span>
                    <div className="flex items-center gap-2">
                      {row.source_url && (
                        <a
                          href={row.source_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-[#0F5C4D]"
                        >
                          MEM <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                      <TrustBadge label={row.trust_label} />
                    </div>
                  </div>
                </article>
              ))}
            </div>

            {/* Vista Desktop: Tabla de alta densidad */}
            <div className="hidden overflow-hidden rounded-2xl border border-[#E2E6EA] bg-white md:block">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E2E6EA] bg-[#FAFBFC] text-[11px] font-semibold text-[#475569]">
                    <tr>
                      <th className="px-4 py-3">Combustible</th>
                      <th className="px-4 py-3 text-right">Precio (Q/gal)</th>
                      <th className="px-4 py-3">Ubicación</th>
                      <th className="px-4 py-3">Categoría / Modalidad</th>
                      <th className="px-4 py-3">Fecha</th>
                      <th className="px-4 py-3">Fuente</th>
                      <th className="px-4 py-3">Confianza</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0F2F4]">
                    {officialQuery.data.items.map((row) => (
                      <tr key={row.id} className="hover:bg-[#F8FAFC]">
                        <td className="px-4 py-3 font-semibold text-[#0F172A] whitespace-nowrap">
                          {row.fuel_name}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-[#0F172A] whitespace-nowrap">
                          {formatGtq(row.price_gtq_gallon)}
                        </td>
                        <td className="px-4 py-3 text-[#334155]">
                          {row.municipality_name ?? 'Referencia departamental'}
                          <span className="text-[#64748B]"> · {row.department_name}</span>
                        </td>
                        <td className="px-4 py-3 text-[#475569]">
                          {officialPriceKindLabel(row.price_kind)} ·{' '}
                          {modalityLabel(row.service_modality)}
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] text-[#475569] whitespace-nowrap">
                          {formatDateGt(row.observed_at)}
                        </td>
                        <td className="px-4 py-3 text-[#475569]">
                          <div className="flex items-center gap-1">
                            <span className="max-w-[180px] truncate">{row.source_name}</span>
                            {row.source_url && (
                              <a
                                href={row.source_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label="Abrir fuente oficial MEM"
                                className="text-[#0F5C4D]"
                              >
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <TrustBadge label={row.trust_label} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <PaginationFooter
              page={officialQuery.data.page}
              totalPages={officialQuery.data.total_pages}
              total={officialQuery.data.total}
              onChange={setPage}
            />
          </>
        ))}

      {/* Contenido Estaciones Individuales */}
      {tab === 'stations' &&
        (stationQuery.isLoading ? (
          <div className="h-48 animate-pulse rounded-2xl border border-[#E2E6EA] bg-white" />
        ) : !stationQuery.data?.items.length ? (
          <EmptyState
            icon={Fuel}
            title="Aún no hay precios individuales de estaciones"
            description="FuelGT no inventa gasolineras ni tarifas particulares. Aquí aparecerán observaciones verificadas por colaboradores o registradas desde Administración."
            action={
              <Link
                to="/colaboradores"
                className="inline-flex min-h-[44px] items-center rounded-xl bg-[#0F5C4D] px-5 text-xs font-semibold text-white hover:bg-[#0B463A]"
              >
                Enviar reporte verificado
              </Link>
            }
          />
        ) : (
          <div className="space-y-3">
            {stationQuery.data.items.map((row) => (
              <article
                key={row.id}
                className="rounded-2xl border border-[#E2E6EA] bg-white p-4 flex items-center justify-between gap-3"
              >
                <div>
                  <div className="text-sm font-bold text-[#0F172A]">{row.station_name}</div>
                  <div className="text-xs text-[#64748B]">
                    {row.brand_name} · {row.municipality_name} · {row.fuel_name}
                  </div>
                  <div className="mt-1 text-[11px] text-[#475569]">
                    {formatDateGt(row.observed_at)} · {modalityLabel(row.service_modality)}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-mono text-xl font-bold tabular-nums text-[#0F172A]">
                    {formatGtq(row.price_gtq_gallon)}
                  </div>
                  <div className="mt-1">
                    <TrustBadge label={row.trust_label} />
                  </div>
                </div>
              </article>
            ))}
          </div>
        ))}
    </div>
  );
}

function PaginationFooter({
  page,
  totalPages,
  total,
  onChange,
}: {
  page: number;
  totalPages: number;
  total: number;
  onChange: (next: number) => void;
}) {
  return (
    <div className="flex items-center justify-between rounded-2xl border border-[#E2E6EA] bg-white px-4 py-3 text-xs text-[#475569]">
      <span className="font-mono tabular-nums">
        {total} reg. · Pág. {page}/{totalPages}
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onChange(page - 1)}
          disabled={page <= 1}
          className="min-h-[38px] rounded-xl border border-[#CBD2D9] bg-white px-3.5 text-xs font-semibold text-[#0F172A] disabled:opacity-40"
        >
          Anterior
        </button>
        <button
          type="button"
          onClick={() => onChange(page + 1)}
          disabled={page >= totalPages}
          className="min-h-[38px] rounded-xl border border-[#CBD2D9] bg-white px-3.5 text-xs font-semibold text-[#0F172A] disabled:opacity-40"
        >
          Siguiente
        </button>
      </div>
    </div>
  );
}
