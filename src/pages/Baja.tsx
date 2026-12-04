// @ts-nocheck
/**
 * Baja de la lista de correo.
 *
 * Es la página a la que llega el enlace «No quiero más correos de ofertas».
 * Vive en la web y no en una URL de Supabase para que el enlace del correo
 * sea de blangenglish.com: da confianza a quien lo recibe y puntúa mejor en
 * los filtros de spam.
 *
 * La baja se apunta sola al abrir, sin pedir nada: obligar a pulsar un botón
 * más es exactamente lo que molesta de otras listas. La dirección viene
 * firmada, así que nadie puede dar de baja a otro cambiando la URL.
 */
import { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { IMAGES } from '@/assets/images';
import { ROUTE_PATHS } from '@/lib/index';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string;
const ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

type Estado = 'cargando' | 'hecho' | 'error';

export default function Baja() {
  const [params] = useSearchParams();
  const email = params.get('e') ?? '';
  const token = params.get('t') ?? '';

  const [estado, setEstado] = useState<Estado>('cargando');
  const [mensaje, setMensaje] = useState('');

  useEffect(() => {
    let vivo = true;

    (async () => {
      if (!email || !token) {
        if (vivo) {
          setEstado('error');
          setMensaje('Al enlace le faltan datos. Abre el que viene en el correo.');
        }
        return;
      }

      try {
        const res = await fetch(`${SUPABASE_URL}/functions/v1/email-baja`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${ANON_KEY}`,
            apikey: ANON_KEY,
          },
          body: JSON.stringify({ email, token }),
        });
        const datos = await res.json().catch(() => ({}));
        if (!vivo) return;

        if (datos?.ok) {
          setEstado('hecho');
        } else {
          setEstado('error');
          setMensaje(
            datos?.motivo === 'firma'
              ? 'Este enlace no corresponde a esa dirección.'
              : 'No pudimos completarlo. Inténtalo de nuevo en unos minutos.',
          );
        }
      } catch {
        if (!vivo) return;
        setEstado('error');
        setMensaje('No pudimos conectar. Revisa tu conexión e inténtalo de nuevo.');
      }
    })();

    return () => { vivo = false; };
  }, [email, token]);

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-16 surface-tint">
      <div className="w-full max-w-lg bg-white rounded-3xl shadow-xl border border-[var(--card-border)] p-8 sm:p-10 text-center">
        <img
          src={IMAGES.BLANG_LOGO}
          alt="BLANG English Academy"
          className="h-12 w-auto mx-auto mb-8"
        />

        {estado === 'cargando' && (
          <>
            <Loader2 className="w-8 h-8 mx-auto animate-spin text-primary" />
            <p className="mt-4 text-muted-foreground">Un momento…</p>
          </>
        )}

        {estado === 'hecho' && (
          <>
            <CheckCircle2 className="w-12 h-12 mx-auto text-green-600" />
            <h1 className="mt-4 text-2xl font-black text-foreground">Listo, te damos de baja</h1>
            <p className="mt-3 text-muted-foreground leading-relaxed">
              No volveremos a enviar correos de ofertas a{' '}
              <strong className="text-foreground break-all">{email}</strong>.
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              Los avisos de tu cuenta y de tus clases sí siguen llegando: esos no
              son publicidad.
            </p>
          </>
        )}

        {estado === 'error' && (
          <>
            <AlertCircle className="w-12 h-12 mx-auto text-red-600" />
            <h1 className="mt-4 text-2xl font-black text-foreground">No se pudo completar</h1>
            <p className="mt-3 text-muted-foreground leading-relaxed">{mensaje}</p>
          </>
        )}

        <p className="mt-8 text-sm text-muted-foreground">
          ¿Dudas? Escríbenos a{' '}
          <a
            href="mailto:blangenglishlearning@blangenglish.com"
            className="text-primary font-semibold underline"
          >
            blangenglishlearning@blangenglish.com
          </a>
        </p>

        <Link
          to={ROUTE_PATHS.HOME}
          className="inline-block mt-6 text-sm font-semibold text-primary hover:underline"
        >
          Ir a BLANG English Academy
        </Link>
      </div>
    </div>
  );
}
