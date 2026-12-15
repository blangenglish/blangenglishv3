// @ts-nocheck
import { useState, useEffect, useCallback } from 'react';
import { Toaster } from '@/components/ui/toaster';
import { Toaster as Sonner } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { HashRouter, Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { ROUTE_PATHS, OPEN_PLAN_AFTER_AUTH_KEY } from '@/lib/index';
import { ADMIN_ROUTES } from '@/lib/admin';
import type { AuthModal } from '@/lib/index';
import { supabase } from '@/integrations/supabase/client';
import { LanguageProvider } from '@/lib/language';
import Home from '@/pages/Home';
import Libro from '@/pages/Libro';
import EnglishProgram from '@/pages/EnglishProgram';
import EnglishHub from '@/pages/EnglishHub';
import LevelTest from '@/pages/LevelTest';
import SpanishProgram from '@/pages/Spanish';
import Lessons from '@/pages/Lessons';
import LiveClasses from '@/pages/LiveClasses';
// Progress page removed
import Dashboard from '@/pages/Dashboard';
import FAQ from '@/pages/FAQ';
import Terms from '@/pages/Terms';
import Privacy from '@/pages/Privacy';
import ResetPassword from '@/pages/ResetPassword';
import EnglishModule from '@/pages/EnglishModule';
import Phonetics from '@/pages/Phonetics';
import { AuthModals } from '@/components/AuthModals';
import AdminLogin from '@/pages/admin/AdminLogin';
import AdminDashboard from '@/pages/admin/AdminDashboard';
import AdminCourses from '@/pages/admin/AdminCourses';
import AdminStudents from '@/pages/admin/AdminStudents';
import AdminRevenue from '@/pages/admin/AdminRevenue';
import AdminEnglishForStudents from '@/pages/admin/AdminEnglishForStudents';
import AdminReviews from '@/pages/admin/AdminReviews';
import AdminMundoReal from '@/pages/admin/AdminMundoReal';
import AdminPricing from '@/pages/admin/AdminPricing';
import AdminSettings from '@/pages/admin/AdminSettings';
import { loadSiteConfig } from '@/lib/siteConfig';
import { applySavedTheme } from '@/lib/theme';
import AdminSiteEditor from '@/pages/admin/AdminSiteEditor';
import AdminEmails from '@/pages/admin/AdminEmails';
import Baja from '@/pages/Baja';

const queryClient = new QueryClient();

function AppRoutes() {
  const navigate = useNavigate();
  const location = useLocation();
  const [authModal, setAuthModal] = useState<AuthModal>(null);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [userName, setUserName] = useState('');
  const [userId, setUserId] = useState('');
  const [userEmail, setUserEmail] = useState('');
  const [sessionReady, setSessionReady] = useState(false);
  const ADMIN_EMAIL = 'blangenglishlearning@blangenglish.com';

  const isAdminRoute = location.pathname.startsWith('/adminblang');

  // Busca el nombre real del alumno en student_profiles. Es puramente
  // cosmético: si tarda o falla, se queda el nombre sacado del correo y no
  // pasa nada. Por eso NUNCA se espera (await) desde el arranque ni desde el
  // callback de auth — que bloquearlos es lo que dejaba la página cargando.
  const cargarNombreReal = useCallback((uid: string) => {
    supabase
      .from('student_profiles')
      .select('full_name')
      .eq('id', uid)
      .single()
      .then(
        ({ data }) => { if (data?.full_name) setUserName(data.full_name); },
        () => { /* red caída o timeout: se queda el nombre del correo */ },
      );
  }, []);

  // Configuración editable desde admin (número de WhatsApp, redes...).
  // Fire-and-forget a propósito: nadie la espera y cada lectura tiene su
  // fallback, así que un fallo aquí no puede dejar la app en blanco.
  useEffect(() => {
    void loadSiteConfig().then(applySavedTheme);
  }, []);

  useEffect(() => {
    if (isAdminRoute) {
      setSessionReady(true);
      return;
    }

    // Safety timeout: si getSession tarda más de 1.5s, desbloquear la app
    const safetyTimer = setTimeout(() => setSessionReady(true), 1500);

    // ⚠️ Mientras sessionReady sea false, la app pinta SOLO un spinner (más
    // abajo). Así que aquí no puede quedar nada que bloquee: antes, este
    // bloque cancelaba el temporizador de seguridad y luego esperaba a una
    // consulta a student_profiles que solo sirve para mostrar el nombre real
    // del alumno. Si esa consulta se atascaba, setSessionReady(true) no se
    // llegaba a ejecutar y —con la red de seguridad ya cancelada— la página
    // se quedaba cargando para siempre, sobre todo al recargar.
    //
    // Ahora: la sesión se resuelve y la app arranca de inmediato; el nombre
    // se busca después y, si falla, simplemente se queda el nombre del correo.
    supabase.auth.getSession().then(({ data: { session } }) => {
      clearTimeout(safetyTimer);
      if (session?.user) {
        const authName =
          session.user.user_metadata?.full_name ||
          session.user.email?.split('@')[0] ||
          'Estudiante';
        setIsLoggedIn(true);
        setUserName(authName);
        setUserId(session.user.id);
        setUserEmail(session.user.email || '');
        cargarNombreReal(session.user.id);
      }
      setSessionReady(true);
    }).catch(() => { clearTimeout(safetyTimer); setSessionReady(true); });

    // ⚠️ El callback de onAuthStateChange NO puede ser async ni llamar a
    // supabase dentro. La librería lo ejecuta con el candado de auth tomado
    // (navigator.LockManager) y espera a que termine; cualquier consulta de
    // dentro necesita ese mismo candado para leer la sesión, así que las dos
    // se quedan esperándose y la app se cuelga: deja de cargar, deja de
    // guardar, y solo se arregla cerrando la pestaña. Como el evento
    // TOKEN_REFRESHED salta solo cada ~50 min o al volver a la pestaña, el
    // fallo parecía aleatorio.
    // Regla: dentro del callback solo estado de React; lo asíncrono se saca
    // con setTimeout(..., 0), que lo ejecuta ya sin el candado.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (session?.user) {
        const authName =
          session.user.user_metadata?.full_name ||
          session.user.email?.split('@')[0] ||
          'Estudiante';
        setIsLoggedIn(true);
        setUserName(authName);
        setUserId(session.user.id);
        setUserEmail(session.user.email || '');

        // Fuera del candado: cargar el nombre real desde student_profiles.
        const uid = session.user.id;
        setTimeout(() => cargarNombreReal(uid), 0);
      } else if (event === 'SIGNED_OUT') {
        setIsLoggedIn(false);
        setUserName('');
        setUserId('');
        setUserEmail('');
      }
    });

    return () => subscription.unsubscribe();
  }, [isAdminRoute, cargarNombreReal]);

  const handleLogin = (email: string, name: string, uid?: string, isAdmin?: boolean, country?: string, city?: string, isNewReg?: boolean, program?: 'english' | 'spanish') => {
    setIsLoggedIn(true);
    setUserName(name);
    setUserEmail(email);
    if (uid) setUserId(uid);
    setAuthModal(null);

    // Solo ir al panel admin si isAdmin=true fue EXPLÍCITAMENTE aprobado
    if (isAdmin === true) {
      setTimeout(() => navigate(ADMIN_ROUTES.DASHBOARD), 300);
      return;
    }

    // Nuevo registro → directo a "Arma tu plan mensual" en el Dashboard (Parte 8/11).
    // Ya no existe el modal "¡Bienvenido!" con 3 opciones (7 días gratis / mensual /
    // trimestral). Si el CTA de origen ya dejó un grupo de edad guardado (Parte 8),
    // lo respetamos; si no, solo marcamos que hay que abrir el modal.
    if (isNewReg) {
      // Parte 25: si el registro fue para el programa de Español, el Dashboard
      // debe abrir "Arma tu plan" de español (PlanEspanolModal) en vez del de
      // inglés — la elección del formulario de registro tiene prioridad sobre
      // cualquier flag de grupo de edad que ya hubiera quedado guardado.
      if (program === 'spanish') {
        sessionStorage.setItem(OPEN_PLAN_AFTER_AUTH_KEY, 'spanish');
      } else if (!sessionStorage.getItem(OPEN_PLAN_AFTER_AUTH_KEY)) {
        sessionStorage.setItem(OPEN_PLAN_AFTER_AUTH_KEY, '1');
      }
      setTimeout(() => navigate(ROUTE_PATHS.DASHBOARD), 300);
      return;
    }

    // Login normal → Dashboard de estudiante
    setTimeout(() => navigate(ROUTE_PATHS.DASHBOARD), 300);
  };

  // Borra a mano la sesión que Supabase guarda en sessionStorage, para que
  // recargar la página no vuelva a meter al usuario dentro.
  const borrarSesionGuardada = () => {
    try {
      Object.keys(window.sessionStorage)
        .filter(k => k.startsWith('sb-') || k.includes('supabase.auth'))
        .forEach(k => window.sessionStorage.removeItem(k));
    } catch (_) { /* storage inaccesible: el estado de React igual se limpia */ }
  };

  // ⚠️ Cerrar sesión NO espera a la red.
  //
  // Antes esta función hacía `await supabase.auth.signOut()` y solo después
  // limpiaba el estado y navegaba. Resultado: el alumno pulsaba «Cerrar
  // sesión» y no pasaba absolutamente nada hasta que respondiera el servidor.
  // Con mala cobertura eso son muchos segundos mirando un botón que parece
  // roto — y por eso reportaban que «no da».
  //
  // Para el usuario, cerrar sesión es instantáneo: se sale y punto. Así que
  // primero se sale (estado, sesión guardada y navegación) y al servidor se
  // le avisa por detrás. Si ese aviso falla o no llega nunca, da igual: la
  // sesión local ya está borrada y recargar no lo devuelve dentro.
  const handleLogout = () => {
    // 1) Avisar al servidor, sin esperarlo y sin que un fallo rompa nada.
    supabase.auth.signOut().catch(() => { /* ya salimos igual */ });

    // 2) Salir de inmediato. Esto ocurre SIEMPRE.
    borrarSesionGuardada();
    setIsLoggedIn(false);
    setUserName('');
    setUserId('');
    setUserEmail('');
    navigate(ROUTE_PATHS.HOME);
  };

  const sharedProps = {
    isLoggedIn,
    onOpenAuth: (modal: AuthModal) => setAuthModal(modal),
    onLogout: handleLogout,
    userName,
    userId,
  };

  if (isAdminRoute) {
    return (
      <Routes>
        <Route path={ADMIN_ROUTES.LOGIN} element={<AdminLogin />} />
        <Route path={ADMIN_ROUTES.DASHBOARD} element={<AdminDashboard />} />
        <Route path={ADMIN_ROUTES.COURSES} element={<AdminCourses />} />
        <Route path={ADMIN_ROUTES.STUDENTS} element={<AdminStudents />} />
        <Route path={ADMIN_ROUTES.REVENUE} element={<AdminRevenue />} />
        <Route path={ADMIN_ROUTES.ENGLISH_FOR_STUDENTS} element={<AdminEnglishForStudents />} />
        <Route path={ADMIN_ROUTES.REVIEWS} element={<AdminReviews />} />
        <Route path={ADMIN_ROUTES.MUNDO_REAL} element={<AdminMundoReal />} />
        <Route path={ADMIN_ROUTES.PRICING} element={<AdminPricing />} />
        <Route path={ADMIN_ROUTES.SETTINGS} element={<AdminSettings />} />
        <Route path={ADMIN_ROUTES.SITE_EDITOR} element={<AdminSiteEditor />} />
        <Route path={ADMIN_ROUTES.EMAILS} element={<AdminEmails />} />
      </Routes>
    );
  }

  if (!sessionReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <>
      <Routes>
        {/* El libro: toda la parte publica en un solo sitio. Cada separador
            tiene su direccion propia para poder compartirlo, pero al pulsarlo
            no se recarga nada: cambia la doble hoja y ya. */}
        {['/', '/tu-nivel', '/metodologia', '/planes', '/preguntas'].map((ruta) => (
          <Route
            key={ruta}
            path={ruta}
            element={<Libro onOpenAuth={(m) => setAuthModal(m)} isLoggedIn={isLoggedIn} />}
          />
        ))}
        {/* El inicio anterior, mientras se termina de mudar su contenido. */}
        <Route
          path="/inicio-anterior"
          element={<Home onOpenAuth={(m) => setAuthModal(m)} isLoggedIn={isLoggedIn} />}
        />
        <Route path={ROUTE_PATHS.LESSONS} element={<Lessons {...sharedProps} />} />
        <Route path={ROUTE_PATHS.LIVE_CLASSES} element={<LiveClasses {...sharedProps} />} />
        <Route path={ROUTE_PATHS.DASHBOARD} element={<Dashboard {...sharedProps} />} />
        <Route path={ROUTE_PATHS.PRICING} element={<Navigate to={ROUTE_PATHS.HOME} replace />} />
        <Route path={ROUTE_PATHS.METHODOLOGY} element={<Navigate to={ROUTE_PATHS.HOME} replace />} />
        {/* Inglés para hispanohablantes: hub con los 3 módulos + una página por
            módulo. '/english' es el enlace antiguo y solo redirige al hub. */}
        <Route path={ROUTE_PATHS.ENGLISH} element={<Navigate to={ROUTE_PATHS.ENGLISH_HUB} replace />} />
        <Route path={ROUTE_PATHS.ENGLISH_HUB} element={<EnglishHub onOpenAuth={(m) => setAuthModal(m)} isLoggedIn={isLoggedIn} />} />
        <Route path={ROUTE_PATHS.ENGLISH_ADULTS} element={<EnglishProgram onOpenAuth={(m) => setAuthModal(m)} isLoggedIn={isLoggedIn} />} />
        {/* Los tres módulos usan la misma página: solo cambian los planes. */}
        <Route path={ROUTE_PATHS.ENGLISH_TEENS} element={<EnglishProgram moduleId="teens" onOpenAuth={(m) => setAuthModal(m)} isLoggedIn={isLoggedIn} />} />
        <Route path={ROUTE_PATHS.ENGLISH_KIDS} element={<EnglishProgram moduleId="kids" onOpenAuth={(m) => setAuthModal(m)} isLoggedIn={isLoggedIn} />} />
        <Route path={ROUTE_PATHS.LEVEL_TEST} element={<LevelTest onOpenAuth={(m) => setAuthModal(m)} isLoggedIn={isLoggedIn} />} />
        <Route path={ROUTE_PATHS.SPANISH} element={<SpanishProgram onOpenAuth={(m) => setAuthModal(m)} isLoggedIn={isLoggedIn} />} />
        <Route path={ROUTE_PATHS.FAQ} element={<FAQ {...sharedProps} />} />
        <Route path={ROUTE_PATHS.TERMS} element={<Terms {...sharedProps} />} />
        <Route path={ROUTE_PATHS.PRIVACY} element={<Privacy {...sharedProps} />} />
        <Route path={ROUTE_PATHS.RESET_PASSWORD} element={<ResetPassword />} />
        {/* Baja de la lista de correo. Pública y sin Layout: se llega desde un
            correo y lo único que hace falta es la confirmación. */}
        <Route path="/baja" element={<Baja />} />
        <Route path={ROUTE_PATHS.ENGLISH_MODULE} element={<EnglishModule {...sharedProps} />} />
        <Route path={ROUTE_PATHS.PHONETICS} element={<Phonetics {...sharedProps} />} />
      </Routes>

      <AuthModals
        open={authModal}
        onClose={() => setAuthModal(null)}
        onLogin={(email, name, uid, isAdmin, country, city, isNewReg) => handleLogin(email, name, uid, isAdmin, country, city, isNewReg)}
      />
    </>
  );
}

const App = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <LanguageProvider>
          <HashRouter>
            <AppRoutes />
          </HashRouter>
        </LanguageProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
};

export default App;