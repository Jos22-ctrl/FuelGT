import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Database, KeyRound, Send, ShieldAlert, UserCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { EmptyState } from '../components/EmptyState.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { apiRequest } from '../lib/api.ts';
import {
  formatDateGt,
  formatGtq,
  reportStatusLabel,
  todayIsoGt,
} from '../lib/format.ts';
import type {
  Brand,
  Municipality,
  PaginatedResponse,
  PriceReport,
  Station,
} from '../shared/types.ts';

interface CatalogsResponse {
  brands: Brand[];
  municipalities: Municipality[];
}

export function CollaboratorsPage() {
  const {
    user,
    isAuthorizedCollaborator,
    isSupabaseAuthActive,
    login,
    register,
    resetPassword,
  } = useAuth();
  const qc = useQueryClient();

  const [authMode, setAuthMode] = useState<'login' | 'register' | 'reset'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [organization, setOrganization] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSuccess, setAuthSuccess] = useState<string | null>(null);
  const [authPending, setAuthPending] = useState(false);

  // Formulario de reporte
  const [stationId, setStationId] = useState('');
  const [proposedStationName, setProposedStationName] = useState('');
  const [proposedBrandId, setProposedBrandId] = useState('brand-independiente');
  const [municipalityId, setMunicipalityId] = useState('mun-2201');
  const [fuelCode, setFuelCode] = useState<'superior' | 'regular' | 'diesel'>('superior');
  const [serviceModality, setServiceModality] = useState<'self_service' | 'full_service' | 'unspecified'>('unspecified');
  const [originalPrice, setOriginalPrice] = useState('');
  const [originalUnit, setOriginalUnit] = useState<'GTQ/galón' | 'GTQ/litro'>('GTQ/galón');
  const [observedAt, setObservedAt] = useState(todayIsoGt());
  const [evidenceUrl, setEvidenceUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [reportFeedback, setReportFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const { data: catalogs } = useQuery({
    queryKey: ['catalogs'],
    queryFn: () => apiRequest<CatalogsResponse>('/catalogs'),
  });

  const { data: stations } = useQuery({
    queryKey: ['stations-select'],
    queryFn: () => apiRequest<PaginatedResponse<Station>>('/stations?department_id=dep-22&page_size=200'),
    enabled: Boolean(user),
  });

  const myReportsQuery = useQuery({
    queryKey: ['reports-mine', user?.id],
    queryFn: () => apiRequest<PaginatedResponse<PriceReport>>('/reports/mine?page_size=50'),
    enabled: Boolean(user),
  });

  const submitReport = useMutation({
    mutationFn: () =>
      apiRequest<{ report: PriceReport }>('/reports', {
        method: 'POST',
        body: JSON.stringify({
          station_id: stationId || null,
          proposed_station_name: stationId ? null : proposedStationName,
          proposed_brand_id: stationId ? null : proposedBrandId,
          department_id: 'dep-22',
          municipality_id: municipalityId,
          fuel_code: fuelCode,
          service_modality: serviceModality,
          original_price: Number(originalPrice),
          original_unit: originalUnit,
          observed_at: observedAt,
          evidence_url: evidenceUrl || null,
          notes: notes || null,
        }),
      }),
    onSuccess: () => {
      setReportFeedback({
        type: 'ok',
        text: 'Reporte enviado correctamente en estado pendiente. Un administrador distinto deberá revisarlo.',
      });
      setOriginalPrice('');
      setProposedStationName('');
      setEvidenceUrl('');
      setNotes('');
      qc.invalidateQueries({ queryKey: ['reports-mine'] });
    },
    onError: (err: Error) => {
      setReportFeedback({ type: 'err', text: err.message });
    },
  });

  async function handleAuthSubmit(e: FormEvent) {
    e.preventDefault();
    setAuthError(null);
    setAuthSuccess(null);
    setAuthPending(true);
    try {
      if (authMode === 'login') {
        await login(email, password);
        setPassword('');
      } else if (authMode === 'register') {
        await register({ email, password, full_name: fullName, organization });
        setPassword('');
      } else {
        await resetPassword(email);
        setAuthSuccess(
          'Te enviamos un enlace de recuperación a tu correo electrónico para restablecer tu contraseña.'
        );
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Error de autenticación.');
    } finally {
      setAuthPending(false);
    }
  }

  const jutiapaMunicipalities = (catalogs?.municipalities ?? []).filter(
    (m) => m.department_id === 'dep-22'
  );

  if (!user) {
    return (
      <div className="mx-auto max-w-md space-y-4">
        <div className="text-center">
          <h2 className="font-display text-2xl font-bold text-[#0F172A]">
            Portal de colaboradores
          </h2>
          <p className="mt-1 text-xs text-[#64748B]">
            Inicia sesión o regístrate para agregar estaciones y enviar reportes de precios verificables en Jutiapa.
          </p>
        </div>

        {/* Estado real de conexión Supabase Auth */}
        <div
          className={`flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-xs ${
            isSupabaseAuthActive
              ? 'border-[#0F5C4D]/25 bg-[#EAF3F1] text-[#0F5C4D]'
              : 'border-[#E2E6EA] bg-[#FAFBFC] text-[#475569]'
          }`}
        >
          <Database className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div className="leading-relaxed">
            {isSupabaseAuthActive ? (
              <span>
                <strong>Supabase Auth conectado.</strong> Tu sesión y recuperación de contraseña
                operan directamente con tu proyecto Supabase.
              </span>
            ) : (
              <span>
                <strong>Modo local activo.</strong> Para habilitar Supabase Auth en producción,
                configura{' '}
                <code className="font-mono text-[11px] text-[#0F172A]">VITE_SUPABASE_URL</code>,{' '}
                <code className="font-mono text-[11px] text-[#0F172A]">VITE_SUPABASE_ANON_KEY</code>,{' '}
                <code className="font-mono text-[11px] text-[#0F172A]">SUPABASE_URL</code> y{' '}
                <code className="font-mono text-[11px] text-[#0F172A]">SUPABASE_SERVICE_ROLE_KEY</code>.
              </span>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E2E6EA] bg-white p-5 sm:p-6">
          <div className="mb-5 grid grid-cols-2 rounded-xl bg-[#F0F2F4] p-1">
            <button
              type="button"
              onClick={() => {
                setAuthMode('login');
                setAuthError(null);
                setAuthSuccess(null);
              }}
              className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors ${
                authMode === 'login' ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#475569]'
              }`}
            >
              Iniciar sesión
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('register');
                setAuthError(null);
                setAuthSuccess(null);
              }}
              className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors ${
                authMode === 'register' ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#475569]'
              }`}
            >
              Registrarse
            </button>
          </div>

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            {authMode === 'register' && (
              <>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#334155]">Nombre completo</span>
                  <input
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="h-11 w-full rounded-xl border border-[#CBD2D9] px-3 text-sm focus:border-[#0F5C4D] focus:outline-none sm:h-10 sm:text-xs"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#334155]">
                    Organización o comunidad (opcional)
                  </span>
                  <input
                    value={organization}
                    onChange={(e) => setOrganization(e.target.value)}
                    className="h-11 w-full rounded-xl border border-[#CBD2D9] px-3 text-sm focus:border-[#0F5C4D] focus:outline-none sm:h-10 sm:text-xs"
                  />
                </label>
              </>
            )}

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#334155]">Correo electrónico</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nombre@correo.com"
                className="h-11 w-full rounded-xl border border-[#CBD2D9] px-3 text-sm focus:border-[#0F5C4D] focus:outline-none sm:h-10 sm:text-xs"
              />
            </label>

            {authMode !== 'reset' && (
              <label className="block space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#334155]">Contraseña</span>
                  {authMode === 'login' && (
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode('reset');
                        setAuthError(null);
                        setAuthSuccess(null);
                      }}
                      className="text-[11px] font-medium text-[#0F5C4D] hover:underline"
                    >
                      ¿Olvidaste tu contraseña?
                    </button>
                  )}
                </div>
                <input
                  type="password"
                  required
                  minLength={authMode === 'register' ? 8 : 1}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-11 w-full rounded-xl border border-[#CBD2D9] px-3 text-sm focus:border-[#0F5C4D] focus:outline-none sm:h-10 sm:text-xs"
                />
              </label>
            )}

            {authMode === 'reset' && (
              <p className="flex items-start gap-2 rounded-xl bg-[#F8FAFC] px-3 py-2.5 text-[11px] text-[#475569]">
                <KeyRound className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0F5C4D]" aria-hidden="true" />
                Ingresa tu correo registrado para recibir un enlace de recuperación de Supabase Auth.
              </p>
            )}

            {authError && (
              <div className="rounded-xl border border-[#991B1B]/25 bg-[#FEF2F2] px-3 py-2.5 text-xs text-[#991B1B]">
                {authError}
              </div>
            )}

            {authSuccess && (
              <div className="flex items-start gap-2 rounded-xl border border-[#0F5C4D]/25 bg-[#EAF3F1] px-3 py-2.5 text-xs text-[#0F5C4D]">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{authSuccess}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={authPending}
              className="min-h-[44px] w-full rounded-xl bg-[#0F5C4D] px-4 text-xs font-semibold text-white hover:bg-[#0B463A] disabled:opacity-60"
            >
              {authPending
                ? 'Procesando...'
                : authMode === 'login'
                  ? 'Entrar al portal'
                  : authMode === 'register'
                    ? 'Crear cuenta de colaborador'
                    : 'Enviar enlace de recuperación'}
            </button>

            {authMode === 'reset' && (
              <button
                type="button"
                onClick={() => {
                  setAuthMode('login');
                  setAuthError(null);
                  setAuthSuccess(null);
                }}
                className="w-full py-1 text-xs font-medium text-[#475569] hover:text-[#0F172A]"
              >
                ← Volver a iniciar sesión
              </button>
            )}
          </form>

          {authMode === 'register' && (
            <p className="mt-4 text-[11px] leading-relaxed text-[#64748B]">
              Tu cuenta se activa al instante (sin confirmación por correo por ahora) y podrás
              agregar nuevas estaciones al mapa de inmediato. Para enviar reportes de precios, un
              administrador deberá autorizar tu cuenta.
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E2E6EA] bg-white p-5">
        <div>
          <h2 className="font-display text-lg font-bold text-[#0F172A]">{user.full_name}</h2>
          <p className="text-xs text-[#64748B]">{user.email}</p>
        </div>
        <div className="flex items-center gap-2 text-xs font-medium">
          {isAuthorizedCollaborator ? (
            <span className="inline-flex items-center gap-1.5 rounded border border-[#0F5C4D]/25 bg-[#EAF3F1] px-2.5 py-1 text-[#0F5C4D]">
              <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Autorizado para reportar
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded border border-[#A16207]/25 bg-[#FEFCE8] px-2.5 py-1 text-[#A16207]">
              <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
              Pendiente de autorización administrativa
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Formulario de reporte */}
        <section className="rounded-lg border border-[#E2E6EA] bg-white p-6">
          <h3 className="text-base font-semibold text-[#0F172A]">Enviar reporte de precio</h3>
          <p className="mt-0.5 text-xs text-[#64748B]">
            Los reportes quedan pendientes de validación por un administrador distinto al autor.
          </p>

          {!isAuthorizedCollaborator ? (
            <div className="mt-4 rounded-md border border-[#E2E6EA] bg-[#FAFBFC] p-4 text-xs text-[#475569]">
              Tu cuenta fue creada correctamente. Un administrador debe autorizarte desde el panel
              de Gestión de Colaboradores antes de habilitar el envío de reportes.
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setReportFeedback(null);
                submitReport.mutate();
              }}
              className="mt-4 space-y-3.5"
            >
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#334155]">Estación registrada</span>
                <select
                  value={stationId}
                  onChange={(e) => setStationId(e.target.value)}
                  className="h-9 w-full rounded-md border border-[#CBD2D9] bg-white px-2.5 text-xs"
                >
                  <option value="">Nueva estación (proponer nombre abajo)</option>
                  {(stations?.items ?? []).map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.commercial_name} — {s.municipality_name}
                    </option>
                  ))}
                </select>
              </label>

              {!stationId && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-[#334155]">Nombre comercial observado</span>
                    <input
                      required
                      value={proposedStationName}
                      onChange={(e) => setProposedStationName(e.target.value)}
                      className="h-9 w-full rounded-md border border-[#CBD2D9] px-2.5 text-xs"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-[#334155]">Marca</span>
                    <select
                      value={proposedBrandId}
                      onChange={(e) => setProposedBrandId(e.target.value)}
                      className="h-9 w-full rounded-md border border-[#CBD2D9] bg-white px-2.5 text-xs"
                    >
                      {(catalogs?.brands ?? []).map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#334155]">Municipio (Jutiapa)</span>
                  <select
                    value={municipalityId}
                    onChange={(e) => setMunicipalityId(e.target.value)}
                    className="h-9 w-full rounded-md border border-[#CBD2D9] bg-white px-2.5 text-xs"
                  >
                    {jutiapaMunicipalities.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#334155]">Combustible</span>
                  <select
                    value={fuelCode}
                    onChange={(e) => setFuelCode(e.target.value as 'superior' | 'regular' | 'diesel')}
                    className="h-9 w-full rounded-md border border-[#CBD2D9] bg-white px-2.5 text-xs"
                  >
                    <option value="superior">Gasolina superior</option>
                    <option value="regular">Gasolina regular</option>
                    <option value="diesel">Diésel</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#334155]">Precio observado (Q)</span>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    max="200"
                    required
                    value={originalPrice}
                    onChange={(e) => setOriginalPrice(e.target.value)}
                    className="h-9 w-full rounded-md border border-[#CBD2D9] px-2.5 font-mono text-xs"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#334155]">Unidad original</span>
                  <select
                    value={originalUnit}
                    onChange={(e) => setOriginalUnit(e.target.value as 'GTQ/galón' | 'GTQ/litro')}
                    className="h-9 w-full rounded-md border border-[#CBD2D9] bg-white px-2.5 text-xs"
                  >
                    <option value="GTQ/galón">GTQ/galón</option>
                    <option value="GTQ/litro">GTQ/litro</option>
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#334155]">Modalidad</span>
                  <select
                    value={serviceModality}
                    onChange={(e) =>
                      setServiceModality(
                        e.target.value as 'self_service' | 'full_service' | 'unspecified'
                      )
                    }
                    className="h-9 w-full rounded-md border border-[#CBD2D9] bg-white px-2.5 text-xs"
                  >
                    <option value="unspecified">No especificada</option>
                    <option value="self_service">Autoservicio</option>
                    <option value="full_service">Servicio completo</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#334155]">Fecha de observación</span>
                  <input
                    type="date"
                    required
                    value={observedAt}
                    onChange={(e) => setObservedAt(e.target.value)}
                    className="h-9 w-full rounded-md border border-[#CBD2D9] px-2.5 text-xs"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#334155]">
                    Enlace de evidencia (opcional)
                  </span>
                  <input
                    type="url"
                    placeholder="https://..."
                    value={evidenceUrl}
                    onChange={(e) => setEvidenceUrl(e.target.value)}
                    className="h-9 w-full rounded-md border border-[#CBD2D9] px-2.5 text-xs"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#334155]">Notas (opcional)</span>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Referencia de ubicación o confirmación visual de pizarra"
                  className="w-full rounded-md border border-[#CBD2D9] p-2.5 text-xs"
                />
              </label>

              {reportFeedback && (
                <div
                  className={`rounded-md border px-3 py-2 text-xs ${
                    reportFeedback.type === 'ok'
                      ? 'border-[#0F5C4D]/25 bg-[#EAF3F1] text-[#0F5C4D]'
                      : 'border-[#991B1B]/25 bg-[#FEF2F2] text-[#991B1B]'
                  }`}
                >
                  {reportFeedback.text}
                </div>
              )}

              <button
                type="submit"
                disabled={submitReport.isPending}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#0F5C4D] px-4 py-2 text-xs font-medium text-white hover:bg-[#0B463A] disabled:opacity-60"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                {submitReport.isPending ? 'Enviando...' : 'Enviar reporte'}
              </button>
            </form>
          )}
        </section>

        {/* Mis contribuciones */}
        <section className="rounded-lg border border-[#E2E6EA] bg-white p-6">
          <h3 className="text-base font-semibold text-[#0F172A]">Mis contribuciones</h3>
          <p className="mt-0.5 text-xs text-[#64748B]">
            Estado de revisión de tus reportes enviados
          </p>

          <div className="mt-4">
            {!myReportsQuery.data?.items.length ? (
              <EmptyState
                icon={Send}
                title="Aún no has enviado reportes"
                description="Tus reportes aparecerán aquí con su estado (pendiente, en revisión, aprobado o rechazado)."
              />
            ) : (
              <ul className="divide-y divide-[#F0F2F4]">
                {myReportsQuery.data.items.map((rep) => (
                  <li key={rep.id} className="py-3 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-semibold text-[#0F172A]">
                          {rep.station_name || rep.proposed_station_name} · {rep.fuel_name}
                        </div>
                        <div className="mt-0.5 text-[11px] text-[#64748B]">
                          {rep.municipality_name} · {formatDateGt(rep.observed_at)}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-mono font-semibold text-[#0F172A]">
                          {formatGtq(rep.price_gtq_gallon)}
                        </div>
                        <div className="mt-0.5 text-[11px] font-medium text-[#475569]">
                          {reportStatusLabel(rep.status)}
                        </div>
                      </div>
                    </div>
                    {rep.review_notes && (
                      <p className="mt-1.5 rounded bg-[#F8FAFC] px-2.5 py-1.5 text-[11px] text-[#475569]">
                        Nota de revisión: {rep.review_notes}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
