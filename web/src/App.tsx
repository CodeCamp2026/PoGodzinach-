import { Navigate, Route, Routes } from 'react-router';
import { RequireRole } from './auth/AuthContext';
import { ActivatePage } from './features/auth/ActivatePage';
import { LoginPage } from './features/auth/LoginPage';
import { MosirPage } from './features/mosir/MosirPage';
import { SchoolPage } from './features/school/SchoolPage';
import { OperatorPage } from './features/operator/OperatorPage';

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/activate" element={<ActivatePage />} />
      <Route
        path="/mosir"
        element={
          <RequireRole roles={['MOSIR_ADMIN']}>
            <MosirPage />
          </RequireRole>
        }
      />
      <Route
        path="/school"
        element={
          <RequireRole roles={['SCHOOL_DIRECTOR']}>
            <SchoolPage />
          </RequireRole>
        }
      />
      {/* Ekran operatora (W-009) robi inna osoba — tu tylko trasa i ograniczenie ról. */}
      <Route
        path="/operator"
        element={
          <RequireRole roles={['SCHOOL_OPERATOR', 'SCHOOL_DIRECTOR', 'MOSIR_ADMIN']}>
            <OperatorPage />
          </RequireRole>
        }
      />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}
