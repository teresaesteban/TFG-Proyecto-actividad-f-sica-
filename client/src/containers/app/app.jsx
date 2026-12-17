import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppShell } from '@/components/layout/app-shell/app-shell';
import { RouteGuard } from '@/components/layout/route-guard/route-guard';
import { HOME_BY_PROFILE, PUBLIC_ROUTES, ROUTES } from '@/constants/routes';
import { useAuth } from '@/hooks/use-auth';
import AdminPage from '@/pages/admin/admin';
import ClassroomPage from '@/pages/aula/aula';
import CapturePage from '@/pages/captura/captura';
import StudentsPage from '@/pages/escolares/escolares';
import ExportPage from '@/pages/exportar/exportar';
import SheetPage from '@/pages/ficha/ficha';
import ReportPage from '@/pages/informe/informe';
import LoginPage from '@/pages/login/login';
import ForgotPasswordPage from '@/pages/recuperar/recuperar';
import RegisterPage from '@/pages/registro/registro';
import ResetPasswordPage from '@/pages/restablecer/restablecer';
import TerritorialPage from '@/pages/territorial/territorial';
import './app.scss';

const PAGES = [
  { path: ROUTES.CAPTURE, element: <CapturePage /> },
  { path: ROUTES.SHEET, element: <SheetPage /> },
  { path: ROUTES.REPORT, element: <ReportPage /> },
  { path: ROUTES.STUDENTS, element: <StudentsPage /> },
  { path: ROUTES.ADMIN, element: <AdminPage /> },
  { path: ROUTES.CLASSROOM, element: <ClassroomPage /> },
  { path: ROUTES.EXPORT, element: <ExportPage /> },
  { path: ROUTES.TERRITORIAL, element: <TerritorialPage /> },
];

export default function App() {
  const { user, isLoading } = useAuth();
  const { pathname } = useLocation();

  // El enlace del correo de recuperación funciona aunque haya una sesión abierta en este navegador.
  if (pathname === PUBLIC_ROUTES.RESET) return <ResetPasswordPage />;

  if (isLoading) {
    return (
      <p role="status" className="app__loading">
        Cargando…
      </p>
    );
  }
  if (!user) {
    return (
      <Routes>
        <Route path={PUBLIC_ROUTES.FORGOT} element={<ForgotPasswordPage />} />
        <Route path={PUBLIC_ROUTES.REGISTER} element={<RegisterPage />} />
        <Route path="*" element={<LoginPage />} />
      </Routes>
    );
  }

  return (
    <Routes>
      <Route element={<AppShell />}>
        {PAGES.map(({ path, element }) => (
          <Route key={path} path={path} element={<RouteGuard path={path}>{element}</RouteGuard>} />
        ))}
        <Route path="*" element={<Navigate to={HOME_BY_PROFILE[user.perfil]} replace />} />
      </Route>
    </Routes>
  );
}
