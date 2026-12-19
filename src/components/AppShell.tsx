import {
  BarChart3,
  Clock,
  Fuel,
  Home,
  LogOut,
  MapPin,
  MoreHorizontal,
  Shield,
  Users,
  X,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.tsx';

const DESKTOP_NAV_ITEMS = [
  { to: '/', label: 'Inicio', Icon: Home, exact: true },
  { to: '/precios', label: 'Precios', Icon: Fuel, exact: false },
  { to: '/estaciones', label: 'Estaciones', Icon: MapPin, exact: false },
  { to: '/estadisticas', label: 'Estadísticas', Icon: BarChart3, exact: false },
  { to: '/historial', label: 'Historial', Icon: Clock, exact: false },
  { to: '/colaboradores', label: 'Colaboradores', Icon: Users, exact: false },
  { to: '/admin', label: 'Administración', Icon: Shield, exact: false },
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
};

export function AppShell({ children }: { children: ReactNode }) {
  const { user, status, isAdmin, logout } = useAuth();
  const [moreSheetOpen, setMoreSheetOpen] = useState(false);
  const location = useLocation();
  const currentTitle = ROUTE_TITLES[location.pathname] ?? 'FuelGT';
  const isMoreRouteActive = ['/historial', '/colaboradores', '/admin'].includes(
    location.pathname
  );

  return (
    <div className="min-h-screen bg-[#F3F5F7] text-[#0F172A] lg:flex">
      {/* Desktop Sidebar (expande limpiamente en escritorio >= 1024px) */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-20 lg:flex lg:w-60 lg:flex-col lg:justify-between lg:border-r lg:border-[#E2E6EA] lg:bg-white">
        <div>
          <div className="flex h-16 items-center border-b border-[#E2E6EA] px-5">
            <Link
              to="/"
              className="font-display text-xl font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0"
            >
              Fuel<span className="text-[#0F5C4D]">GT</span>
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
                      ? 'bg-[#EAF3F1] text-[#0F5C4D]'
                      : 'text-[#475569] hover:bg-[#EEF1F4] hover:text-[#0F172A]'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="border-t border-[#E2E6EA] p-4 space-y-3">
          <div className="text-[11px] leading-relaxed text-[#64748B]">
            <div className="font-semibold text-[#334155]">Fuente oficial MEM</div>
            <div>Jutiapa · Guatemala · GTQ/gal</div>
          </div>

          {user ? (
            <div className="border-t border-[#E2E6EA] pt-3">
              <div className="truncate text-xs font-semibold text-[#0F172A]">{user.full_name}</div>
              <div className="truncate text-[11px] text-[#64748B]">
                {isAdmin
                  ? 'Administrador'
                  : user.is_authorized_collaborator
                    ? 'Colaborador autorizado'
                    : 'Pendiente de autorización'}
              </div>
              <button
                type="button"
                onClick={() => logout()}
                className="mt-2 inline-flex w-full min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-[#CBD2D9] px-3 py-1.5 text-xs font-medium text-[#334155] hover:bg-[#EEF1F4] transition-colors whitespace-nowrap"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Cerrar sesión
              </button>
            </div>
          ) : (
            <Link
              to="/colaboradores"
              className="flex w-full min-h-[40px] items-center justify-center rounded-xl bg-[#0F5C4D] px-3 py-2 text-xs font-semibold text-white hover:bg-[#0B463A] transition-colors whitespace-nowrap"
            >
              Iniciar sesión
            </Link>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-h-screen flex-1 flex-col lg:pl-60">
        {/* Mobile & Desktop Top App Bar (compacta 56px en móvil) */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-[#E2E6EA]/80 bg-white/95 px-4 backdrop-blur-md sm:px-6 lg:h-16 lg:px-8">
          <div className="flex items-center gap-2 min-w-0">
            <Link
              to="/"
              className="font-display text-lg font-extrabold tracking-tight text-[#0F172A] whitespace-nowrap lg:hidden"
            >
              Fuel<span className="text-[#0F5C4D]">GT</span>
            </Link>
            {location.pathname !== '/' && (
              <span className="text-[#CBD2D9] lg:hidden" aria-hidden="true">/</span>
            )}
            <h1
              className={`truncate font-display text-sm font-semibold text-[#0F172A] sm:text-base ${
                location.pathname === '/' ? 'hidden lg:block' : 'block'
              }`}
            >
              {location.pathname === '/' ? 'Resumen de precios' : currentTitle}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              to="/colaboradores"
              className="inline-flex min-h-[40px] items-center justify-center rounded-xl bg-[#0F5C4D] px-3.5 text-xs font-semibold text-white active:scale-[0.98] hover:bg-[#0B463A] transition-all whitespace-nowrap shrink-0"
            >
              {user ? 'Reportar' : 'Entrar'}
            </Link>
          </div>
        </header>

        {/* Main Viewport — padding bottom extra en móvil para librar la barra inferior */}
        <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 pt-4 pb-24 sm:px-6 sm:pt-6 lg:px-8 lg:pb-10">
          {children}
        </main>

        {/* Quiet footer (visible sobre todo en desktop y al final del scroll) */}
        <footer className="hidden border-t border-[#E2E6EA] bg-white px-4 py-4 text-xs text-[#64748B] sm:px-6 lg:block lg:px-8">
          <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-2">
            <span>
              FuelGT · Referencias públicas del Ministerio de Energía y Minas (MEM — DGH).
            </span>
            <span>
              {status && !status.supabase_configured
                ? 'Modo local activo · Configura Supabase para persistencia en PostgreSQL'
                : 'GTQ / galón · America/Guatemala'}
            </span>
          </div>
        </footer>
      </div>

      {/* Mobile Fixed Bottom Tab Bar (Thumb-zone ergonomic, 64px) */}
      <nav
        aria-label="Navegación móvil"
        className="fixed bottom-0 left-0 right-0 z-30 border-t border-[#E2E6EA] bg-white/95 backdrop-blur-md pb-safe lg:hidden"
      >
        <div className="grid h-16 grid-cols-5 items-center">
          {MOBILE_PRIMARY_TABS.map(({ to, label, Icon, exact }) => (
            <NavLink
              key={to}
              to={to}
              end={exact}
              className={({ isActive }) =>
                `flex min-h-[48px] flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
                  isActive ? 'text-[#0F5C4D]' : 'text-[#64748B]'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className={`h-5 w-5 transition-transform ${isActive ? 'scale-105' : ''}`}
                    strokeWidth={isActive ? 2.4 : 1.9}
                    aria-hidden="true"
                  />
                  <span className={isActive ? 'font-semibold' : ''}>{label}</span>
                </>
              )}
            </NavLink>
          ))}

          <button
            type="button"
            onClick={() => setMoreSheetOpen(true)}
            aria-label="Más secciones"
            className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
              isMoreRouteActive || moreSheetOpen ? 'text-[#0F5C4D]' : 'text-[#64748B]'
            }`}
          >
            <MoreHorizontal
              className="h-5 w-5"
              strokeWidth={isMoreRouteActive ? 2.4 : 1.9}
              aria-hidden="true"
            />
            <span className={isMoreRouteActive ? 'font-semibold' : ''}>Más</span>
          </button>
        </div>
      </nav>

      {/* Mobile Bottom Sheet Drawer ("Más") */}
      {moreSheetOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs"
            onClick={() => setMoreSheetOpen(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Menú adicional FuelGT"
            className="fixed bottom-0 left-0 right-0 rounded-t-3xl bg-white px-5 pt-2 pb-safe shadow-2xl"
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

            <div className="space-y-1.5 pb-4">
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
              ].map(({ to, label, sub, Icon }) => (
                <Link
                  key={to}
                  to={to}
                  onClick={() => setMoreSheetOpen(false)}
                  className="flex min-h-[60px] items-center gap-3.5 rounded-2xl border border-[#E2E6EA] bg-[#FAFBFC] px-4 py-3 active:bg-[#EAF3F1] transition-colors"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#EAF3F1] text-[#0F5C4D]">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#0F172A]">{label}</div>
                    <div className="truncate text-xs text-[#64748B]">{sub}</div>
                  </div>
                </Link>
              ))}

              {user && (
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    setMoreSheetOpen(false);
                  }}
                  className="mt-2 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-[#CBD2D9] text-xs font-semibold text-[#334155]"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  Cerrar sesión ({user.full_name})
                </button>
              )}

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
