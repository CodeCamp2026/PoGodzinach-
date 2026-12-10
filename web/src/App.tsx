import { Navigate, Route, Routes } from 'react-router';
import { RequireRole } from './auth/AuthContext';
import { ActivatePage } from './features/auth/ActivatePage';
import { LoginPage } from './features/auth/LoginPage';
import { MosirPage } from './features/mosir/MosirPage';
import { SchoolPage } from './features/school/SchoolPage';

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
      {/* MOSiR wchodzi do panelu dowolnej szkoły z uprawnieniami dyrektora. */}
      <Route
        path="/mosir/schools/:schoolId"
        element={
          <RequireRole roles={['MOSIR_ADMIN']}>
            <SchoolPage />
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
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}
