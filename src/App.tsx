import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { I18nProvider } from './i18n';
import { AuthProvider, DataProvider, isMember, useAuth } from './data';
import { Spinner, Toaster } from './components';
import Welcome from './pages/Welcome';
import AuthPage from './pages/AuthPage';
import Home from './pages/Home';
import Lists from './pages/Lists';
import AddItem from './pages/AddItem';
import ItemDetail from './pages/ItemDetail';
import Shared from './pages/Shared';
import More from './pages/More';
import Discover from './pages/Discover';

function Members({ children }: { children: ReactNode }) {
  const { user, ready } = useAuth();
  if (!ready) return <Spinner />;
  if (!isMember(user)) {
    // Link aus "Teilen mit" (z. B. von Instagram) merken, bis man angemeldet ist
    if (location.pathname === '/add' && location.search) sessionStorage.setItem('pendingShare', location.search);
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
}

function Start() {
  const { user, ready } = useAuth();
  if (!ready) return <Spinner />;
  return isMember(user) ? <Navigate to="/home" replace /> : <Welcome />;
}

export default function App() {
  return (
    <I18nProvider>
      <AuthProvider>
        <DataProvider>
          <BrowserRouter>
            <div className="app">
              <Routes>
                <Route path="/" element={<Start />} />
                <Route path="/auth" element={<AuthPage />} />
                <Route path="/s/:listId" element={<Shared />} />
                <Route path="/home" element={<Members><Home /></Members>} />
                <Route path="/lists" element={<Members><Lists /></Members>} />
                <Route path="/add" element={<Members><AddItem /></Members>} />
                <Route path="/item/:listId/:itemId" element={<Members><ItemDetail /></Members>} />
                <Route path="/discover" element={<Members><Discover /></Members>} />
                <Route path="/more" element={<Members><More /></Members>} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
              <Toaster />
            </div>
          </BrowserRouter>
        </DataProvider>
      </AuthProvider>
    </I18nProvider>
  );
}
