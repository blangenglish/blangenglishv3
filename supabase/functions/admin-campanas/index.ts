// ============================================================================
//  Campañas de correo — todo lo que hace el panel
//
//  Una sola función para listar, guardar, previsualizar y enviar. Se hace así
//  y no por admin-content-write porque aquí hay reglas que no son de una tabla
//  cualquiera: quién está dado de baja, a quién ya se le envió, y el ritmo al
//  que Resend acepta correos. Dejarlo en un CRUD genérico sería invitar a que
//  alguien las saltara sin querer.
//
//  Quien llama tiene que ser admin, comprobado con las mismas dos vías que
//  admin-content-write: estar en la lista de correos de abajo o tener fila en
//  admin_users. Nada que el propio usuario pueda darse.
// ============================================================================
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, X-Client-Info, apikey, Content-Type, X-Application-Name',
};

const ADMIN_EMAILS = [
  'blangenglishlearning@blangenglish.com',
  'blangenglishacademy@gmail.com',
];

const SITIO = 'https://www.blangenglish.com';
const LOGO = `${SITIO}/images/blang_logo.png`;
const RESPONDER_A = 'blangenglishlearning@blangenglish.com';

// Resend acepta 2 peticiones por segundo en el plan normal. 600 ms deja
// margen y evita que un envío largo empiece a recibir 429.
const PAUSA_MS = 600;
// Tope por llamada para no agotar el tiempo de la función. Si queda gente,
// el panel vuelve a pulsar Enviar y sigue por donde iba: el índice único de
// email_envios impide que nadie reciba el correo dos veces.
const MAX_POR_TANDA = 120;

function json(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });
}

/** Texto del admin dentro de HTML. Nunca se interpola nada sin pasar por aquí. */
function esc(v: unknown): string {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Una URL de botón solo puede ser del sitio o un enlace http(s) normal. */
function urlSegura(v: unknown): string {
  const s = String(v ?? '').trim();
  if (!s) return '';
  if (s.startsWith('http://') || s.startsWith('https://')) return s;
  if (s.startsWith('/')) return `${SITIO}/#${s}`;
  if (s.startsWith('#/')) return `${SITIO}/${s}`;
  return '';
}

async function firmarBaja(email: string, secreto: string): Promise<string> {
  const clave = await crypto.subtle.importKey(
    'raw', new TextEncoder().encode(secreto),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'],
  );
  const firma = await crypto.subtle.sign(
    'HMAC', clave, new TextEncoder().encode(`baja:${email.trim().toLowerCase()}`),
  );
  return Array.from(new Uint8Array(firma))
    .map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 32);
}

function enlaceBaja(email: string, token: string): string {
  return `${SITIO}/#/baja?e=${encodeURIComponent(email)}&t=${token}`;
}

/** Primer nombre, para el saludo. */
function primerNombre(nombre: unknown): string {
  return String(nombre ?? '').trim().split(/\s+/)[0] || '';
}

