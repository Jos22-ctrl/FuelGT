import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Crosshair, Loader2, LogIn, MapPin, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.tsx';
import { apiRequest } from '../lib/api.ts';
import { getCurrentBrowserPosition, isWithinGuatemala } from '../lib/geo.ts';
import type { Brand, Municipality, Station } from '../shared/types.ts';
import { LocationPickerMap } from './LocationPickerMap.tsx';

interface AddStationSheetProps {
  open: boolean;
  onClose: () => void;
  brands: Brand[];
  municipalities: Municipality[];
  onCreated?: (station: Station) => void;
}

export function AddStationSheet({
  open,
  onClose,
  brands,
  municipalities,
  onCreated,
}: AddStationSheetProps) {
  const { user, isAdmin, refreshStatus } = useAuth();
  const qc = useQueryClient();

  const [commercialName, setCommercialName] = useState('');
  const [brandId, setBrandId] = useState(brands[0]?.id ?? 'brand-independiente');
  const [municipalityId, setMunicipalityId] = useState(municipalities[0]?.id ?? 'mun-2201');
  const [address, setAddress] = useState('');
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [gpsAccuracy, setGpsAccuracy] = useState<number | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [focusKey, setFocusKey] = useState(0);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setFormError(null);
    setGpsError(null);
    if (!brands.some((b) => b.id === brandId) && brands.length > 0) {
      setBrandId(brands[0].id);
    }
    if (!municipalities.some((m) => m.id === municipalityId) && municipalities.length > 0) {
      setMunicipalityId(municipalities[0].id);
    }
  }, [open, brands, municipalities, brandId, municipalityId]);

  const createMutation = useMutation({
    mutationFn: () =>
      apiRequest<{ station: Station }>('/stations', {
        method: 'POST',
        body: JSON.stringify({
          commercial_name: commercialName.trim(),
          brand_id: brandId,
          department_id: 'dep-22',
          municipality_id: municipalityId,
          address: address.trim() || null,
          latitude,
          longitude,
          coordinates_verified: latitude !== null && longitude !== null,
        }),
      }),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['stations'] });
      qc.invalidateQueries({ queryKey: ['stations-all-jutiapa'] });
      qc.invalidateQueries({ queryKey: ['admin-stations'] });
      refreshStatus().catch(() => {});
      setCommercialName('');
      setAddress('');
      setLatitude(null);
      setLongitude(null);
      setGpsAccuracy(null);
      setFormError(null);
      onCreated?.(data.station);
      onClose();
    },
    onError: (err: Error) => {
      setFormError(err.message);
    },
  });

  async function handleUseMyLocation() {
    setGpsError(null);
    setGpsLoading(true);
    try {
      const pos = await getCurrentBrowserPosition();
      if (!isWithinGuatemala(pos.latitude, pos.longitude)) {
        setGpsError(
          `Tu ubicación (${pos.latitude}, ${pos.longitude}) está fuera del territorio de Guatemala. Toca el mapa de Jutiapa para fijar el punto manualmente.`
        );
        return;
      }
      setLatitude(pos.latitude);
      setLongitude(pos.longitude);
      setGpsAccuracy(pos.accuracy);
      setFocusKey((k) => k + 1);
    } catch (err) {
      setGpsError(err instanceof Error ? err.message : 'No se pudo obtener tu ubicación.');
    } finally {
      setGpsLoading(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (commercialName.trim().length < 2) {
      setFormError('Ingresa el nombre comercial de la estación.');
      return;
    }

    if ((latitude === null) !== (longitude === null)) {
      setFormError('Debes definir tanto latitud como longitud, o dejar ambas vacías.');
      return;
    }

    if (latitude !== null && longitude !== null && !isWithinGuatemala(latitude, longitude)) {
      setFormError('Las coordenadas deben estar dentro de Guatemala.');
      return;
    }

    createMutation.mutate();
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#0F172A]/45 backdrop-blur-[1px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-station-title"
    >
      <div
        className="ios-backdrop-in absolute inset-0"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="ios-sheet-up relative z-10 flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-[28px] bg-white shadow-2xl sm:rounded-2xl">
        {/* Drag handle mobile */}
        <div className="flex justify-center pt-2.5 sm:hidden" aria-hidden="true">
          <div className="h-1.5 w-10 rounded-full bg-[#CBD2D9]" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E2E6EA] px-5 py-3.5">
          <div>
            <h3 id="add-station-title" className="font-display text-base font-bold text-[#0F172A]">
              Agregar estación
            </h3>
            <p className="text-[11px] text-[#64748B]">
              {isAdmin
                ? 'Se publicará directamente en el mapa de Jutiapa.'
                : 'Se registrará con tu cuenta y quedará marcada como pendiente de verificación.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana"
            className="flex h-9 w-9 items-center justify-center rounded-full text-[#64748B] hover:bg-[#F0F2F4]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto px-5 py-4 pb-safe">
          {!user ? (
            <div className="space-y-4 py-6 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#EFF6FF] text-[#1D4ED8]">
                <MapPin className="h-6 w-6" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <h4 className="text-sm font-bold text-[#0F172A]">
                  Inicia sesión para agregar estaciones
                </h4>
                <p className="mx-auto max-w-xs text-xs text-[#64748B]">
                  Para mantener la calidad y trazabilidad del mapa, vinculamos cada nueva estación a
                  una cuenta autenticada.
                </p>
              </div>
              <Link
                to="/colaboradores"
                onClick={onClose}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-5 text-xs font-semibold text-white hover:bg-[#1E40AF]"
              >
                <LogIn className="h-4 w-4" aria-hidden="true" />
                Ir a iniciar sesión
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#334155]">Nombre comercial</span>
                <input
                  required
                  value={commercialName}
                  onChange={(e) => setCommercialName(e.target.value)}
                  placeholder="Ej. Texaco El Calvario"
                  className="h-11 w-full rounded-xl border border-[#CBD2D9] bg-white px-3 text-sm text-[#0F172A] focus:border-[#1D4ED8] focus:outline-none sm:h-10 sm:text-xs"
                />
              </label>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#334155]">Marca</span>
                  <select
                    value={brandId}
                    onChange={(e) => setBrandId(e.target.value)}
                    className="h-11 w-full rounded-xl border border-[#CBD2D9] bg-white px-3 text-sm text-[#0F172A] focus:border-[#1D4ED8] focus:outline-none sm:h-10 sm:text-xs"
                  >
                    {brands.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#334155]">Municipio</span>
                  <select
                    value={municipalityId}
                    onChange={(e) => setMunicipalityId(e.target.value)}
                    className="h-11 w-full rounded-xl border border-[#CBD2D9] bg-white px-3 text-sm text-[#0F172A] focus:border-[#1D4ED8] focus:outline-none sm:h-10 sm:text-xs"
                  >
                    {municipalities.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#334155]">
                  Dirección o referencia (opcional)
                </span>
                <input
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Ej. Km 118 Carretera Interamericana, zona 1"
                  className="h-11 w-full rounded-xl border border-[#CBD2D9] bg-white px-3 text-sm text-[#0F172A] focus:border-[#1D4ED8] focus:outline-none sm:h-10 sm:text-xs"
                />
              </label>

              {/* Sección de ubicación */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#334155]">
                    Ubicación en el mapa
                  </span>
                  <button
                    type="button"
                    onClick={handleUseMyLocation}
                    disabled={gpsLoading}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#1D4ED8]/30 bg-[#EFF6FF] px-3 text-xs font-semibold text-[#1D4ED8] hover:bg-[#DBEAFE] disabled:opacity-60"
                  >
                    {gpsLoading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {gpsLoading ? 'Ubicando...' : 'Usar mi ubicación'}
                  </button>
                </div>

                {gpsError && (
                  <div className="rounded-xl border border-[#A16207]/25 bg-[#FEFCE8] px-3 py-2 text-[11px] text-[#854D0E]">
                    {gpsError}
                  </div>
                )}

                <LocationPickerMap
                  latitude={latitude}
                  longitude={longitude}
                  focusKey={focusKey}
                  onChange={(lat, lng) => {
                    setLatitude(lat);
                    setLongitude(lng);
                    setGpsAccuracy(null);
                    setGpsError(null);
                  }}
                />

                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block space-y-1">
                    <span className="text-[11px] text-[#64748B]">Latitud</span>
                    <input
                      type="number"
                      step="0.000001"
                      value={latitude ?? ''}
                      onChange={(e) => {
                        const v = e.target.value;
                        setLatitude(v === '' ? null : Number(v));
                        setGpsAccuracy(null);
                      }}
                      placeholder="14.291700"
                      className="h-9 w-full rounded-lg border border-[#CBD2D9] px-2.5 font-mono text-xs text-[#0F172A] focus:border-[#1D4ED8] focus:outline-none"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] text-[#64748B]">Longitud</span>
                    <input
                      type="number"
                      step="0.000001"
                      value={longitude ?? ''}
                      onChange={(e) => {
                        const v = e.target.value;
                        setLongitude(v === '' ? null : Number(v));
                        setGpsAccuracy(null);
                      }}
                      placeholder="-89.895800"
                      className="h-9 w-full rounded-lg border border-[#CBD2D9] px-2.5 font-mono text-xs text-[#0F172A] focus:border-[#1D4ED8] focus:outline-none"
                    />
                  </label>
                </div>

                {gpsAccuracy !== null && latitude !== null && longitude !== null && (
                  <p className="text-[11px] text-[#1D4ED8]">
                    GPS obtenido con precisión aproximada de ±{gpsAccuracy} m. Puedes mover el punto
                    tocando el mapa si deseas mayor exactitud.
                  </p>
                )}
              </div>

              {formError && (
                <div className="rounded-xl border border-[#991B1B]/25 bg-[#FEF2F2] px-3 py-2 text-xs text-[#991B1B]">
                  {formError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 border-t border-[#E2E6EA] pt-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[42px] rounded-xl border border-[#CBD2D9] px-4 text-xs font-semibold text-[#475569] hover:bg-[#F8FAFC]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#1D4ED8] px-5 text-xs font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-60"
                >
                  {createMutation.isPending && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  )}
                  {createMutation.isPending ? 'Guardando...' : 'Guardar estación'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
