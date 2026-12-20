import {
  AlertTriangle,
  CheckCircle2,
  Database,
  ExternalLink,
  FileText,
  KeyRound,
  LogIn,
  LogOut,
  Monitor,
  Moon,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  User,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.tsx';
import {
  usePreferences,
  type DefaultFuelPreference,
  type DefaultModalityPreference,
  type ThemePreference,
} from '../context/PreferencesContext.tsx';

const THEME_OPTIONS: Array<{ value: ThemePreference; label: string; Icon: typeof Sun }> = [
  { value: 'light', label: 'Claro', Icon: Sun },
  { value: 'dark', label: 'Oscuro', Icon: Moon },
  { value: 'system', label: 'Sistema', Icon: Monitor },
];

export function SettingsPage() {
  const { user, isAdmin, isAuthorizedCollaborator, isSupabaseAuthActive, logout, resetPassword } =
    useAuth();
  const { preferences, resolvedTheme, updatePreferences, resetPreferences } = usePreferences();
  const location = useLocation();

  const [resetMessage, setResetMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );
  const [resetBusy, setResetBusy] = useState(false);

  useEffect(() => {
    if (location.hash === '#terminos') {
      const el = document.getElementById('terminos');
      if (el) {
        window.setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
      }
    }
  }, [location.hash]);

  async function handlePasswordReset() {
    if (!user?.email) return;
    setResetMessage(null);
    setResetBusy(true);
    try {
      await resetPassword(user.email);
      setResetMessage({
        type: 'ok',
        text: `Enviamos un enlace de recuperación a ${user.email}.`,
      });
    } catch (err) {
      setResetMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'No se pudo enviar el enlace.',
      });
    } finally {
      setResetBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h2 className="font-display text-xl font-bold text-[#0F172A]">Configuración</h2>
        <p className="mt-0.5 text-xs text-[#64748B]">
          Apariencia, preferencias de consulta, estado de tu cuenta y términos de uso de FuelGT.
        </p>
      </div>

      {/* 1. Apariencia (Modo oscuro) */}
      <section className="rounded-2xl border border-[#E2E6EA] bg-white p-5 space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#1D4ED8]">
            {resolvedTheme === 'dark' ? (
              <Moon className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Sun className="h-4 w-4" aria-hidden="true" />
            )}
          </div>
          <div>
            <h3 className="text-sm font-bold text-[#0F172A]">Apariencia</h3>
            <p className="text-xs text-[#64748B]">
              Elige el tema visual que prefieras. Activo:{' '}
              <span className="font-medium text-[#0F172A]">
                {resolvedTheme === 'dark' ? 'Modo oscuro' : 'Modo claro'}
              </span>
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 rounded-2xl bg-[#F0F2F4] p-1.5">
          {THEME_OPTIONS.map(({ value, label, Icon }) => {
            const active = preferences.theme === value;
            return (
              <button
                key={value}
                type="button"
                onClick={() => updatePreferences({ theme: value })}
                aria-pressed={active}
                className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-3 text-xs font-semibold transition-all ${
                  active
                    ? 'bg-white text-[#1D4ED8] shadow-xs'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. Cuenta y sesión */}
      <section className="rounded-2xl border border-[#E2E6EA] bg-white p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#1D4ED8]">
              <User className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#0F172A]">Cuenta y acceso</h3>
              <p className="text-xs text-[#64748B]">
                Gestiona tu sesión y permisos dentro de FuelGT.
              </p>
            </div>
          </div>
          <span
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-semibold ${
              isSupabaseAuthActive
                ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                : 'bg-[#F0F2F4] text-[#475569]'
            }`}
          >
            <Database className="h-3 w-3" aria-hidden="true" />
            {isSupabaseAuthActive ? 'Supabase Auth' : 'Modo local'}
          </span>
        </div>

        {user ? (
          <div className="space-y-3 rounded-xl border border-[#E2E6EA] bg-[#FAFBFC] p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="text-sm font-bold text-[#0F172A]">{user.full_name}</div>
                <div className="text-xs text-[#64748B]">{user.email}</div>
              </div>
              <span className="inline-flex items-center gap-1 rounded-lg bg-[#EFF6FF] px-2.5 py-1 text-[11px] font-semibold text-[#1D4ED8]">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                {isAdmin
                  ? 'Administrador'
                  : isAuthorizedCollaborator
                    ? 'Colaborador autorizado'
                    : 'Usuario registrado'}
              </span>
            </div>

            {resetMessage && (
              <div
                className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-xs ${
                  resetMessage.type === 'ok'
                    ? 'border-[#1D4ED8]/25 bg-[#EFF6FF] text-[#1D4ED8]'
                    : 'border-[#991B1B]/25 bg-[#FEF2F2] text-[#991B1B]'
                }`}
              >
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{resetMessage.text}</span>
              </div>
            )}

            <div className="flex flex-wrap gap-2 pt-1">
              <Link
                to="/colaboradores"
                className="inline-flex min-h-[42px] flex-1 items-center justify-center rounded-xl border border-[#CBD2D9] bg-white px-4 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC] sm:flex-none"
              >
                Ir a mis reportes
              </Link>

              {isSupabaseAuthActive && (
                <button
                  type="button"
                  onClick={handlePasswordReset}
                  disabled={resetBusy}
                  className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#CBD2D9] bg-white px-4 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC] disabled:opacity-60 sm:flex-none"
                >
                  <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                  {resetBusy ? 'Enviando...' : 'Cambiar contraseña'}
                </button>
              )}

              <button
                type="button"
                onClick={() => logout()}
                className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#991B1B]/30 bg-[#FEF2F2] px-4 text-xs font-semibold text-[#991B1B] sm:flex-none"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Cerrar sesión
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3 rounded-xl border border-[#E2E6EA] bg-[#FAFBFC] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-xs text-[#475569]">
              Aún no has iniciado sesión. Inicia sesión o regístrate para agregar estaciones y
              colaborar con precios reales en Jutiapa.
            </div>
            <Link
              to="/colaboradores"
              className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#1D4ED8] px-4 text-xs font-semibold text-white hover:bg-[#1E40AF]"
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
              Iniciar sesión
            </Link>
          </div>
        )}
      </section>

      {/* 3. Preferencias de consulta */}
      <section className="rounded-2xl border border-[#E2E6EA] bg-white p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#1D4ED8]">
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#0F172A]">Preferencias de consulta</h3>
              <p className="text-xs text-[#64748B]">
                Se guardan localmente en este dispositivo.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={resetPreferences}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-xl px-2.5 text-xs font-medium text-[#475569] hover:bg-[#F0F2F4]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Restablecer
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-[#334155]">Combustible preferido</span>
            <select
              value={preferences.defaultFuel}
              onChange={(e) =>
                updatePreferences({ defaultFuel: e.target.value as DefaultFuelPreference })
              }
              className="h-10 rounded-xl border border-[#CBD2D9] bg-white px-3 text-xs text-[#0F172A]"
            >
              <option value="all">Todos los combustibles</option>
              <option value="superior">Gasolina superior</option>
              <option value="regular">Gasolina regular</option>
              <option value="diesel">Diésel</option>
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-[#334155]">Modalidad preferida</span>
            <select
              value={preferences.defaultModality}
              onChange={(e) =>
                updatePreferences({ defaultModality: e.target.value as DefaultModalityPreference })
              }
              className="h-10 rounded-xl border border-[#CBD2D9] bg-white px-3 text-xs text-[#0F172A]"
            >
              <option value="all">Todas las modalidades</option>
              <option value="self_service">Autoservicio</option>
              <option value="full_service">Servicio completo</option>
            </select>
          </label>
        </div>

        <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-[#E2E6EA] bg-[#FAFBFC] px-4 py-3">
          <div>
            <div className="text-xs font-semibold text-[#0F172A]">
              Mostrar referencia MEM en estaciones sin reporte
            </div>
            <div className="text-[11px] text-[#64748B]">
              Usa el promedio oficial departamental del MEM como guía comparativa.
            </div>
          </div>
          <input
            type="checkbox"
            checked={preferences.showMemBaseline}
            onChange={(e) => updatePreferences({ showMemBaseline: e.target.checked })}
            className="h-5 w-5 rounded accent-[#1D4ED8]"
          />
        </label>
      </section>

      {/* 4. Términos, condiciones y aviso sobre actualización de precios */}
      <section
        id="terminos"
        className="scroll-mt-20 rounded-2xl border border-[#E2E6EA] bg-white p-5 space-y-4"
      >
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#1D4ED8]">
            <FileText className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-[#0F172A]">Términos y condiciones</h3>
            <p className="text-xs text-[#64748B]">
              Última revisión: diciembre de 2026 · Proyecto independiente FuelGT
            </p>
          </div>
        </div>

        {/* Aviso destacado sobre vigencia de precios */}
        <div className="flex items-start gap-3 rounded-xl border border-[#A16207]/30 bg-[#FEFCE8] p-3.5 text-xs text-[#854D0E]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div className="leading-relaxed">
            <strong>Aviso importante sobre actualización:</strong> Algunos precios mostrados en
            FuelGT <strong>no están actualizados a la última hora</strong>. Las tarifas oficiales
            dependen de la fecha de publicación del Ministerio de Energía y Minas (MEM — DGH) y los
            precios individuales dependen de observaciones enviadas y verificadas por la comunidad.
          </div>
        </div>

        <div className="space-y-3 text-xs leading-relaxed text-[#475569]">
          <div>
            <h4 className="font-semibold text-[#0F172A]">
              1. Precios de referencia vs. precios en estación
            </h4>
            <p className="mt-0.5">
              Los promedios departamentales del MEM se muestran únicamente como referencia
              orientativa. Cada estación de servicio en Guatemala puede fijar precios distintos por
              ubicación, modalidad (autoservicio o servicio completo) y costos operativos.
            </p>
          </div>

          <div>
            <h4 className="font-semibold text-[#0F172A]">
              2. Uso exclusivamente informativo
            </h4>
            <p className="mt-0.5">
              FuelGT ofrece esta información sin garantía de exactitud en tiempo real y no sustituye
              el precio visible en el surtidor. Confirma siempre el monto vigente directamente en la
              estación antes de abastecerte.
            </p>
          </div>

          <div>
            <h4 className="font-semibold text-[#0F172A]">
              3. Aportes comunitarios y nuevas estaciones
            </h4>
            <p className="mt-0.5">
              Al registrar una estación o reportar un precio, te comprometes a ingresar datos reales
              y verificables. Los registros quedan sujetos a revisión y FuelGT puede editar o
              retirar entradas duplicadas, inexactas o fuera de lugar.
            </p>
          </div>

          <div>
            <h4 className="font-semibold text-[#0F172A]">
              4. Privacidad y uso de la ubicación (GPS)
            </h4>
            <p className="mt-0.5">
              La geolocalización se utiliza únicamente cuando la activas en tu navegador para
              ordenar estaciones cercanas o ubicar un punto al agregar una gasolinera. Tus
              preferencias visuales (como el modo oscuro) se guardan solo en tu dispositivo.
            </p>
          </div>

          <div>
            <h4 className="font-semibold text-[#0F172A]">5. Fuentes públicas y autonomía</h4>
            <p className="mt-0.5">
              FuelGT es una plataforma independiente no afiliada oficialmente al Ministerio de
              Energía y Minas ni a ninguna marca distribuidora. Las referencias oficiales enlazan a
              su fuente pública (
              <a
                href="https://www.mem.gob.gt"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-0.5 font-semibold text-[#1D4ED8] hover:underline"
              >
                mem.gob.gt
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
              ).
            </p>
          </div>
        </div>
      </section>

      {/* Resumen de versión */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-[#64748B]">
        <span>FuelGT · Jutiapa, Guatemala</span>
        <span className="font-mono">GTQ/gal · America/Guatemala · v1.0</span>
      </div>
    </div>
  );
}
