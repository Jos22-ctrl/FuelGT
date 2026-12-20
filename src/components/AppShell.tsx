import {
  BarChart3,
  ChevronRight,
  Clock,
  Fuel,
  Heart,
  Home,
  LogOut,
  MapPin,
  Moon,
  MoreHorizontal,
  Settings,
  Shield,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.tsx';
import { usePreferences } from '../context/PreferencesContext.tsx';
import { CreditsNotice } from './CreditsNotice.tsx';

const DESKTOP_NAV_ITEMS = [
  { to: '/', label: 'Inicio', Icon: Home, exact: true },
  { to: '/precios', label: 'Precios', Icon: Fuel, exact: false },
  { to: '/estaciones', label: 'Estaciones', Icon: MapPin, exact: false },
  { to: '/estadisticas', label: 'Estadísticas', Icon: BarChart3, exact: false },
  { to: '/historial', label: 'Historial', Icon: Clock, exact: false },
  { to: '/colaboradores', label: 'Colaboradores', Icon: Users, exact: false },
  { to: '/admin', label: 'Administración', Icon: Shield, exact: false },
  { to: '/configuracion', label: 'Configuración', Icon: Settings, exact: false },
];

const MOBILE_PRIMARY_TABS = [
  { to: '/', label: 'Inicio', Icon: Home, exact: true },
  { to: '/precios', label: 'Precios', Icon: Fuel, exact: false },
  { to: '/estaciones', label: 'Mapa', Icon: MapPin, exact: false },
  { to: '/estadisticas', label: 'Gráficas', Icon: BarChart3, exact: false },
];

const ROUTE_TITLES: Record<string, string> = {
  '/': 'FuelGT',
  '/precios': 'Precios',
  '/estaciones': 'Estaciones',
  '/estadisticas': 'Estadísticas',
  '/historial': 'Historial',
  '/colaboradores': 'Colaboradores',
  '/admin': 'Administración',
  '/configuracion': 'Configuración',
};

export function AppShell({ children }: { children: ReactNode }) {
  const { user, status, isAdmin, logout } = useAuth();
  const { resolvedTheme, toggleDarkMode } = usePreferences();
  const [moreSheetOpen, setMoreSheetOpen] = useState(false);
  const location = useLocation();
  const currentTitle = ROUTE_TITLES[location.pathname] ?? 'FuelGT';
  const isMoreRouteActive = ['/historial', '/colaboradores', '/admin', '/configuracion'].includes(
    location.pathname
  );

  return (
    <div className="min-h-screen overflow-x-clip bg-[#F3F5F7] text-[#0F172A] lg:flex">
      {/* Desktop Sidebar (expande limpiamente en escritorio >= 1024px) */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-20 lg:flex lg:w-60 lg:flex-col lg:justify-between lg:border-r lg:border-[#E2E6EA] lg:bg-white dark:lg:border-[#24303e] dark:lg:bg-[#131b24]">
        <div>
          <div className="flex h-16 items-center border-b border-[#E2E6EA] px-5 dark:border-[#24303e]">
            <Link
              to="/"
              className="font-display text-xl font-bold tracking-tight text-[#0F172A] dark:text-[#F1F5F9] whitespace-nowrap shrink-0"
            >
              Fuel<span className="text-[#1D4ED8]">GT</span>
            </Link>
          </div>

          <nav aria-label="Navegación principal" className="space-y-0.5 px-3 py-4">
            {DESKTOP_NAV_ITEMS.map(({ to, label, Icon, exact }) => (
              <NavLink
                key={to}
                to={to}
                end={exact}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-[#EFF6FF] text-[#1D4ED8] dark:bg-blue-950/40 dark:text-[#93C5FD]'
                      : 'text-[#475569] dark:text-[#CBD2D9] hover:bg-[#EEF1F4] dark:hover:bg-[#1E2937] active:bg-[#DBEAFE] dark:active:bg-blue-900/30 hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="border-t border-[#E2E6EA] dark:border-[#24303e] p-4 space-y-3">
          <div className="text-[11px] leading-relaxed text-[#64748B] dark:text-[#94A3B8]">
            <div className="font-semibold text-[#334155] dark:text-[#E2E8F0]">Fuente oficial MEM</div>
            <div>Jutiapa · Guatemala · GTQ/gal</div>
          </div>

          {user ? (
            <div className="border-t border-[#E2E6EA] dark:border-[#24303e] pt-3">
              <div className="truncate text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">{user.full_name}</div>
              <div className="truncate text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                {isAdmin
                  ? 'Administrador'
                  : user.is_authorized_collaborator
                    ? 'Colaborador autorizado'
                    : 'Pendiente de autorización'}
              </div>
              <button
                type="button"
                onClick={() => logout()}
                className="mt-2 inline-flex w-full min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-[#CBD2D9] dark:border-[#334155] px-3 py-1.5 text-xs font-medium text-[#334155] dark:text-[#E2E8F0] hover:bg-[#EEF1F4] dark:hover:bg-[#1E2937] active:bg-[#DBEAFE] dark:active:bg-blue-900/30 transition-colors whitespace-nowrap"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Cerrar sesión
              </button>
            </div>
          ) : (
            <Link
              to="/colaboradores"
              className="flex w-full min-h-[40px] items-center justify-center rounded-xl bg-[#1D4ED8] px-3 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF] transition-colors whitespace-nowrap"
            >
              Iniciar sesión
            </Link>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-h-screen min-w-0 flex-1 flex-col lg:pl-60">
        {/* iOS-style Translucent Navigation Bar (respeta notch / Dynamic Island) */}
        <header className="sticky top-0 z-30 border-b border-[#E2E6EA]/70 ios-glass pt-safe lg:border-[#E2E6EA]/80">
          <div className="flex h-14 items-center justify-between gap-4 px-4 sm:px-6 lg:h-16 lg:px-8">
            <div className="flex items-center gap-2 min-w-0">
              <Link
                to="/"
                className="font-display text-[19px] font-extrabold tracking-tight text-[#0F172A] whitespace-nowrap lg:hidden"
              >
                Fuel<span className="text-[#1D4ED8]">GT</span>
              </Link>
              {location.pathname !== '/' && (
                <span className="text-[#CBD2D9] lg:hidden" aria-hidden="true">/</span>
              )}
              <h1
                className={`truncate font-display text-[15px] font-semibold text-[#0F172A] sm:text-base ${
                  location.pathname === '/' ? 'hidden lg:block' : 'block'
                }`}
              >
                {location.pathname === '/' ? 'Resumen de precios' : currentTitle}
              </h1>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={toggleDarkMode}
                aria-label={resolvedTheme === 'dark' ? 'Activar modo claro' : 'Activar modo oscuro'}
                title={resolvedTheme === 'dark' ? 'Modo claro' : 'Modo oscuro'}
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#E2E6EA]/80 bg-white/70 text-[#475569] active:scale-95 transition-transform"
              >
                {resolvedTheme === 'dark' ? (
                  <Sun className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Moon className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
              <Link
                to="/colaboradores"
                className="inline-flex min-h-[38px] items-center justify-center rounded-full bg-[#1D4ED8] px-4 text-xs font-semibold text-white active:scale-95 hover:bg-[#1E40AF] transition-all whitespace-nowrap shrink-0"
              >
                {user ? 'Reportar' : 'Entrar'}
              </Link>
            </div>
          </div>
        </header>

        {/* Main Viewport — padding bottom seguro para Home Indicator + Tab Bar en iPhone */}
        <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 pt-4 pb-tabbar-safe sm:px-6 sm:pt-6 lg:px-8 lg:pb-10">
          {children}
          <CreditsNotice />
        </main>

        {/* Quiet footer (visible sobre todo en desktop y al final del scroll) */}
        <footer className="hidden border-t border-[#E2E6EA] bg-white px-4 py-4 text-xs text-[#64748B] sm:px-6 lg:block lg:px-8">
          <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-2">
            <span>
              FuelGT · Referencias públicas del Ministerio de Energía y Minas (MEM — DGH).
            </span>
            <div className="flex items-center gap-4">
              <Link to="/configuracion#terminos" className="hover:text-[#1D4ED8] hover:underline">
                Términos y condiciones
              </Link>
              <span>
                {status && !status.supabase_configured
                  ? 'Modo local activo'
                  : 'GTQ / galón · America/Guatemala'}
              </span>
            </div>
          </div>
        </footer>
      </div>

      {/* iOS Translucent Bottom Tab Bar (Thumb-zone + Home Indicator safe area) */}
      <nav
        aria-label="Navegación móvil"
        className="fixed bottom-0 left-0 right-0 z-30 border-t border-[#E2E6EA]/75 ios-glass pb-safe lg:hidden"
      >
        <div className="grid h-[58px] grid-cols-5 items-center px-1">
          {MOBILE_PRIMARY_TABS.map(({ to, label, Icon, exact }) => (
            <NavLink
              key={to}
              to={to}
              end={exact}
              className={({ isActive }) =>
                `flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-medium active:scale-95 transition-all ${
                  isActive ? 'text-[#1D4ED8]' : 'text-[#64748B]'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={`flex h-7 w-11 items-center justify-center rounded-full transition-colors active:bg-[#DBEAFE] dark:active:bg-blue-900/30 ${
                      isActive ? 'bg-[#EFF6FF] dark:bg-blue-950/40' : 'bg-transparent'
                    }`}
                  >
                    <Icon
                      className="h-[19px] w-[19px]"
                      strokeWidth={isActive ? 2.4 : 1.9}
                      aria-hidden="true"
                    />
                  </span>
                  <span className={isActive ? 'font-semibold' : ''}>{label}</span>
                </>
              )}
            </NavLink>
          ))}

          <button
            type="button"
            onClick={() => setMoreSheetOpen(true)}
            aria-label="Más secciones"
            className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-medium active:scale-95 transition-all ${
              isMoreRouteActive || moreSheetOpen ? 'text-[#1D4ED8]' : 'text-[#64748B]'
            }`}
          >
            <span
              className={`flex h-7 w-11 items-center justify-center rounded-full transition-colors active:bg-[#DBEAFE] dark:active:bg-blue-900/30 ${
                isMoreRouteActive || moreSheetOpen ? 'bg-[#EFF6FF] dark:bg-blue-950/40' : 'bg-transparent'
              }`}
            >
              <MoreHorizontal
                className="h-[19px] w-[19px]"
                strokeWidth={isMoreRouteActive ? 2.4 : 1.9}
                aria-hidden="true"
              />
            </span>
            <span className={isMoreRouteActive ? 'font-semibold' : ''}>Más</span>
          </button>
        </div>
      </nav>

      {/* iOS Bottom Sheet Drawer ("Más") */}
      {moreSheetOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="ios-backdrop-in fixed inset-0 bg-slate-900/40 backdrop-blur-[2px]"
            onClick={() => setMoreSheetOpen(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Menú adicional FuelGT"
            className="ios-sheet-up fixed bottom-0 left-0 right-0 max-h-[85vh] overflow-y-auto overscroll-contain rounded-t-[28px] bg-[#F3F5F7] px-4 pt-2.5 pb-safe shadow-2xl"
          >
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[#CBD2D9]" aria-hidden="true" />
            <div className="mb-3 flex items-center justify-between">
              <span className="font-display text-base font-bold text-[#0F172A]">Más opciones</span>
              <button
                type="button"
                onClick={() => setMoreSheetOpen(false)}
                aria-label="Cerrar menú"
                className="flex h-11 w-11 items-center justify-center rounded-full text-[#475569] hover:bg-[#F0F2F4]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="overflow-hidden rounded-2xl border border-[#E2E6EA] bg-white divide-y divide-[#F0F2F4]">
              {[
                {
                  to: '/historial',
                  label: 'Historial de precios',
                  sub: 'Cortes anteriores y variaciones en Q',
                  Icon: Clock,
                },
                {
                  to: '/colaboradores',
                  label: 'Portal de colaboradores',
                  sub: 'Iniciar sesión y reportar precios verificables',
                  Icon: Users,
                },
                {
                  to: '/admin',
                  label: 'Administración y Data Engine',
                  sub: 'Importar PDF/Excel/CSV del MEM y revisar reportes',
                  Icon: Shield,
                },
                {
                  to: '/configuracion',
                  label: 'Configuración y términos',
                  sub: 'Modo oscuro, cuenta, preferencias y aviso de precios',
                  Icon: Settings,
                },
              ].map(({ to, label, sub, Icon }) => (
                <Link
                  key={to}
                  to={to}
                  onClick={() => setMoreSheetOpen(false)}
                  className="flex min-h-[60px] items-center gap-3.5 px-4 py-3 active:bg-[#EFF6FF] transition-colors"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#1D4ED8]">
                    <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[14px] font-semibold text-[#0F172A]">{label}</div>
                    <div className="truncate text-[11px] text-[#64748B]">{sub}</div>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-[#94A3B8]" aria-hidden="true" />
                </Link>
              ))}
            </div>

            <div className="pb-3 pt-3">
              {user && (
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    setMoreSheetOpen(false);
                  }}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-[#CBD2D9] bg-white text-xs font-semibold text-[#334155] active:scale-[0.98]"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  Cerrar sesión ({user.full_name})
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setMoreSheetOpen(false);
                  window.setTimeout(() => {
                    const el = document.getElementById('creditos-aviso') as HTMLDetailsElement | null;
                    if (el) {
                      el.open = true;
                      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    }
                  }, 180);
                }}
                className="mt-2.5 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-[#E2E6EA] bg-white px-4 text-xs font-semibold text-[#1D4ED8] active:bg-[#EFF6FF]"
              >
                <Heart className="h-4 w-4 shrink-0" aria-hidden="true" />
                Proyecto sin fines de lucro · Créditos y fuentes
              </button>

              <div className="pt-3 text-center text-[11px] text-[#64748B]">
                Datos públicos MEM (DGH) · {status?.supabase_configured ? 'Supabase activo' : 'Modo local'} · GTQ/gal
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
