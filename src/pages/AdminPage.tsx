import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Check,
  Database,
  FileSpreadsheet,
  MapPin,
  Shield,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { EmptyState } from '../components/EmptyState.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { apiRequest } from '../lib/api.ts';
import {
  formatDateGt,
  formatDateTimeGt,
  formatGtq,
  reportStatusLabel,
  todayIsoGt,
} from '../lib/format.ts';
import type {
  AuditLog,
  Brand,
  DataSource,
  ImportJob,
  Municipality,
  PaginatedResponse,
  PriceReport,
  Station,
  UserDirectoryItem,
} from '../shared/types.ts';

interface CatalogsResponse {
  brands: Brand[];
  municipalities: Municipality[];
  data_sources: DataSource[];
}

type AdminTab = 'imports' | 'manual' | 'reports' | 'stations' | 'sources' | 'users' | 'audit';

export function AdminPage() {
  const { user, status, isAdmin, bootstrapAdmin, login, refreshStatus } = useAuth();
  const qc = useQueryClient();
  const [tab, setTab] = useState<AdminTab>('imports');

  // Bootstrap / Login form
  const [bootEmail, setBootEmail] = useState('');
  const [bootName, setBootName] = useState('');
  const [bootPassword, setBootPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authPending, setAuthPending] = useState(false);

  // Import state
  const [importTarget, setImportTarget] = useState<'official_prices' | 'station_prices'>('official_prices');
  const [importSourceId, setImportSourceId] = useState('src-mem-ref');
  const [importSourceUrl, setImportSourceUrl] = useState('https://www.mem.gob.gt');
  const [importPublishedAt, setImportPublishedAt] = useState('');
  const [importFile, setImportFile] = useState<File | null>(null);
  const [csvPaste, setCsvPaste] = useState('');
  const [importFeedback, setImportFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Manual official price
  const [manualFuel, setManualFuel] = useState<'superior' | 'regular' | 'diesel'>('superior');
  const [manualMun, setManualMun] = useState('mun-2201');
  const [manualKind, setManualKind] = useState<'published' | 'reference' | 'monitored' | 'minimum'>('reference');
  const [manualModality, setManualModality] = useState<'self_service' | 'full_service' | 'unspecified'>('self_service');
  const [manualPrice, setManualPrice] = useState('');
  const [manualUnit, setManualUnit] = useState<'GTQ/galón' | 'GTQ/litro'>('GTQ/galón');
  const [manualDate, setManualDate] = useState(todayIsoGt());
  const [manualSourceId, setManualSourceId] = useState('src-mem-ref');
  const [manualNotes, setManualNotes] = useState('');
  const [manualFeedback, setManualFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // New station
  const [stName, setStName] = useState('');
  const [stBrand, setStBrand] = useState('brand-shell');
  const [stMun, setStMun] = useState('mun-2201');
  const [stAddress, setStAddress] = useState('');
  const [stLat, setStLat] = useState('');
  const [stLng, setStLng] = useState('');
  const [stVerifiedCoords, setStVerifiedCoords] = useState(false);
  const [stFeedback, setStFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Manual station price
  const [spStationId, setSpStationId] = useState('');
  const [spFuel, setSpFuel] = useState<'superior' | 'regular' | 'diesel'>('superior');
  const [spPrice, setSpPrice] = useState('');
  const [spDate, setSpDate] = useState(todayIsoGt());
  const [spModality, setSpModality] = useState<'self_service' | 'full_service' | 'unspecified'>('self_service');

  const { data: catalogs } = useQuery({
    queryKey: ['catalogs'],
    queryFn: () => apiRequest<CatalogsResponse>('/catalogs'),
  });

  const importsQuery = useQuery({
    queryKey: ['admin-imports'],
    queryFn: () => apiRequest<PaginatedResponse<ImportJob>>('/admin/imports?page_size=30'),
    enabled: isAdmin,
  });

  const reportsQuery = useQuery({
    queryKey: ['admin-reports'],
    queryFn: () => apiRequest<PaginatedResponse<PriceReport>>('/admin/reports?page_size=50'),
    enabled: isAdmin,
  });

  const stationsQuery = useQuery({
    queryKey: ['admin-stations'],
    queryFn: () => apiRequest<PaginatedResponse<Station>>('/stations?department_id=dep-22&page_size=100'),
    enabled: isAdmin,
  });

  const usersQuery = useQuery({
    queryKey: ['admin-users'],
    queryFn: () => apiRequest<{ items: UserDirectoryItem[] }>('/admin/users'),
    enabled: isAdmin,
  });

  const auditQuery = useQuery({
    queryKey: ['admin-audit'],
    queryFn: () => apiRequest<{ items: AuditLog[] }>('/admin/audit-logs?limit=100'),
    enabled: isAdmin,
  });

  function invalidateAllData() {
    qc.invalidateQueries({ queryKey: ['admin-imports'] });
    qc.invalidateQueries({ queryKey: ['admin-reports'] });
    qc.invalidateQueries({ queryKey: ['admin-stations'] });
    qc.invalidateQueries({ queryKey: ['admin-audit'] });
    qc.invalidateQueries({ queryKey: ['prices-latest'] });
    qc.invalidateQueries({ queryKey: ['official-prices'] });
    qc.invalidateQueries({ queryKey: ['station-prices'] });
    qc.invalidateQueries({ queryKey: ['statistics'] });
    qc.invalidateQueries({ queryKey: ['stations'] });
    refreshStatus();
  }

  const uploadFileImport = useMutation({
    mutationFn: async () => {
      if (!importFile) throw new Error('Selecciona un archivo CSV, Excel o PDF.');
      const form = new FormData();
      form.append('file', importFile);
      form.append('target', importTarget);
      form.append('data_source_id', importSourceId);
      if (importSourceUrl.trim()) form.append('source_url', importSourceUrl.trim());
      if (importPublishedAt.trim()) form.append('published_at', importPublishedAt.trim());
      return apiRequest<{ job: ImportJob }>('/admin/imports/file', {
        method: 'POST',
        body: form,
      });
    },
    onSuccess: ({ job }) => {
      setImportFeedback({
        type: 'ok',
        text: `Importación procesada: ${job.rows_inserted} insertado(s), ${job.rows_duplicates} duplicado(s), ${job.rows_rejected} rechazado(s).`,
      });
      setImportFile(null);
      invalidateAllData();
    },
    onError: (err: Error) => {
      setImportFeedback({ type: 'err', text: err.message });
      invalidateAllData();
    },
  });

  const pasteCsvImport = useMutation({
    mutationFn: () =>
      apiRequest<{ job: ImportJob }>('/admin/imports/text', {
        method: 'POST',
        body: JSON.stringify({
          content: csvPaste,
          format: 'csv',
          target: importTarget,
          data_source_id: importSourceId,
          source_url: importSourceUrl || null,
          published_at: importPublishedAt || null,
          file_name: 'carga-directa.csv',
        }),
      }),
    onSuccess: ({ job }) => {
      setImportFeedback({
        type: 'ok',
        text: `CSV procesado: ${job.rows_inserted} insertado(s), ${job.rows_duplicates} duplicado(s), ${job.rows_rejected} rechazado(s).`,
      });
      setCsvPaste('');
      invalidateAllData();
    },
    onError: (err: Error) => {
      setImportFeedback({ type: 'err', text: err.message });
      invalidateAllData();
    },
  });

  const addManualOfficial = useMutation({
    mutationFn: () =>
      apiRequest('/admin/prices/official', {
        method: 'POST',
        body: JSON.stringify({
          fuel_code: manualFuel,
          department_id: 'dep-22',
          municipality_id: manualMun || null,
          price_kind: manualKind,
          service_modality: manualModality,
          original_price: Number(manualPrice),
          original_unit: manualUnit,
          observed_at: manualDate,
          data_source_id: manualSourceId,
          notes: manualNotes || null,
        }),
      }),
    onSuccess: () => {
      setManualFeedback({ type: 'ok', text: 'Precio oficial registrado correctamente en el historial.' });
      setManualPrice('');
      setManualNotes('');
      invalidateAllData();
    },
    onError: (err: Error) => {
      setManualFeedback({ type: 'err', text: err.message });
    },
  });

  const addStation = useMutation({
    mutationFn: () =>
      apiRequest('/admin/stations', {
        method: 'POST',
        body: JSON.stringify({
          commercial_name: stName,
          brand_id: stBrand,
          department_id: 'dep-22',
          municipality_id: stMun,
          address: stAddress || null,
          latitude: stLat.trim() ? Number(stLat) : null,
          longitude: stLng.trim() ? Number(stLng) : null,
          coordinates_verified: stVerifiedCoords,
        }),
      }),
    onSuccess: () => {
      setStFeedback({ type: 'ok', text: 'Estación registrada correctamente.' });
      setStName('');
      setStAddress('');
      setStLat('');
      setStLng('');
      setStVerifiedCoords(false);
      invalidateAllData();
    },
    onError: (err: Error) => {
      setStFeedback({ type: 'err', text: err.message });
    },
  });

  const addStationPrice = useMutation({
    mutationFn: () =>
      apiRequest('/admin/prices/station', {
        method: 'POST',
        body: JSON.stringify({
          station_id: spStationId,
          fuel_code: spFuel,
          service_modality: spModality,
          original_price: Number(spPrice),
          original_unit: 'GTQ/galón',
          observed_at: spDate,
        }),
      }),
    onSuccess: () => {
      setManualFeedback({ type: 'ok', text: 'Precio individual de estación guardado.' });
      setSpPrice('');
      invalidateAllData();
    },
    onError: (err: Error) => {
      setManualFeedback({ type: 'err', text: err.message });
    },
  });

  const reviewReport = useMutation({
    mutationFn: (params: {
      id: string;
      decision: 'approved' | 'rejected' | 'under_review';
      createStation?: boolean;
    }) =>
      apiRequest(`/admin/reports/${params.id}/review`, {
        method: 'POST',
        body: JSON.stringify({
          decision: params.decision,
          create_station_if_missing: params.createStation,
          review_notes:
            params.decision === 'approved'
              ? 'Verificado por administración.'
              : params.decision === 'rejected'
                ? 'No pudo verificarse con evidencia suficiente.'
                : 'En revisión administrativa.',
        }),
      }),
    onSuccess: () => {
      invalidateAllData();
    },
  });

  const toggleCollaborator = useMutation({
    mutationFn: (params: { id: string; authorized: boolean }) =>
      apiRequest(`/admin/users/${params.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ is_authorized_collaborator: params.authorized }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-users'] });
      qc.invalidateQueries({ queryKey: ['admin-audit'] });
    },
  });

  async function handleAdminAuth(e: FormEvent) {
    e.preventDefault();
    setAuthError(null);
    setAuthPending(true);
    try {
      if (status?.requires_admin_bootstrap) {
        await bootstrapAdmin({
          email: bootEmail,
          password: bootPassword,
          full_name: bootName,
        });
      } else {
        await login(bootEmail, bootPassword);
      }
      setBootPassword('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Error de acceso.');
    } finally {
      setAuthPending(false);
    }
  }

  // Pantalla de inicialización o login administrativo
  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-md space-y-6">
        <div className="text-center">
          <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#1D4ED8]">
            <Shield className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="font-display text-2xl font-bold text-[#0F172A]">
            {status?.requires_admin_bootstrap
              ? 'Configurar administrador inicial'
              : 'Acceso de administración'}
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#64748B]">
            {status?.requires_admin_bootstrap
              ? 'Aún no hay un administrador configurado en este entorno local. Crea la cuenta principal (mín. 10 caracteres). Este formulario se bloquea automáticamente después de usarse.'
              : user
                ? `Tu sesión actual (${user.email}) no tiene rol de administrador.`
                : 'Inicia sesión con una cuenta administrativa autorizada para gestionar estaciones, reportes e importaciones.'}
          </p>
        </div>

        <form
          onSubmit={handleAdminAuth}
          className="space-y-4 rounded-lg border border-[#E2E6EA] bg-white p-6"
        >
          {status?.requires_admin_bootstrap && (
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#334155]">Nombre completo</span>
              <input
                required
                value={bootName}
                onChange={(e) => setBootName(e.target.value)}
                className="h-9 w-full rounded-md border border-[#CBD2D9] px-3 text-xs"
              />
            </label>
          )}
          <label className="block space-y-1">
            <span className="text-xs font-medium text-[#334155]">Correo electrónico</span>
            <input
              type="email"
              required
              value={bootEmail}
              onChange={(e) => setBootEmail(e.target.value)}
              className="h-9 w-full rounded-md border border-[#CBD2D9] px-3 text-xs"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-[#334155]">Contraseña</span>
            <input
              type="password"
              required
              minLength={status?.requires_admin_bootstrap ? 10 : 1}
              value={bootPassword}
              onChange={(e) => setBootPassword(e.target.value)}
              className="h-9 w-full rounded-md border border-[#CBD2D9] px-3 text-xs"
            />
          </label>

          {authError && (
            <div className="rounded-md border border-[#991B1B]/25 bg-[#FEF2F2] px-3 py-2 text-xs text-[#991B1B]">
              {authError}
            </div>
          )}

          <button
            type="submit"
            disabled={authPending}
            className="w-full rounded-md bg-[#1D4ED8] px-4 py-2 text-xs font-medium text-white hover:bg-[#1E40AF] disabled:opacity-60"
          >
            {authPending
              ? 'Verificando...'
              : status?.requires_admin_bootstrap
                ? 'Crear administrador inicial'
                : 'Ingresar a administración'}
          </button>
        </form>
      </div>
    );
  }

  const jutiapaMunicipalities = (catalogs?.municipalities ?? []).filter(
    (m) => m.department_id === 'dep-22'
  );

  const tabs: Array<{ id: AdminTab; label: string }> = [
    { id: 'imports', label: 'Data Engine' },
    { id: 'manual', label: 'Registro manual' },
    { id: 'reports', label: `Reportes (${status?.counts.pending_reports ?? 0})` },
    { id: 'stations', label: 'Estaciones' },
    { id: 'sources', label: 'Fuentes' },
    { id: 'users', label: 'Colaboradores' },
    { id: 'audit', label: 'Auditoría' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-bold text-[#0F172A]">
            Administración y Data Engine
          </h2>
          <p className="mt-0.5 text-xs text-[#64748B]">
            Sesión verificada: {user?.email} · Todos los cambios quedan registrados en auditoría.
          </p>
        </div>
      </div>

      {/* KPIs administrativos */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-lg border border-[#E2E6EA] bg-white p-4">
          <div className="text-[11px] text-[#64748B]">Precios oficiales</div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#0F172A]">
            {status?.counts.official_prices ?? 0}
          </div>
        </div>
        <div className="rounded-lg border border-[#E2E6EA] bg-white p-4">
          <div className="text-[11px] text-[#64748B]">Estaciones activas</div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#0F172A]">
            {status?.counts.stations ?? 0}
          </div>
        </div>
        <div className="rounded-lg border border-[#E2E6EA] bg-white p-4">
          <div className="text-[11px] text-[#64748B]">Reportes pendientes</div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#A16207]">
            {status?.counts.pending_reports ?? 0}
          </div>
        </div>
        <div className="rounded-lg border border-[#E2E6EA] bg-white p-4">
          <div className="text-[11px] text-[#64748B]">Importaciones ejecutadas</div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#0F172A]">
            {status?.counts.import_jobs ?? 0}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex overflow-x-auto border-b border-[#E2E6EA] gap-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`whitespace-nowrap border-b-2 px-3.5 py-2.5 text-xs font-medium transition-colors ${
              tab === t.id
                ? 'border-[#1D4ED8] text-[#1D4ED8]'
                : 'border-transparent text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB: Data Engine Imports */}
      {tab === 'imports' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section className="rounded-lg border border-[#E2E6EA] bg-white p-6 space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-[#0F172A]">
                  Importar archivo (CSV, Excel o PDF)
                </h3>
                <p className="mt-0.5 text-xs text-[#64748B]">
                  Ejecuta extracción, normalización, validación y detección de duplicados SHA-256.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="space-y-1">
                  <span className="text-[11px] font-medium text-[#475569]">Destino</span>
                  <select
                    value={importTarget}
                    onChange={(e) =>
                      setImportTarget(e.target.value as 'official_prices' | 'station_prices')
                    }
                    className="h-9 w-full rounded-md border border-[#CBD2D9] bg-white px-2.5 text-xs"
                  >
                    <option value="official_prices">Precios oficiales</option>
                    <option value="station_prices">Precios de estaciones</option>
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] font-medium text-[#475569]">Fuente</span>
                  <select
                    value={importSourceId}
                    onChange={(e) => setImportSourceId(e.target.value)}
                    className="h-9 w-full rounded-md border border-[#CBD2D9] bg-white px-2.5 text-xs"
                  >
                    {(catalogs?.data_sources ?? []).map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="space-y-1">
                  <span className="text-[11px] font-medium text-[#475569]">URL original</span>
                  <input
                    type="url"
                    value={importSourceUrl}
                    onChange={(e) => setImportSourceUrl(e.target.value)}
                    className="h-9 w-full rounded-md border border-[#CBD2D9] px-2.5 text-xs"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] font-medium text-[#475569]">Fecha publicación</span>
                  <input
                    type="date"
                    value={importPublishedAt}
                    onChange={(e) => setImportPublishedAt(e.target.value)}
                    className="h-9 w-full rounded-md border border-[#CBD2D9] px-2.5 text-xs"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-[#475569]">Archivo (.csv, .xlsx, .xls, .pdf · máx. 5 MB)</span>
                <input
                  type="file"
                  accept=".csv,.xlsx,.xls,.pdf"
                  onChange={(e) => setImportFile(e.target.files?.[0] ?? null)}
                  className="block w-full rounded-md border border-dashed border-[#CBD2D9] bg-[#FAFBFC] p-3 text-xs text-[#475569]"
                />
              </label>

              <button
                type="button"
                disabled={!importFile || uploadFileImport.isPending}
                onClick={() => {
                  setImportFeedback(null);
                  uploadFileImport.mutate();
                }}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#1D4ED8] px-4 py-2 text-xs font-medium text-white hover:bg-[#1E40AF] disabled:opacity-50"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                {uploadFileImport.isPending ? 'Procesando archivo...' : 'Ejecutar importación'}
              </button>
            </section>

            <section className="rounded-lg border border-[#E2E6EA] bg-white p-6 space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-[#0F172A]">Pegar datos CSV directamente</h3>
                <p className="mt-0.5 text-xs text-[#64748B]">
                  Columnas esperadas: <span className="font-mono text-[11px]">combustible,precio,unidad,fecha,departamento,municipio,modalidad</span>
                </p>
              </div>

              <textarea
                rows={7}
                value={csvPaste}
                onChange={(e) => setCsvPaste(e.target.value)}
                placeholder={'combustible,precio,unidad,fecha,departamento,municipio,modalidad\n...'}
                className="w-full rounded-md border border-[#CBD2D9] p-3 font-mono text-[11px]"
              />

              <button
                type="button"
                disabled={!csvPaste.trim() || pasteCsvImport.isPending}
                onClick={() => {
                  setImportFeedback(null);
                  pasteCsvImport.mutate();
                }}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#1D4ED8] px-4 py-2 text-xs font-medium text-[#1D4ED8] hover:bg-[#EFF6FF] disabled:opacity-50"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
                {pasteCsvImport.isPending ? 'Validando...' : 'Procesar CSV'}
              </button>
            </section>
          </div>

          {importFeedback && (
            <div
              className={`rounded-md border px-4 py-3 text-xs ${
                importFeedback.type === 'ok'
                  ? 'border-[#1D4ED8]/25 bg-[#EFF6FF] text-[#1D4ED8]'
                  : 'border-[#991B1B]/25 bg-[#FEF2F2] text-[#991B1B]'
              }`}
            >
              {importFeedback.text}
            </div>
          )}

          {/* Registro de trabajos de importación */}
          <section className="rounded-lg border border-[#E2E6EA] bg-white">
            <div className="border-b border-[#E2E6EA] px-5 py-3 text-sm font-semibold text-[#0F172A]">
              Historial de ejecuciones del Data Engine
            </div>
            {!importsQuery.data?.items.length ? (
              <div className="p-6 text-center text-xs text-[#64748B]">
                Todavía no se ha ejecutado ninguna importación.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E2E6EA] bg-[#FAFBFC] text-[11px] text-[#475569]">
                    <tr>
                      <th className="px-4 py-2.5">Fecha</th>
                      <th className="px-4 py-2.5">Archivo / Formato</th>
                      <th className="px-4 py-2.5">Fuente</th>
                      <th className="px-4 py-2.5 text-right">Total</th>
                      <th className="px-4 py-2.5 text-right">Insertados</th>
                      <th className="px-4 py-2.5 text-right">Duplicados</th>
                      <th className="px-4 py-2.5 text-right">Rechazados</th>
                      <th className="px-4 py-2.5">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0F2F4]">
                    {importsQuery.data.items.map((job) => (
                      <tr key={job.id}>
                        <td className="px-4 py-2.5 font-mono text-[11px] whitespace-nowrap">
                          {formatDateTimeGt(job.extracted_at)}
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="font-medium text-[#0F172A]">{job.file_name || '—'}</div>
                          <div className="font-mono text-[10px] uppercase text-[#64748B]">
                            {job.document_type}
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-[#475569]">{job.source_name}</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums">{job.rows_total}</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#1D4ED8]">{job.rows_inserted}</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#64748B]">{job.rows_duplicates}</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#991B1B]">{job.rows_rejected}</td>
                        <td className="px-4 py-2.5 font-medium text-[#334155]">{job.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB: Registro manual */}
      {tab === 'manual' && (
        <div className="space-y-4">
          {manualFeedback && (
            <div
              className={`rounded-md border px-4 py-2.5 text-xs ${
                manualFeedback.type === 'ok'
                  ? 'border-[#1D4ED8]/25 bg-[#EFF6FF] text-[#1D4ED8]'
                  : 'border-[#991B1B]/25 bg-[#FEF2F2] text-[#991B1B]'
              }`}
            >
              {manualFeedback.text}
            </div>
          )}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setManualFeedback(null);
                addManualOfficial.mutate();
              }}
              className="space-y-3 rounded-lg border border-[#E2E6EA] bg-white p-6"
            >
              <h3 className="text-sm font-semibold text-[#0F172A]">Registrar precio oficial (MEM)</h3>
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="text-[11px] font-medium text-[#475569]">Combustible</span>
                  <select
                    value={manualFuel}
                    onChange={(e) => setManualFuel(e.target.value as 'superior' | 'regular' | 'diesel')}
                    className="h-9 w-full rounded-md border border-[#CBD2D9] bg-white px-2.5 text-xs"
                  >
                    <option value="superior">Gasolina superior</option>
                    <option value="regular">Gasolina regular</option>
                    <option value="diesel">Diésel</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] font-medium text-[#475569]">Municipio</span>
                  <select
                    value={manualMun}
                    onChange={(e) => setManualMun(e.target.value)}
                    className="h-9 w-full rounded-md border border-[#CBD2D9] bg-white px-2.5 text-xs"
                  >
                    <option value="">Referencia departamental</option>
                    {jutiapaMunicipalities.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="text-[11px] font-medium text-[#475569]">Precio (Q)</span>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={manualPrice}
                    onChange={(e) => setManualPrice(e.target.value)}
                    className="h-9 w-full rounded-md border border-[#CBD2D9] px-2.5 font-mono text-xs"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] font-medium text-[#475569]">Unidad original</span>
                  <select
                    value={manualUnit}
                    onChange={(e) => setManualUnit(e.target.value as 'GTQ/galón' | 'GTQ/litro')}
                    className="h-9 w-full rounded-md border border-[#CBD2D9] bg-white px-2.5 text-xs"
                  >
                    <option value="GTQ/galón">GTQ/galón</option>
                    <option value="GTQ/litro">GTQ/litro</option>
                  </select>
                </label>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <label className="space-y-1">
                  <span className="text-[11px] font-medium text-[#475569]">Tipo</span>
                  <select
                    value={manualKind}
                    onChange={(e) =>
                      setManualKind(
                        e.target.value as 'published' | 'reference' | 'monitored' | 'minimum'
                      )
                    }
                    className="h-9 w-full rounded-md border border-[#CBD2D9] bg-white px-2 text-xs"
                  >
                    <option value="reference">Referencia</option>
                    <option value="published">Publicado</option>
                    <option value="monitored">Monitoreado</option>
                    <option value="minimum">Mínimo</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] font-medium text-[#475569]">Modalidad</span>
                  <select
                    value={manualModality}
                    onChange={(e) =>
                      setManualModality(
                        e.target.value as 'self_service' | 'full_service' | 'unspecified'
                      )
                    }
                    className="h-9 w-full rounded-md border border-[#CBD2D9] bg-white px-2 text-xs"
                  >
                    <option value="self_service">Autoservicio</option>
                    <option value="full_service">Completo</option>
                    <option value="unspecified">No especificada</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] font-medium text-[#475569]">Fecha</span>
                  <input
                    type="date"
                    required
                    value={manualDate}
                    onChange={(e) => setManualDate(e.target.value)}
                    className="h-9 w-full rounded-md border border-[#CBD2D9] px-2 text-xs"
                  />
                </label>
              </div>
              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-[#475569]">Fuente</span>
                <select
                  value={manualSourceId}
                  onChange={(e) => setManualSourceId(e.target.value)}
                  className="h-9 w-full rounded-md border border-[#CBD2D9] bg-white px-2.5 text-xs"
                >
                  {(catalogs?.data_sources ?? []).map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-[#475569]">Notas</span>
                <input
                  value={manualNotes}
                  onChange={(e) => setManualNotes(e.target.value)}
                  className="h-9 w-full rounded-md border border-[#CBD2D9] px-2.5 text-xs"
                />
              </label>
              <button
                type="submit"
                disabled={addManualOfficial.isPending}
                className="rounded-md bg-[#1D4ED8] px-4 py-2 text-xs font-medium text-white hover:bg-[#1E40AF]"
              >
                Guardar precio oficial
              </button>
            </form>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                setManualFeedback(null);
                addStationPrice.mutate();
              }}
              className="space-y-3 rounded-lg border border-[#E2E6EA] bg-white p-6"
            >
              <h3 className="text-sm font-semibold text-[#0F172A]">
                Registrar precio individual de estación
              </h3>
              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-[#475569]">Estación</span>
                <select
                  required
                  value={spStationId}
                  onChange={(e) => setSpStationId(e.target.value)}
                  className="h-9 w-full rounded-md border border-[#CBD2D9] bg-white px-2.5 text-xs"
                >
                  <option value="">Selecciona una estación...</option>
                  {(stationsQuery.data?.items ?? []).map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.commercial_name} — {s.municipality_name}
                    </option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="text-[11px] font-medium text-[#475569]">Combustible</span>
                  <select
                    value={spFuel}
                    onChange={(e) => setSpFuel(e.target.value as 'superior' | 'regular' | 'diesel')}
                    className="h-9 w-full rounded-md border border-[#CBD2D9] bg-white px-2.5 text-xs"
                  >
                    <option value="superior">Gasolina superior</option>
                    <option value="regular">Gasolina regular</option>
                    <option value="diesel">Diésel</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] font-medium text-[#475569]">Precio (Q/gal)</span>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={spPrice}
                    onChange={(e) => setSpPrice(e.target.value)}
                    className="h-9 w-full rounded-md border border-[#CBD2D9] px-2.5 font-mono text-xs"
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="text-[11px] font-medium text-[#475569]">Modalidad</span>
                  <select
                    value={spModality}
                    onChange={(e) =>
                      setSpModality(
                        e.target.value as 'self_service' | 'full_service' | 'unspecified'
                      )
                    }
                    className="h-9 w-full rounded-md border border-[#CBD2D9] bg-white px-2.5 text-xs"
                  >
                    <option value="self_service">Autoservicio</option>
                    <option value="full_service">Servicio completo</option>
                    <option value="unspecified">No especificada</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] font-medium text-[#475569]">Fecha</span>
                  <input
                    type="date"
                    required
                    value={spDate}
                    onChange={(e) => setSpDate(e.target.value)}
                    className="h-9 w-full rounded-md border border-[#CBD2D9] px-2.5 text-xs"
                  />
                </label>
              </div>
              <button
                type="submit"
                disabled={!spStationId || addStationPrice.isPending}
                className="rounded-md bg-[#1D4ED8] px-4 py-2 text-xs font-medium text-white hover:bg-[#1E40AF] disabled:opacity-50"
              >
                Guardar precio de estación
              </button>
              {!(stationsQuery.data?.items.length) && (
                <p className="text-[11px] text-[#64748B]">
                  Primero registra al menos una estación en la pestaña Estaciones.
                </p>
              )}
            </form>
          </div>
        </div>
      )}

      {/* TAB: Revisión de reportes */}
      {tab === 'reports' && (
        <div className="space-y-4">
          {!reportsQuery.data?.items.length ? (
            <EmptyState
              icon={Users}
              title="No hay reportes comunitarios registrados"
              description="Los reportes enviados por colaboradores autorizados aparecerán aquí para su revisión."
            />
          ) : (
            <div className="overflow-hidden rounded-lg border border-[#E2E6EA] bg-white">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E2E6EA] bg-[#FAFBFC] text-[11px] text-[#475569]">
                    <tr>
                      <th className="px-4 py-3">Estación / Propuesta</th>
                      <th className="px-4 py-3">Combustible</th>
                      <th className="px-4 py-3 text-right">Precio</th>
                      <th className="px-4 py-3">Autor</th>
                      <th className="px-4 py-3">Estado</th>
                      <th className="px-4 py-3 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0F2F4]">
                    {reportsQuery.data.items.map((rep) => {
                      const isSelf = rep.reporter_id === user?.id;
                      const isFinal = rep.status === 'approved' || rep.status === 'rejected';
                      return (
                        <tr key={rep.id}>
                          <td className="px-4 py-3">
                            <div className="font-medium text-[#0F172A]">
                              {rep.station_name || `${rep.proposed_station_name} (nueva)`}
                            </div>
                            <div className="text-[11px] text-[#64748B]">
                              {rep.municipality_name} · {formatDateGt(rep.observed_at)}
                            </div>
                          </td>
                          <td className="px-4 py-3">{rep.fuel_name}</td>
                          <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">
                            {formatGtq(rep.price_gtq_gallon)}
                          </td>
                          <td className="px-4 py-3 text-[#475569]">{rep.reporter_name}</td>
                          <td className="px-4 py-3 font-medium">{reportStatusLabel(rep.status)}</td>
                          <td className="px-4 py-3 text-right">
                            {isSelf ? (
                              <span className="text-[11px] text-[#991B1B]">
                                Auto-aprobación bloqueada
                              </span>
                            ) : isFinal ? (
                              <span className="text-[11px] text-[#64748B]">Revisado</span>
                            ) : (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    reviewReport.mutate({
                                      id: rep.id,
                                      decision: 'approved',
                                      createStation: !rep.station_id,
                                    })
                                  }
                                  className="inline-flex items-center gap-1 rounded bg-[#1D4ED8] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#1E40AF]"
                                >
                                  <Check className="h-3 w-3" /> Aprobar
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    reviewReport.mutate({ id: rep.id, decision: 'rejected' })
                                  }
                                  className="inline-flex items-center gap-1 rounded border border-[#991B1B]/30 px-2.5 py-1 text-[11px] font-medium text-[#991B1B] hover:bg-[#FEF2F2]"
                                >
                                  <X className="h-3 w-3" /> Rechazar
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB: Estaciones */}
      {tab === 'stations' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setStFeedback(null);
              addStation.mutate();
            }}
            className="space-y-3 rounded-lg border border-[#E2E6EA] bg-white p-6"
          >
            <h3 className="text-sm font-semibold text-[#0F172A]">Registrar estación verificada</h3>
            <label className="block space-y-1">
              <span className="text-[11px] font-medium text-[#475569]">Nombre comercial</span>
              <input
                required
                value={stName}
                onChange={(e) => setStName(e.target.value)}
                className="h-9 w-full rounded-md border border-[#CBD2D9] px-2.5 text-xs"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="text-[11px] font-medium text-[#475569]">Marca</span>
                <select
                  value={stBrand}
                  onChange={(e) => setStBrand(e.target.value)}
                  className="h-9 w-full rounded-md border border-[#CBD2D9] bg-white px-2.5 text-xs"
                >
                  {(catalogs?.brands ?? []).map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-[11px] font-medium text-[#475569]">Municipio (Jutiapa)</span>
                <select
                  value={stMun}
                  onChange={(e) => setStMun(e.target.value)}
                  className="h-9 w-full rounded-md border border-[#CBD2D9] bg-white px-2.5 text-xs"
                >
                  {jutiapaMunicipalities.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="block space-y-1">
              <span className="text-[11px] font-medium text-[#475569]">Dirección (opcional)</span>
              <input
                value={stAddress}
                onChange={(e) => setStAddress(e.target.value)}
                className="h-9 w-full rounded-md border border-[#CBD2D9] px-2.5 text-xs"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="text-[11px] font-medium text-[#475569]">Latitud (opcional)</span>
                <input
                  type="number"
                  step="any"
                  placeholder="14.29..."
                  value={stLat}
                  onChange={(e) => setStLat(e.target.value)}
                  className="h-9 w-full rounded-md border border-[#CBD2D9] px-2.5 font-mono text-xs"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] font-medium text-[#475569]">Longitud (opcional)</span>
                <input
                  type="number"
                  step="any"
                  placeholder="-89.89..."
                  value={stLng}
                  onChange={(e) => setStLng(e.target.value)}
                  className="h-9 w-full rounded-md border border-[#CBD2D9] px-2.5 font-mono text-xs"
                />
              </label>
            </div>
            <label className="flex items-center gap-2 text-xs text-[#334155]">
              <input
                type="checkbox"
                checked={stVerifiedCoords}
                onChange={(e) => setStVerifiedCoords(e.target.checked)}
              />
              Confirmo que estas coordenadas fueron verificadas en campo o cartografía oficial
            </label>

            {stFeedback && (
              <div
                className={`rounded-md border px-3 py-2 text-xs ${
                  stFeedback.type === 'ok'
                    ? 'border-[#1D4ED8]/25 bg-[#EFF6FF] text-[#1D4ED8]'
                    : 'border-[#991B1B]/25 bg-[#FEF2F2] text-[#991B1B]'
                }`}
              >
                {stFeedback.text}
              </div>
            )}

            <button
              type="submit"
              disabled={addStation.isPending}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#1D4ED8] px-4 py-2 text-xs font-medium text-white hover:bg-[#1E40AF]"
            >
              <MapPin className="h-3.5 w-3.5" /> Registrar estación
            </button>
          </form>

          <section className="rounded-lg border border-[#E2E6EA] bg-white p-6">
            <h3 className="text-sm font-semibold text-[#0F172A]">
              Estaciones registradas ({stationsQuery.data?.items.length ?? 0})
            </h3>
            {!stationsQuery.data?.items.length ? (
              <p className="mt-4 text-xs text-[#64748B]">Aún no hay estaciones registradas.</p>
            ) : (
              <ul className="mt-3 divide-y divide-[#F0F2F4] text-xs">
                {stationsQuery.data.items.map((s) => (
                  <li key={s.id} className="py-2.5">
                    <div className="font-medium text-[#0F172A]">{s.commercial_name}</div>
                    <div className="text-[11px] text-[#64748B]">
                      {s.brand_name} · {s.municipality_name}
                      {s.coordinates_verified ? ' · GPS verificado' : ''}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {/* TAB: Fuentes de datos */}
      {tab === 'sources' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {(catalogs?.data_sources ?? []).map((src) => (
            <div key={src.id} className="rounded-lg border border-[#E2E6EA] bg-white p-5 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold text-[#0F172A]">{src.name}</div>
                  <div className="text-xs text-[#64748B]">{src.institution}</div>
                </div>
                <span className="font-mono text-[10px] uppercase text-[#475569]">
                  {src.automation_status}
                </span>
              </div>
              {src.limitations && (
                <p className="text-xs leading-relaxed text-[#475569]">{src.limitations}</p>
              )}
              <div className="border-t border-[#F0F2F4] pt-2 text-[11px] text-[#64748B]">
                Formatos: {src.supported_formats.join(', ')} · Última sincronización:{' '}
                <span className="font-mono">{formatDateTimeGt(src.last_synced_at)}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB: Usuarios y colaboradores */}
      {tab === 'users' && (
        <div className="overflow-hidden rounded-lg border border-[#E2E6EA] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E2E6EA] bg-[#FAFBFC] text-[11px] text-[#475569]">
                <tr>
                  <th className="px-4 py-3">Usuario</th>
                  <th className="px-4 py-3">Roles</th>
                  <th className="px-4 py-3 text-right">Reportes</th>
                  <th className="px-4 py-3">Autorización</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F2F4]">
                {(usersQuery.data?.items ?? []).map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-3">
                      <div className="font-medium text-[#0F172A]">{u.full_name}</div>
                      <div className="text-[11px] text-[#64748B]">{u.email}</div>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-[#475569]">
                      {u.roles.join(', ')}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">{u.reports_count}</td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() =>
                          toggleCollaborator.mutate({
                            id: u.id,
                            authorized: !u.is_authorized_collaborator,
                          })
                        }
                        className={`rounded border px-2.5 py-1 text-[11px] font-medium ${
                          u.is_authorized_collaborator
                            ? 'border-[#1D4ED8]/25 bg-[#EFF6FF] text-[#1D4ED8]'
                            : 'border-[#CBD2D9] bg-white text-[#475569]'
                        }`}
                      >
                        {u.is_authorized_collaborator ? 'Autorizado (Revocar)' : 'Autorizar colaborador'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: Auditoría */}
      {tab === 'audit' && (
        <div className="overflow-hidden rounded-lg border border-[#E2E6EA] bg-white">
          {!auditQuery.data?.items.length ? (
            <EmptyState
              icon={Database}
              title="Sin eventos de auditoría"
              description="Todas las acciones administrativas quedan registradas aquí de forma inmutable."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E2E6EA] bg-[#FAFBFC] text-[11px] text-[#475569]">
                  <tr>
                    <th className="px-4 py-2.5">Fecha</th>
                    <th className="px-4 py-2.5">Acción</th>
                    <th className="px-4 py-2.5">Actor</th>
                    <th className="px-4 py-2.5">Entidad</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0F2F4]">
                  {auditQuery.data.items.map((log) => (
                    <tr key={log.id}>
                      <td className="px-4 py-2.5 font-mono text-[11px] whitespace-nowrap">
                        {formatDateTimeGt(log.created_at)}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-[11px] font-medium text-[#0F172A]">
                        {log.action}
                      </td>
                      <td className="px-4 py-2.5 text-[#475569]">{log.actor_email || '—'}</td>
                      <td className="px-4 py-2.5 font-mono text-[11px] text-[#64748B]">
                        {log.entity_type}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