// ── El correo ───────────────────────────────────────────────────────────────
// Un único sitio donde se arma el HTML: la vista previa, la prueba y el envío
// real llaman todos aquí, así que lo que se ve en pantalla es exactamente lo
// que sale. Tablas y estilos en línea porque Outlook sigue sin entender nada
// más moderno.
function renderizar(opts: {
  contenido: Record<string, unknown>;
  nombre?: string;
  urlBaja: string;
  preencabezado?: string;
}): string {
  const c = opts.contenido ?? {};
  const nombre = primerNombre(opts.nombre);
  const rellenar = (t: unknown) => esc(t).replace(/\{nombre\}/g, esc(nombre) || 'hola');

  const parrafos = Array.isArray(c.parrafos) ? c.parrafos : [];
  const boton = String(c.boton_texto ?? '').trim();
  const botonUrl = urlSegura(c.boton_url);
  const imagen = urlSegura(c.imagen_url);

  // Lo normal es pegar el correo entero de una vez, no ir campo por campo.
  // Así que los saltos de línea que escribió el admin mandan: una línea en
  // blanco abre párrafo nuevo y un salto suelto es un salto de línea. Sin
  // esto, pegar un texto con forma sale como un muro de letras.
  const cuerpoParrafos = parrafos
    .flatMap((p) => String(p ?? '').split(/\r?\n[ \t]*\r?\n/))
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p style="margin:0 0 16px;color:#4B5563;font-size:16px;line-height:1.65">${
      rellenar(p).replace(/\r?\n/g, '<br>')
    }</p>`)
    .join('');

  return `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#F5F3FF;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif">
  <!-- Línea de adelanto: lo que la bandeja enseña junto al asunto. -->
  <div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(opts.preencabezado)}</div>

  <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="background:#F5F3FF;padding:32px 16px">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" role="presentation"
             style="max-width:600px;background:#ffffff;border-radius:24px;overflow:hidden;box-shadow:0 4px 24px rgba(109,40,217,.10)">

        <tr><td style="background:linear-gradient(135deg,#4C1D95,#6B21A8,#6D28D9);padding:28px 40px;text-align:center">
          <img src="${LOGO}" alt="BLANG English Academy" width="150"
               style="display:block;margin:0 auto;max-width:150px;height:auto;border:0">
        </td></tr>

        ${imagen ? `<tr><td style="padding:0">
          <img src="${esc(imagen)}" alt="" width="600"
               style="display:block;width:100%;max-width:600px;height:auto;border:0">
        </td></tr>` : ''}

        <tr><td style="padding:40px">
          ${nombre ? `<p style="margin:0 0 8px;color:#6D28D9;font-size:15px;font-weight:700">Hola, ${esc(nombre)} 👋</p>` : ''}
          ${c.titulo ? `<h1 style="margin:0 0 16px;color:#111827;font-size:26px;font-weight:800;line-height:1.25">${rellenar(c.titulo)}</h1>` : ''}
          ${cuerpoParrafos}

          ${boton && botonUrl ? `<table cellpadding="0" cellspacing="0" role="presentation" style="margin:28px auto 8px">
            <tr><td style="border-radius:999px;background:#6D28D9">
              <a href="${esc(botonUrl)}"
                 style="display:inline-block;padding:15px 36px;color:#ffffff;text-decoration:none;font-weight:700;font-size:16px;border-radius:999px">
                ${esc(boton)}
              </a>
            </td></tr>
          </table>` : ''}

          ${c.despedida ? `<p style="margin:24px 0 0;color:#6B7280;font-size:15px;line-height:1.6">${rellenar(c.despedida).replace(/\r?\n/g, '<br>')}</p>` : ''}
        </td></tr>

        <tr><td style="background:#FAF5FF;padding:22px 40px;text-align:center;border-top:1px solid #EDE9FE">
          <p style="margin:0 0 8px;color:#9CA3AF;font-size:12px;line-height:1.6">
            BLANG English Academy · <a href="${SITIO}" style="color:#9CA3AF">www.blangenglish.com</a><br>
            ¿Dudas? Responde a este correo o escribe a
            <a href="mailto:${RESPONDER_A}" style="color:#9CA3AF">${RESPONDER_A}</a>
          </p>
          <p style="margin:0;color:#9CA3AF;font-size:12px">
            Recibes esto porque tienes una cuenta en BLANG.
            <a href="${esc(opts.urlBaja)}" style="color:#6D28D9;text-decoration:underline">No quiero más correos de ofertas</a>
          </p>
        </td></tr>

      </table>
    </td></tr>
  </table>
