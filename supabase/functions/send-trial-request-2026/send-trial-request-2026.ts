const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, X-Client-Info, apikey, Content-Type, X-Application-Name',
};

// El sitio vive en www.blangenglish.com. Ni el apex (sin www) ni el dominio
// viejo de la academia resuelven, así que una imagen alojada ahí llega rota.
const SITIO = 'https://www.blangenglish.com';
const LOGO_URL = SITIO + '/images/blang_logo.png';
const LOGO_IMG = '<img src="' + LOGO_URL + '" alt="BLANG English" width="140" style="display:block;margin:0 auto 12px;max-width:140px;height:auto;border:0;" />';

async function sendWithResend(
  resendKey: string,
  from: string,
  to: string,
  subject: string,
  html: string,
  logs: string[],
  replyTo?: string
) {
  const payload: Record<string, unknown> = { from, to, subject, html };
  if (replyTo) payload.reply_to = replyTo;

  const r1 = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { 'Authorization': 'Bearer ' + resendKey, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const t1 = await r1.text();
  logs.push('[ATTEMPT1] from=' + from + ' status=' + r1.status + ' resp=' + t1.substring(0, 200));

  if (r1.ok) {
    const j = JSON.parse(t1);
    return { ok: true, id: j.id };
  }

  // Último recurso. El remitente de pruebas de Resend solo puede escribirle al
  // dueño de la cuenta, así que esto únicamente sirve para que al menos el
  // aviso interno llegue; a un estudiante nunca va a llegar por aquí.
  const fallbackFrom = 'BLANG English <onboarding@resend.dev>';
  logs.push('[RETRY] retrying with fallback from=' + fallbackFrom);

  const r2 = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { 'Authorization': 'Bearer ' + resendKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...payload, from: fallbackFrom }),
  });
  const t2 = await r2.text();
  logs.push('[ATTEMPT2] status=' + r2.status + ' resp=' + t2.substring(0, 200));

  if (r2.ok) {
    const j = JSON.parse(t2);
    return { ok: true, id: j.id, fallback: true };
  }

  return { ok: false, error: 'Both attempts failed. Last: ' + t2.substring(0, 100) };
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });

  const logs: string[] = [];

  try {
    const { userName, userEmail, message, requestType, paymentMethod } = await req.json();
    logs.push('[START] type=' + requestType + ' email=' + userEmail);

    const resendKey = Deno.env.get('RESEND_API_KEY');
    if (!resendKey) {
      logs.push('[WARN] RESEND_API_KEY not configured - skipping email');
      return new Response(JSON.stringify({ success: false, skipped: true, logs }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const adminEmail = Deno.env.get('ADMIN_EMAIL') || 'blangenglishlearning@blangenglish.com';
    // blangenglish.com está verificado en Resend; si la variable faltara,
    // el correo al estudiante se quedaría sin salir.
    const domain = Deno.env.get('RESEND_DOMAIN') || 'blangenglish.com';
    const primaryFrom = 'BLANG English <noreply@' + domain + '>';

    const subjectMap: Record<string, string> = {
      trial_request: '[BLANG] Solicitud 7 Días Gratis',
      discount_request: '[BLANG] Solicitud Descuento 50%',
      payment_request: '[BLANG] Solicitud Plan Mensual',
    };
    const adminSubject = subjectMap[requestType] || '[BLANG] Nueva Solicitud';

    const rdate = new Date().toLocaleString('es-CO', { timeZone: 'America/Bogota' });
    const tr = (label: string, value: string) =>
      '<tr><td style="padding:8px 12px;background:#f5f3ff;font-weight:600;color:#37308a;border-right:2px solid #a78bfa;white-space:nowrap">'
      + label + '</td><td style="padding:8px 12px;color:#1f2a37">' + (value || '-') + '</td></tr>';

    const typeLabel: Record<string, string> = {
      trial_request: '🎁 Prueba gratuita 7 días',
      payment_request: '💳 Plan Mensual completo',
      discount_request: '🏷️ Solicitud con descuento',
    };

    // ── Email al admin ──
    const adminHtml = '<!DOCTYPE html><style>body{margin:0;padding:0;font-family:sans-serif}</style>'
      + '<div style="max-width:530px;margin:0 auto;font-family:sans-serif">'
      + '<div style="background:#4f38ca;padding:24px;border-radius:12px 12px 0 0;text-align:center">'
      + LOGO_IMG
      + '<h2 style="color:#fff;margin:0;font-size:18px">Nueva Solicitud — BLANG English</h2>'
      + '<p style="color:rgba(255,255,255,0.8);margin:8px 0 0;font-size:14px">Un estudiante envió una solicitud</p></div>'
      + '<table style="width:100%;border-collapse:collapse;border:1px solid #e5e7eb">'
      + tr('Nombre', userName || '-')
      + tr('Correo estudiante', userEmail || '-')
      + tr('Tipo solicitud', typeLabel[requestType] || requestType || '-')
      + (paymentMethod ? tr('Método de pago', paymentMethod) : '')
      + tr('Mensaje / Notas', message || '-')
      + tr('Fecha (Bogotá)', rdate)
      + '</table>'
      + '<div style="background:#f9f9fb;padding:16px;border-radius:0 0 12px 12px;font-size:12px;color:#666">'
      + '<p><b>Responde</b> a este correo o contacta al estudiante en <b>' + userEmail + '</b>.</p></div>'
      + '</div>';

    const adminResult = await sendWithResend(
      resendKey, primaryFrom, adminEmail, adminSubject, adminHtml, logs, userEmail || undefined
    );

    // ── Email de confirmación al estudiante ──
    if (userEmail) {
      const confirmSubject = requestType === 'trial_request'
        ? '¡Recibimos tu solicitud de prueba gratuita! 🎉'
        : '¡Recibimos tu solicitud! — BLANG English';

      const confirmHtml = '<!DOCTYPE html><style>body{margin:0;padding:0;font-family:sans-serif}</style>'
        + '<div style="max-width:530px;margin:0 auto;font-family:sans-serif">'
        + '<div style="background:#4f38ca;padding:24px;border-radius:12px 12px 0 0;text-align:center">'
        + LOGO_IMG
        + '<h2 style="color:#fff;margin:0;font-size:20px">¡Hola, ' + (userName || 'estudiante') + '! 👋</h2>'
        + '<p style="color:rgba(255,255,255,0.85);margin:8px 0 0;font-size:15px">BLANG English Academy</p></div>'
        + '<div style="padding:24px;border:1px solid #e5e7eb;border-top:none">'
        + (requestType === 'trial_request'
          ? '<p style="font-size:15px;color:#1f2a37">Recibimos tu solicitud para los <strong>7 días de prueba gratuita</strong>. 🎁</p>'
            + '<p style="font-size:14px;color:#555">Revisaremos tu solicitud y habilitaremos tu acceso muy pronto. Te escribiremos a este correo cuando todo esté listo.</p>'
          : '<p style="font-size:15px;color:#1f2a37">Recibimos tu solicitud para el <strong>Plan Mensual</strong>. 💪</p>'
            + '<p style="font-size:14px;color:#555">Revisaremos tu solicitud y te escribiremos a este correo para confirmar el pago y activar tu cuenta.</p>'
        )
        + '<div style="background:#f5f3ff;border-radius:10px;padding:16px;margin:16px 0">'
        + '<p style="margin:0;font-size:13px;color:#37308a">📧 <strong>¿Tienes dudas?</strong><br/>Escríbenos a <a href="mailto:blangenglishlearning@blangenglish.com" style="color:#4f38ca">blangenglishlearning@blangenglish.com</a></p>'
        + '</div>'
        + '<p style="font-size:13px;color:#888">Pronto tendrás acceso a todos los cursos, módulos de <em>English for You</em> y práctica con inteligencia artificial. ¡Te esperamos! 🚀</p>'
        + '<p style="font-size:13px;color:#888">Mientras tanto puedes mirar los planes en <a href="' + SITIO + '/#/ingles" style="color:#4f38ca">www.blangenglish.com</a>.</p>'
        + '</div>'
        + '<div style="background:#f9f9fb;padding:12px 16px;border-radius:0 0 12px 12px;font-size:11px;color:#999">'
        + 'BLANG English Academy · blangenglishlearning@blangenglish.com</div>'
        + '</div>';

      await sendWithResend(
        resendKey, primaryFrom, userEmail, confirmSubject, confirmHtml, logs, adminEmail
      );
    }

    return new Response(JSON.stringify({ success: adminResult.ok, ...adminResult, logs }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (err) {
    console.error('[FATAL]', String(err));
    logs.push('[FATAL] ' + String(err));
    return new Response(JSON.stringify({ success: false, error: String(err), logs }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
