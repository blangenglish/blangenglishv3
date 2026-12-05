import 'jsr:@supabase/functions-js/edge-runtime.d.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, X-Client-Info, apikey, Content-Type, X-Application-Name',
};

// El sitio solo responde con www; ni el apex ni el dominio viejo de la
// academia resuelven, así que el logo tiene que salir de aquí.
const SITIO = 'https://www.blangenglish.com';
const LOGO_URL = SITIO + '/images/blang_logo.png';
const LOGO_IMG = '<img src="' + LOGO_URL + '" alt="BLANG English" width="140" style="display:block;margin:0 auto 12px;max-width:140px;height:auto;border:0;" />';

const headerDiv = (emoji: string, title: string) =>
  `<div style="background:linear-gradient(135deg,#7c3aed,#4f46e5);padding:28px 24px 20px;border-radius:12px 12px 0 0;text-align:center;margin-bottom:0;">
    ${LOGO_IMG}
    <h2 style="color:#fff;margin:0;font-size:18px;font-weight:800;">${emoji} ${title}</h2>
  </div>`;

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const { type, ...data } = body;

    const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY');
    const TO_EMAIL = 'blangenglishlearning@blangenglish.com';
    // blangenglish.com está verificado en Resend. Antes salía del remitente de
    // pruebas (onboarding@resend.dev), que solo puede escribirle al dueño de la
    // cuenta y marca el correo como ajeno al dominio.
    const domain = Deno.env.get('RESEND_DOMAIN') || 'blangenglish.com';
    const FROM_EMAIL = `BLANG English <noreply@${domain}>`;

    let subject = '';
    let html = '';

    if (type === 'clases_mensuales') {
      const { name, email, message } = data;
      subject = `[BLANG] Solicitud: Clases Virtuales Personalizadas Mensuales — ${name}`;
      html = `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; border-radius:12px; overflow:hidden; box-shadow:0 4px 20px rgba(0,0,0,.08);">
          ${headerDiv('📅', 'Nueva solicitud: Clases Virtuales Personalizadas Mensuales')}
          <div style="padding:24px;">
            <table style="width:100%; border-collapse:collapse;">
              <tr><td style="padding:8px; font-weight:bold; color:#555;">Nombre:</td><td style="padding:8px;">${name}</td></tr>
              <tr><td style="padding:8px; font-weight:bold; color:#555;">Correo:</td><td style="padding:8px;">${email}</td></tr>
            </table>
            <div style="background:#f5f3ff; border-left:4px solid #7c3aed; padding:16px; border-radius:8px; margin-top:16px; white-space:pre-line;">${message}</div>
            <hr style="margin:24px 0; border-color:#e5e7eb;" />
            <p style="color:#9ca3af; font-size:12px;">BLANG English Academy — blangenglishlearning@blangenglish.com</p>
          </div>
        </div>
      `;
    } else if (type === 'faq_contact') {
      const { name, email, subject: asunto, category, message } = data;
      subject = `[BLANG] ${category}: ${asunto}`;
      html = `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; border-radius:12px; overflow:hidden; box-shadow:0 4px 20px rgba(0,0,0,.08);">
          ${headerDiv('📬', 'Nuevo mensaje desde la sección FAQ/Contacto')}
          <div style="padding:24px;">
            <table style="width:100%; border-collapse:collapse;">
              <tr><td style="padding:8px; font-weight:bold; color:#555;">Tipo:</td><td style="padding:8px;">${category}</td></tr>
              <tr><td style="padding:8px; font-weight:bold; color:#555;">Asunto:</td><td style="padding:8px;">${asunto}</td></tr>
              <tr><td style="padding:8px; font-weight:bold; color:#555;">Nombre:</td><td style="padding:8px;">${name}</td></tr>
              <tr><td style="padding:8px; font-weight:bold; color:#555;">Correo:</td><td style="padding:8px;">${email}</td></tr>
            </table>
            <h3 style="color:#7c3aed;">Mensaje:</h3>
            <div style="background:#f5f3ff; border-left:4px solid #7c3aed; padding:16px; border-radius:8px;">${message}</div>
            <hr style="margin:24px 0; border-color:#e5e7eb;" />
            <p style="color:#9ca3af; font-size:12px;">BLANG English Academy — blangenglishlearning@blangenglish.com</p>
          </div>
        </div>
      `;
    } else if (type === 'booking') {
      const { name, lastName, email, phone, slots, totalUSD } = data;
      const slotsHtml = (slots as Array<{date:string;time:string;topic:string}>).map((s, i) =>
        `<tr>
          <td style="padding:6px; font-weight:bold; color:#555;">Sesión ${i+1}:</td>
          <td style="padding:6px;">${s.date} a las ${s.time} — Tema: ${s.topic}</td>
        </tr>`
      ).join('');
      subject = `[BLANG] Reserva de sesión — ${name} ${lastName}`;
      html = `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; border-radius:12px; overflow:hidden; box-shadow:0 4px 20px rgba(0,0,0,.08);">
          ${headerDiv('📅', 'Nueva reserva de sesión en vivo')}
          <div style="padding:24px;">
            <table style="width:100%; border-collapse:collapse;">
              <tr><td style="padding:8px; font-weight:bold; color:#555;">Nombre:</td><td style="padding:8px;">${name} ${lastName}</td></tr>
              <tr><td style="padding:8px; font-weight:bold; color:#555;">Correo:</td><td style="padding:8px;">${email}</td></tr>
              <tr><td style="padding:8px; font-weight:bold; color:#555;">Teléfono:</td><td style="padding:8px;">${phone}</td></tr>
              <tr><td style="padding:8px; font-weight:bold; color:#555;">Total:</td><td style="padding:8px; color:#7c3aed; font-weight:bold;">$${totalUSD} USD</td></tr>
            </table>
            <h3 style="color:#7c3aed;">Sesiones solicitadas:</h3>
            <table style="width:100%; border-collapse:collapse; background:#f5f3ff; border-radius:8px;">${slotsHtml}</table>
            <hr style="margin:24px 0; border-color:#e5e7eb;" />
            <p style="color:#9ca3af; font-size:12px;">BLANG English Academy — blangenglishlearning@blangenglish.com</p>
          </div>
        </div>
      `;
    } else {
      return new Response(JSON.stringify({ error: 'Unknown type' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    if (!RESEND_API_KEY) {
      console.log('No RESEND_API_KEY found. Email would be:', { to: TO_EMAIL, subject });
      return new Response(JSON.stringify({ success: true, fallback: true }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: FROM_EMAIL,
        to: TO_EMAIL,
        reply_to: data.email || undefined,
        subject,
        html,
      }),
    });

    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Resend error: ${err}`);
    }

    const result = await res.json();
    return new Response(JSON.stringify({ success: true, id: result.id }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });

  } catch (err) {
    console.error(err);
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});