</body></html>`;
}

/** Versión en texto plano. Sin ella, muchos filtros puntúan el correo peor. */
function textoPlano(contenido: Record<string, unknown>, nombre: string, urlBaja: string): string {
  const c = contenido ?? {};
  const n = primerNombre(nombre);
  const sub = (t: unknown) => String(t ?? '').replace(/\{nombre\}/g, n || 'hola');
  const parrafos = (Array.isArray(c.parrafos) ? c.parrafos : [])
    .map(sub).map((p) => p.trim()).filter(Boolean);
  return [
    n ? `Hola, ${n}` : '',
    sub(c.titulo),
    '',
    parrafos.join('\n\n'),
    c.boton_texto && urlSegura(c.boton_url) ? `\n${sub(c.boton_texto)}: ${urlSegura(c.boton_url)}` : '',
    sub(c.despedida),
    '',
    '—',
    'BLANG English Academy · www.blangenglish.com',
    `Para no recibir mas correos de ofertas: ${urlBaja}`,
  ].filter((l) => l !== '').join('\n');
}

async function enviarUno(
  apiKey: string,
  payload: Record<string, unknown>,
): Promise<{ ok: boolean; id?: string; error?: string }> {
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const cuerpo = await r.json().catch(() => null);
    if (!r.ok) return { ok: false, error: cuerpo?.message ?? `HTTP ${r.status}` };
    return { ok: true, id: cuerpo?.id };
  } catch (e) {
    return { ok: false, error: String(e) };
  }
}

const dormir = (ms: number) => new Promise((r) => setTimeout(r, ms));

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });

  try {
    const url = Deno.env.get('SUPABASE_URL')!;
    const secreto = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const resendKey = Deno.env.get('RESEND_API_KEY');
    const dominio = Deno.env.get('RESEND_DOMAIN');
    const remitente = dominio
      ? `BLANG English Academy <noreply@${dominio}>`
      : 'BLANG English Academy <onboarding@resend.dev>';

    const db = createClient(url, secreto, { auth: { persistSession: false } });

    // ── Quién llama ─────────────────────────────────────────────────
    const cabecera = req.headers.get('Authorization') ?? '';
    const token = cabecera.startsWith('Bearer ') ? cabecera.slice(7).trim() : cabecera.trim();
    if (!token) return json({ error: 'Falta el token' }, 401);

    const { data: { user }, error: errUser } = await db.auth.getUser(token);
    if (errUser || !user) return json({ error: 'Token no válido' }, 401);

    const correoUsuario = (user.email ?? '').trim().toLowerCase();
    let esAdmin = ADMIN_EMAILS.map((e) => e.toLowerCase()).includes(correoUsuario);
    if (!esAdmin) {
      const { data: fila } = await db.from('admin_users')
        .select('id').eq('email', correoUsuario).maybeSingle();
      esAdmin = !!fila;
    }
    if (!esAdmin) return json({ error: 'No autorizado' }, 403);

    const cuerpo = await req.json().catch(() => ({}));
    const accion = String(cuerpo.accion ?? '');

    // ── Listar campañas ─────────────────────────────────────────────
    if (accion === 'listar') {
      const { data, error } = await db.from('email_campaigns')
        .select('id,nombre,asunto,estado,creado_en,enviado_en,total_enviados,total_fallidos')
        .order('creado_en', { ascending: false });
      if (error) return json({ error: error.message }, 400);
      return json({ campanas: data ?? [] });
    }

    // ── Una campaña con su historial ────────────────────────────────
    if (accion === 'obtener') {
      const { data: campana, error } = await db.from('email_campaigns')
        .select('*').eq('id', cuerpo.id).maybeSingle();
      if (error) return json({ error: error.message }, 400);
      const { data: envios } = await db.from('email_envios')
        .select('email,nombre,estado,motivo,creado_en')
        .eq('campaign_id', cuerpo.id)
        .order('creado_en', { ascending: true });
      return json({ campana, envios: envios ?? [] });
    }

    // ── Guardar (crea o actualiza) ──────────────────────────────────
    if (accion === 'guardar') {
      const c = cuerpo.campana ?? {};
      const fila: Record<string, unknown> = {
        nombre: String(c.nombre ?? 'Campaña sin nombre').slice(0, 200),
        asunto: String(c.asunto ?? '').slice(0, 300),
        preencabezado: String(c.preencabezado ?? '').slice(0, 300),
        contenido: c.contenido ?? {},
        audiencia: c.audiencia ?? {},
        destinatarios: Array.isArray(c.destinatarios) ? c.destinatarios : [],
        actualizado_en: new Date().toISOString(),
      };
      // Una campaña ya enviada no se reescribe: queda como registro de lo
      // que de verdad recibió la gente.
      if (c.id) {
        const { data: actual } = await db.from('email_campaigns')
          .select('estado').eq('id', c.id).maybeSingle();
        if (actual?.estado === 'enviado') {
          return json({ error: 'Esta campaña ya se envió y no se puede modificar. Duplícala para reutilizarla.' }, 409);
        }

        // Si una tanda quedó a medias, el texto ya salió hacia parte de la
        // lista y no puede cambiar: si no, la mitad de la gente recibiría una
        // oferta y la otra mitad otra distinta, sin que quede constancia.
        // Añadir destinatarios sí se permite: reciben lo mismo que los demás.
        const { count: yaSalieron } = await db.from('email_envios')
          .select('*', { count: 'exact', head: true })
          .eq('campaign_id', c.id).eq('estado', 'enviado');
        if ((yaSalieron ?? 0) > 0) {
          delete fila.asunto;
          delete fila.preencabezado;
          delete fila.contenido;
        }
        const { data, error } = await db.from('email_campaigns')
          .update(fila).eq('id', c.id).select().maybeSingle();
        if (error) return json({ error: error.message }, 400);
        return json({ campana: data });
      }
      const { data, error } = await db.from('email_campaigns')
        .insert(fila).select().maybeSingle();
      if (error) return json({ error: error.message }, 400);
      return json({ campana: data });
    }

    // ── Renombrar ───────────────────────────────────────────────────
    // El nombre es de uso interno: no sale en el correo, así que cambiarlo
    // no altera lo que recibió nadie. Por eso se puede en cualquier momento,
    // incluso en una campaña ya enviada, donde ponerle nombre es justo lo que
    // hace falta para reconocerla meses después.
    if (accion === 'renombrar') {
      const nombre = String(cuerpo.nombre ?? '').trim().slice(0, 200);
      if (!nombre) return json({ error: 'El nombre no puede quedar vacío.' }, 400);
      const { data, error } = await db.from('email_campaigns')
        .update({ nombre, actualizado_en: new Date().toISOString() })
        .eq('id', cuerpo.id).select('id,nombre').maybeSingle();
      if (error) return json({ error: error.message }, 400);
      if (!data) return json({ error: 'No se encontró la campaña' }, 404);
      return json({ campana: data });
    }

    if (accion === 'borrar') {
      const { error } = await db.from('email_campaigns').delete().eq('id', cuerpo.id);
      if (error) return json({ error: error.message }, 400);
      return json({ ok: true });
    }

    // ── Duplicar: la salida para una campaña ya enviada ─────────────
    // Una enviada no se reescribe, así que reutilizar una oferta que funcionó
    // pasa por copiarla. Se copia el texto y la lista; el historial de envíos
    // no, porque es de la original y aquí nadie ha recibido nada todavía.
    if (accion === 'duplicar') {
      const { data: orig, error: errO } = await db.from('email_campaigns')
        .select('*').eq('id', cuerpo.id).maybeSingle();
      if (errO || !orig) return json({ error: 'No se encontró la campaña' }, 404);

      // Sin quitar el «(copia)» que ya traiga, copiar tres veces deja un
      // «(copia) (copia) (copia)» que no dice nada de la campaña.
      const base = String(orig.nombre ?? 'Campaña').replace(/(\s*\(copia\))+\s*$/i, '').trim();

      const { data, error } = await db.from('email_campaigns').insert({
        nombre: `${base || 'Campaña'} (copia)`.slice(0, 200),
        asunto: orig.asunto,
        preencabezado: orig.preencabezado,
        contenido: orig.contenido ?? {},
        audiencia: orig.audiencia ?? {},
        destinatarios: orig.destinatarios ?? [],
        estado: 'borrador',
      }).select().maybeSingle();
      if (error) return json({ error: error.message }, 400);
      return json({ campana: data });
    }

    // ── Candidatos: a quién se le puede escribir ────────────────────
    if (accion === 'candidatos') {
      const f = cuerpo.filtro ?? {};
      let q = db.from('student_profiles')
        .select('id,full_name,email,account_status,account_enabled,has_ever_paid,english_level,country,created_at')
        // is_admin_only viene nulo en perfiles antiguos; `eq false` los dejaría
        // fuera sin motivo.
        .or('is_admin_only.is.null,is_admin_only.eq.false');

      const estados = Array.isArray(f.estados) ? f.estados.filter(Boolean) : [];
      if (estados.length) q = q.in('account_status', estados);
      if (f.ha_pagado === 'si') q = q.eq('has_ever_paid', true);
      if (f.ha_pagado === 'no') q = q.or('has_ever_paid.is.null,has_ever_paid.eq.false');
      if (f.nivel && f.nivel !== 'cualquiera') q = q.eq('english_level', f.nivel);
      if (f.pais && f.pais !== 'cualquiera') q = q.eq('country', f.pais);

      const { data, error } = await q.order('created_at', { ascending: false });
      if (error) return json({ error: error.message }, 400);

      const { data: bajas } = await db.from('email_optouts').select('email');
      const dadosDeBaja = new Set((bajas ?? []).map((b) => String(b.email).toLowerCase()));

      const candidatos = (data ?? []).map((p) => ({
        student_id: p.id,
        nombre: p.full_name,
        email: p.email,
        account_status: p.account_status,
        has_ever_paid: !!p.has_ever_paid,
        english_level: p.english_level,
        country: p.country,
        sin_correo: !p.email,
        dado_de_baja: !!p.email && dadosDeBaja.has(String(p.email).toLowerCase()),
      }));
      return json({ candidatos });
    }

    // ── Vista previa ────────────────────────────────────────────────
    if (accion === 'previsualizar') {
      const nombre = String(cuerpo.nombre ?? 'María');
      const ejemplo = 'ejemplo@correo.com';
      const html = renderizar({
        contenido: cuerpo.contenido ?? {},
        nombre,
        preencabezado: String(cuerpo.preencabezado ?? ''),
        urlBaja: enlaceBaja(ejemplo, await firmarBaja(ejemplo, secreto)),
      });
      return json({ html });
    }

    // ── Prueba a una dirección concreta ─────────────────────────────
    if (accion === 'enviar_prueba') {
      if (!resendKey) return json({ error: 'Falta RESEND_API_KEY en el proyecto.' }, 500);
      const destino = String(cuerpo.email ?? correoUsuario).trim();
      const nombre = String(cuerpo.nombre ?? 'Prueba');
      const urlBaja = enlaceBaja(destino, await firmarBaja(destino, secreto));
      const r = await enviarUno(resendKey, {
        from: remitente,
        to: [destino],
        reply_to: RESPONDER_A,
        subject: `[PRUEBA] ${String(cuerpo.asunto ?? '(sin asunto)')}`,
        html: renderizar({ contenido: cuerpo.contenido ?? {}, nombre, urlBaja,
                           preencabezado: String(cuerpo.preencabezado ?? '') }),
        text: textoPlano(cuerpo.contenido ?? {}, nombre, urlBaja),
      });
      return r.ok ? json({ ok: true, destino }) : json({ error: r.error }, 400);
    }

    // ── Envío de verdad ─────────────────────────────────────────────
    if (accion === 'enviar') {
      if (!resendKey) return json({ error: 'Falta RESEND_API_KEY en el proyecto.' }, 500);

      const { data: campana, error: errC } = await db.from('email_campaigns')
        .select('*').eq('id', cuerpo.id).maybeSingle();
      if (errC || !campana) return json({ error: 'No se encontró la campaña' }, 404);
      if (!String(campana.asunto ?? '').trim()) {
        return json({ error: 'La campaña no tiene asunto.' }, 400);
      }

      const lista = Array.isArray(campana.destinatarios) ? campana.destinatarios : [];
      if (!lista.length) return json({ error: 'No hay destinatarios elegidos.' }, 400);

      // Quién está de baja y a quién ya se le envió en ESTA campaña. Lo
      // segundo es lo que hace que reintentar sea seguro.
      const { data: bajas } = await db.from('email_optouts').select('email');
      const deBaja = new Set((bajas ?? []).map((b) => String(b.email).toLowerCase()));
      const { data: yaHechos } = await db.from('email_envios')
        .select('email').eq('campaign_id', campana.id);
      const hechos = new Set((yaHechos ?? []).map((e) => String(e.email).toLowerCase()));

      await db.from('email_campaigns')
        .update({ estado: 'enviando' }).eq('id', campana.id);

      let enviados = 0;
      let fallidos = 0;
      let omitidos = 0;
      let restantes = 0;
      let procesados = 0;

      for (const d of lista) {
        const email = String(d?.email ?? '').trim().toLowerCase();
        if (!email || hechos.has(email)) continue;

        if (procesados >= MAX_POR_TANDA) { restantes += 1; continue; }
        procesados += 1;
        // Si la lista trajera la misma dirección dos veces, la segunda no se
        // envía. El índice único de la tabla también lo impediría, pero mejor
        // no llegar a intentarlo.
        hechos.add(email);

        if (deBaja.has(email)) {
          await db.from('email_envios').insert({
            campaign_id: campana.id, student_id: d.student_id ?? null,
            email, nombre: d.nombre ?? null, estado: 'omitido',
            motivo: 'dado de baja',
          });
          omitidos += 1;
          continue;
        }

        const urlBaja = enlaceBaja(email, await firmarBaja(email, secreto));
        const r = await enviarUno(resendKey, {
          from: remitente,
          to: [email],
          reply_to: RESPONDER_A,
          subject: String(campana.asunto),
          html: renderizar({
            contenido: campana.contenido ?? {},
            nombre: d.nombre ?? '',
            urlBaja,
            preencabezado: String(campana.preencabezado ?? ''),
          }),
          text: textoPlano(campana.contenido ?? {}, d.nombre ?? '', urlBaja),
          headers: { 'List-Unsubscribe': `<${urlBaja}>` },
        });

        await db.from('email_envios').insert({
          campaign_id: campana.id,
          student_id: d.student_id ?? null,
          email,
          nombre: d.nombre ?? null,
          estado: r.ok ? 'enviado' : 'fallido',
          motivo: r.ok ? null : String(r.error ?? '').slice(0, 400),
          resend_id: r.id ?? null,
        });

        if (r.ok) enviados += 1; else fallidos += 1;
        await dormir(PAUSA_MS);
      }

      // Los totales se recuentan desde la tabla de envíos, no se suman a
      // ojo: así una segunda tanda no pisa lo de la primera.
      const { count: totalOk } = await db.from('email_envios')
        .select('*', { count: 'exact', head: true })
        .eq('campaign_id', campana.id).eq('estado', 'enviado');
      const { count: totalMal } = await db.from('email_envios')
        .select('*', { count: 'exact', head: true })
        .eq('campaign_id', campana.id).eq('estado', 'fallido');

      await db.from('email_campaigns').update({
        estado: restantes > 0 ? 'enviando' : 'enviado',
        enviado_en: restantes > 0 ? null : new Date().toISOString(),
        total_enviados: totalOk ?? 0,
        total_fallidos: totalMal ?? 0,
      }).eq('id', campana.id);

      return json({ ok: true, enviados, fallidos, omitidos, restantes });
    }

    return json({ error: `Acción desconocida: ${accion}` }, 400);
  } catch (e) {
    console.error('[admin-campanas] fatal:', e);
    return json({ error: String(e) }, 500);
  }
});
