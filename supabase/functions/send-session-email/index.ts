import 'jsr:@supabase/functions-js/edge-runtime.d.ts';

const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY') ?? '';
const ADMIN_EMAIL   = 'blangenglishlearning@blangenglish.com';

// blangenglish.com está verificado en Resend. El sitio, en cambio, solo
// responde con www: ni el apex ni el dominio viejo de la academia resuelven,
// así que el logo tiene que salir de www.blangenglish.com o llega roto.
const DOMINIO_CORREO = Deno.env.get('RESEND_DOMAIN') || 'blangenglish.com';
const FROM_EMAIL    = `BLANG English <noreply@${DOMINIO_CORREO}>`;
const SITIO         = 'https://www.blangenglish.com';
const LOGO_URL      = `${SITIO}/images/blang_logo.png`;

function logoImg(marginBottom = '16px') {
  return `<img src="${LOGO_URL}" alt="BLANG English" width="140" style="display:block;margin:0 auto ${marginBottom};max-width:140px;height:auto;border:0;" />`;
}

function fmtDate(date: string) {
  const months = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
  const [y, m, d] = (date ?? '').split('-');
  return d ? `${parseInt(d)} de ${months[parseInt(m)-1]} de ${y}` : date;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' } });
  }

  try {
    const body = await req.json();
    const { type } = body;

    let subject = '';
    let html = '';
    let toEmail = ADMIN_EMAIL;
    // El remitente es noreply@, así que sin esto una respuesta del estudiante
    // se perdería.
    let replyTo = ADMIN_EMAIL;

    if (type === 'slot_booking') {
      const { studentName, studentEmail, studentPhone, teacherName, slotDate, slotStartTime, slotEndTime, topic, paymentMethod } = body;
      const resolvedDate      = slotDate      ?? body.date;
      const resolvedStartTime = slotStartTime ?? body.startTime;
      const resolvedEndTime   = slotEndTime   ?? body.endTime;
      const dateLabel = fmtDate(resolvedDate);

      subject = `📅 Nueva reserva de sesión — ${studentName}`;
      toEmail = ADMIN_EMAIL;
      replyTo = studentEmail || ADMIN_EMAIL;
      html = `
        <div style="font-family:sans-serif;max-width:520px;margin:auto;background:#fff;border-radius:12px;overflow:hidden;border:1px solid #e5e7eb">
          <div style="background:linear-gradient(135deg,#7c3aed,#6d28d9);padding:28px 32px;text-align:center">
            ${logoImg()}
            <h2 style="color:#fff;margin:0;font-size:22px">Nueva reserva de sesión 🎓</h2>
            <p style="color:#ede9fe;margin:6px 0 0;font-size:14px">Un estudiante ha solicitado un horario</p>
          </div>
          <div style="padding:28px 32px;background:#fafafa">
            <table style="width:100%;border-collapse:collapse;font-size:14px">
              <tr><td style="padding:8px 0;color:#6b7280;width:140px">👤 Estudiante</td><td style="padding:8px 0;font-weight:600">${studentName}</td></tr>
              <tr><td style="padding:8px 0;color:#6b7280">📧 Correo</td><td style="padding:8px 0">${studentEmail}</td></tr>
              ${studentPhone ? `<tr><td style="padding:8px 0;color:#6b7280">📞 Teléfono</td><td style="padding:8px 0">${studentPhone}</td></tr>` : ''}
              <tr><td style="padding:8px 0;color:#6b7280">📅 Fecha</td><td style="padding:8px 0;font-weight:600">${dateLabel}</td></tr>
              <tr><td style="padding:8px 0;color:#6b7280">🕐 Horario</td><td style="padding:8px 0">${(resolvedStartTime ?? '').slice(0,5)} – ${(resolvedEndTime ?? '').slice(0,5)}</td></tr>
              <tr><td style="padding:8px 0;color:#6b7280">👨‍🏫 Profesor</td><td style="padding:8px 0">${teacherName}</td></tr>
              <tr><td style="padding:8px 0;color:#6b7280;vertical-align:top">📝 Tema</td><td style="padding:8px 0">${topic || '—'}</td></tr>
              ${paymentMethod ? `<tr><td style="padding:8px 0;color:#6b7280">💳 Método de pago</td><td style="padding:8px 0"><span style="background:#ede9fe;color:#7c3aed;font-weight:700;padding:2px 10px;border-radius:99px;font-size:12px">${paymentMethod}</span></td></tr>` : ''}
            </table>
          </div>
          <div style="padding:16px 32px;border-top:1px solid #e5e7eb;background:#fff">
            <p style="margin:0;font-size:12px;color:#9ca3af">El horario queda en estado <strong>Pendiente</strong>. Coordina el pago y luego cambia el estado a <strong>Reservado</strong> para confirmar al estudiante.</p>
          </div>
        </div>`;

    } else if (type === 'slot_confirmed') {
      const { studentName, studentEmail, teacherName, slotDate, slotStartTime, slotEndTime, topic } = body;
      const dateLabel = fmtDate(slotDate);

      subject = `✅ ¡Tu sesión está confirmada! — BLANG English`;
      toEmail = studentEmail;
      replyTo = ADMIN_EMAIL;
      html = `
        <div style="font-family:sans-serif;max-width:520px;margin:auto;background:#fff;border-radius:12px;overflow:hidden;border:1px solid #e5e7eb">
          <div style="background:linear-gradient(135deg,#059669,#047857);padding:28px 32px;text-align:center">
            ${logoImg()}
            <h2 style="color:#fff;margin:0;font-size:22px">¡Tu sesión está confirmada! 🎉</h2>
            <p style="color:#d1fae5;margin:6px 0 0;font-size:14px">Todo listo para tu clase de inglés con BLANG</p>
          </div>
          <div style="padding:28px 32px;background:#fafafa">
            <p style="margin:0 0 20px;font-size:15px;color:#111">Hola <strong>${studentName}</strong>, tu sesión ha sido confirmada. Aquí están los detalles:</p>
            <table style="width:100%;border-collapse:collapse;font-size:14px">
              <tr><td style="padding:8px 0;color:#6b7280;width:140px">📅 Fecha</td><td style="padding:8px 0;font-weight:600">${dateLabel}</td></tr>
              <tr><td style="padding:8px 0;color:#6b7280">🕐 Horario</td><td style="padding:8px 0;font-weight:600">${(slotStartTime ?? '').slice(0,5)} – ${(slotEndTime ?? '').slice(0,5)}</td></tr>
              <tr><td style="padding:8px 0;color:#6b7280">👨‍🏫 Profesor</td><td style="padding:8px 0">${teacherName}</td></tr>
              ${topic ? `<tr><td style="padding:8px 0;color:#6b7280;vertical-align:top">📝 Tema</td><td style="padding:8px 0">${topic}</td></tr>` : ''}
            </table>
          </div>
          <div style="padding:20px 32px;background:#ecfdf5;border-top:1px solid #d1fae5">
            <p style="margin:0;font-size:14px;color:#065f46">📌 Te enviaremos el enlace de la videollamada poco antes de tu sesión. ¡Prepárate para aprender!</p>
          </div>
          <div style="padding:16px 32px;background:#fff;border-top:1px solid #e5e7eb;text-align:center">
            <p style="margin:0;font-size:12px;color:#9ca3af">BLANG English · <a href="${SITIO}" style="color:#7c3aed">www.blangenglish.com</a></p>
          </div>
        </div>`;

    } else if (type === 'session_request') {
      const { studentName, studentEmail, sessions, weekly, weeklyHours, weeklySchedule, objective } = body;
      subject = `Nueva solicitud de sesión — ${studentName}`;
      toEmail = ADMIN_EMAIL;
      replyTo = studentEmail || ADMIN_EMAIL;
      const sessionsHtml = (sessions ?? []).map((s: {date?:string,topic?:string}) =>
        `<li>${s.date || 'Sin fecha'} — ${s.topic || 'Sin tema'}</li>`
      ).join('');
      html = `<p><strong>Estudiante:</strong> ${studentName} (${studentEmail})</p>
              <p><strong>Sesiones solicitadas:</strong><ul>${sessionsHtml}</ul></p>
              ${objective ? `<p><strong>Objetivo:</strong> ${objective}</p>` : ''}
              ${weekly ? `<p><strong>Plan semanal:</strong> ${weeklyHours} — ${weeklySchedule}</p>` : ''}`;
    } else {
      return new Response(JSON.stringify({ error: 'Unknown type' }), { status: 400 });
    }

    if (!RESEND_API_KEY) {
      console.log('[send-session-email] No RESEND_API_KEY — skipping. Subject:', subject, '→', toEmail);
      return new Response(JSON.stringify({ ok: true, skipped: true }), { status: 200 });
    }

    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${RESEND_API_KEY}` },
      body: JSON.stringify({ from: FROM_EMAIL, to: toEmail, reply_to: replyTo, subject, html }),
    });

    const data = await res.json();
    return new Response(JSON.stringify({ ok: true, data }), {
      headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), { status: 500 });
  }
});
