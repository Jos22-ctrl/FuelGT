import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/AppShell.tsx';
import { AuthProvider } from './context/AuthContext.tsx';
import { PreferencesProvider } from './context/PreferencesContext.tsx';
import { AdminPage } from './pages/AdminPage.tsx';
import { CollaboratorsPage } from './pages/CollaboratorsPage.tsx';
import { HistoryPage } from './pages/HistoryPage.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { PricesPage } from './pages/PricesPage.tsx';
import { SettingsPage } from './pages/SettingsPage.tsx';
import { StationsPage } from './pages/StationsPage.tsx';
import { StatisticsPage } from './pages/StatisticsPage.tsx';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <PreferencesProvider>
        <AuthProvider>
          <BrowserRouter>
            <AppShell>
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/precios" element={<PricesPage />} />
                <Route path="/estaciones" element={<StationsPage />} />
                <Route path="/estadisticas" element={<StatisticsPage />} />
                <Route path="/historial" element={<HistoryPage />} />
                <Route path="/colaboradores" element={<CollaboratorsPage />} />
                <Route path="/admin" element={<AdminPage />} />
                <Route path="/configuracion" element={<SettingsPage />} />
                <Route path="/terminos" element={<Navigate to="/configuracion#terminos" replace />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </AppShell>
          </BrowserRouter>
        </AuthProvider>
      </PreferencesProvider>
    </QueryClientProvider>
  );
}
