/**
 * Cliente de las campañas de correo.
 *
 * Todo pasa por la edge function `admin-campanas`, que corre con service_role
 * y comprueba por su cuenta que quien llama es admin. Desde el navegador no se
 * toca ninguna de las tablas de correo: ni la clave pública ni la de un alumno
 * con sesión tienen permiso sobre ellas.
 *
 * Se usa fetch() directo y no supabase.functions.invoke() por el mismo motivo
 * que en adminWrite: invoke pisa la cabecera Authorization y el token de admin
 * nunca llegaría.
 */
import { supabase } from '@/integrations/supabase/client';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string;
const ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string;
const URL_FN = `${SUPABASE_URL}/functions/v1/admin-campanas`;

export interface Candidato {
  student_id: string;
  nombre: string | null;
  email: string | null;
  account_status: string | null;
  has_ever_paid: boolean;
  english_level: string | null;
  country: string | null;
  sin_correo: boolean;
  dado_de_baja: boolean;
}

export interface Destinatario {
  student_id: string;
  nombre: string | null;
  email: string;
}

export interface ContenidoCorreo {
  titulo?: string;
  parrafos?: string[];
  boton_texto?: string;
  boton_url?: string;
  imagen_url?: string;
  despedida?: string;
}

export interface Filtro {
  estados: string[];
  ha_pagado: 'cualquiera' | 'si' | 'no';
  nivel: string;
  pais: string;
}

export interface Campana {
  id?: string;
  nombre: string;
  asunto: string;
  preencabezado: string;
  contenido: ContenidoCorreo;
  audiencia: Filtro;
  destinatarios: Destinatario[];
  estado?: 'borrador' | 'enviando' | 'enviado';
  creado_en?: string;
  enviado_en?: string | null;
  total_enviados?: number;
  total_fallidos?: number;
}

export interface Envio {
  email: string;
  nombre: string | null;
  estado: 'enviado' | 'fallido' | 'omitido';
  motivo: string | null;
  creado_en: string;
}

async function llamar<T>(cuerpo: Record<string, unknown>): Promise<T> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) {
    throw new Error('No hay sesión activa. Vuelve a iniciar sesión.');
  }

  const res = await fetch(URL_FN, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session.access_token}`,
      apikey: ANON_KEY,
    },
    body: JSON.stringify(cuerpo),
  });

  const payload = await res.json().catch(() => ({}));
  if (!res.ok || payload?.error) {
    throw new Error(String(payload?.error ?? `Error ${res.status}`));
  }
  return payload as T;
}

export const listarCampanas = () =>
  llamar<{ campanas: Campana[] }>({ accion: 'listar' }).then((r) => r.campanas);

export const obtenerCampana = (id: string) =>
  llamar<{ campana: Campana; envios: Envio[] }>({ accion: 'obtener', id });

export const guardarCampana = (campana: Campana) =>
  llamar<{ campana: Campana }>({ accion: 'guardar', campana }).then((r) => r.campana);

export const borrarCampana = (id: string) =>
  llamar<{ ok: boolean }>({ accion: 'borrar', id });

/**
 * El nombre es interno y no sale en el correo, así que se puede cambiar
 * siempre, también en una ya enviada.
 */
export const renombrarCampana = (id: string, nombre: string) =>
  llamar<{ campana: { id: string; nombre: string } }>({ accion: 'renombrar', id, nombre });

/** Copia texto y lista en un borrador nuevo. Es la salida de una ya enviada. */
export const duplicarCampana = (id: string) =>
  llamar<{ campana: Campana }>({ accion: 'duplicar', id }).then((r) => r.campana);

export const buscarCandidatos = (filtro: Filtro) =>
  llamar<{ candidatos: Candidato[] }>({ accion: 'candidatos', filtro }).then((r) => r.candidatos);

export const previsualizar = (c: Pick<Campana, 'contenido' | 'preencabezado'>) =>
  llamar<{ html: string }>({ accion: 'previsualizar', ...c }).then((r) => r.html);

/** Sin `email`, la prueba va al correo del admin que está en sesión. */
export const enviarPrueba = (
  c: Pick<Campana, 'contenido' | 'asunto' | 'preencabezado'>,
  email?: string,
) => llamar<{ ok: boolean; destino: string }>({
  accion: 'enviar_prueba',
  ...c,
  // Una cadena vacía NO es lo mismo que no mandar nada: el servidor caería en
  // ella y se quedaría sin destinatario.
  ...(email ? { email } : {}),
});

export interface ResultadoEnvio {
  enviados: number;
  fallidos: number;
  omitidos: number;
  /** Cuántos quedan para la siguiente tanda. Si es > 0, hay que volver a enviar. */
  restantes: number;
}

export const enviarCampana = (id: string) =>
  llamar<ResultadoEnvio>({ accion: 'enviar', id });

/** Etiquetas de estado de cuenta, tal como las entiende quien usa el panel. */
export const ESTADOS: { id: string; label: string; ayuda: string }[] = [
  { id: 'pending',  label: 'Pendientes',    ayuda: 'Se registraron pero aún no empiezan' },
  { id: 'disabled', label: 'Deshabilitados', ayuda: 'Cuenta desactivada o sin inscribirse' },
  { id: 'active',   label: 'Activos',        ayuda: 'Alumnos al día' },
];
