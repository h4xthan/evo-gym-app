import { useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import PwaUpdate from './components/PwaUpdate.jsx';
import { Toast } from './components/SystemBanners.jsx';
import { iniciarSincronizacion } from './lib/offline.js';

import Welcome from './pages/Welcome.jsx';
import Onboarding from './pages/Onboarding.jsx';
import Auth from './pages/Auth.jsx';
import Inicio from './pages/Inicio.jsx';
import Rutinas from './pages/Rutinas.jsx';
import Tecnica from './pages/Tecnica.jsx';
import TecnicaEjercicio from './pages/TecnicaEjercicio.jsx';
import Entrenar from './pages/Entrenar.jsx';
import Resumen from './pages/Resumen.jsx';
import Progreso from './pages/Progreso.jsx';
import Companero from './pages/Companero.jsx';
import Regreso from './pages/Regreso.jsx';
import Perfil from './pages/Perfil.jsx';

function ScrollToTop() {
  const location = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [location.pathname]);
  return null;
}

export default function App() {
  useEffect(() => iniciarSincronizacion(), []);

  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<Welcome />} />
        <Route
          path="/onboarding"
          element={
            <ProtectedRoute>
              <Onboarding />
            </ProtectedRoute>
          }
        />
        <Route path="/entrar" element={<Auth />} />
        <Route path="/login" element={<Auth />} />

        <Route
          path="/inicio"
          element={
            <ProtectedRoute>
              <Inicio />
            </ProtectedRoute>
          }
        />
        <Route
          path="/rutinas"
          element={
            <ProtectedRoute>
              <Rutinas />
            </ProtectedRoute>
          }
        />
        <Route
          path="/tecnica/:id"
          element={
            <ProtectedRoute>
              <TecnicaEjercicio />
            </ProtectedRoute>
          }
        />
        <Route
          path="/tecnica"
          element={
            <ProtectedRoute>
              <Tecnica />
            </ProtectedRoute>
          }
        />
        <Route
          path="/entrenar"
          element={
            <ProtectedRoute>
              <Entrenar />
            </ProtectedRoute>
          }
        />
        <Route
          path="/resumen/:id"
          element={
            <ProtectedRoute>
              <Resumen />
            </ProtectedRoute>
          }
        />
        <Route
          path="/progreso"
          element={
            <ProtectedRoute>
              <Progreso />
            </ProtectedRoute>
          }
        />
        <Route
          path="/companero"
          element={
            <ProtectedRoute>
              <Companero />
            </ProtectedRoute>
          }
        />
        <Route
          path="/regreso"
          element={
            <ProtectedRoute>
              <Regreso />
            </ProtectedRoute>
          }
        />
        <Route
          path="/perfil"
          element={
            <ProtectedRoute>
              <Perfil />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<Navigate to="/inicio" replace />} />
      </Routes>
      <Toast />
      <PwaUpdate />
    </>
  );
}
