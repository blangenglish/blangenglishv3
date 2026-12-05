import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, X-Client-Info, apikey, Content-Type',
};

const ADMIN = 'blangenglishlearning@blangenglish.com';

// El dominio bueno es www.blangenglish.com. El apex (sin www) no tiene
// registro A y el dominio viejo de la academia ya no existe, así que cualquier
// imagen o enlace que apunte ahí sale roto en el correo del estudiante.
const SITIO = 'https://www.blangenglish.com';
const LOGO_URL = SITIO + '/images/blang_logo.png';

const LOGO_IMG = '<img src="' + LOGO_URL + '" alt="BLANG English" width="140" style="display:block;max-width:140px;height:auto;border:0;" />';

function ok(body: object) {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });
}

async function sendViaResend(apiKey: string, payload: object): Promise<{ ok: boolean; body: string }> {
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const body = await r.text();
    return { ok: r.ok, body };
  } catch (e) {
    return { ok: false, body: String(e) };
  }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });

  let parsed: any;
  try { parsed = await req.json(); } catch {
    return ok({ success: false, error: 'Invalid JSON body' });
  }

  const {
    studentName = 'Estudiante',
    studentEmail = '',
    studentCity = '',
    studentCountry = '',
    invoiceNumber = 'INV-000',
    invoiceDate = '',
    items = [],
    invoiceHtml = '',   // HTML pre-renderizado enviado desde el frontend
  } = parsed;

  const apiKey = Deno.env.get('RESEND_API_KEY');
  // blangenglish.com está verificado en Resend. Si la variable faltara, antes se
  // caía al remitente de pruebas (onboarding@resend.dev), que solo puede escribir
  // al dueño de la cuenta: la factura del estudiante nunca habría salido.
  const domain = Deno.env.get('RESEND_DOMAIN') || 'blangenglish.com';
  const fromEmail = `BLANG English <noreply@${domain}>`;

  if (!apiKey) {
    return ok({ success: true, sentTo: 'none', reason: 'No RESEND_API_KEY configured' });
  }

  // Usar HTML pre-renderizado del frontend si viene, o generar uno simple
  const total = (items as any[]).reduce((s: number, i: any) => s + (Number(i.amount) || 0), 0);

  const rows = (items as any[]).map((it: any, idx: number) => {
    const bg = idx % 2 === 0 ? '#ffffff' : '#f5f3ff';
    const sc = it.status === 'Aprobado' ? '#16a34a' : it.status === 'Pendiente' ? '#d97706' : '#6b7280';
    return [
      `<tr style="background:${bg}">`,
      `<td style="padding:9px 12px;font-size:12px;color:#374151;border-bottom:1px solid #e5e7eb">${it.date || ''}</td>`,
      `<td style="padding:9px 12px;font-size:12px;color:#374151;border-bottom:1px solid #e5e7eb">${it.description || ''}</td>`,
      `<td style="padding:9px 12px;font-size:12px;color:#374151;border-bottom:1px solid #e5e7eb;text-align:center">${(it.method || '').toUpperCase()}</td>`,
      `<td style="padding:9px 12px;font-size:12px;border-bottom:1px solid #e5e7eb;text-align:center">`,
      `<span style="background:${sc}20;color:${sc};padding:2px 8px;border-radius:99px;font-size:11px;font-weight:700">${it.status || ''}</span></td>`,
      `<td style="padding:9px 12px;font-size:12px;font-weight:700;color:#7c3aed;border-bottom:1px solid #e5e7eb;text-align:right">$${Number(it.amount || 0).toFixed(2)} USD</td>`,
      `</tr>`,
    ].join('');
  }).join('');

  const location = [studentCity, studentCountry].filter(Boolean).join(', ');

  const body = invoiceHtml || [
    '<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"></head>',
    '<body style="margin:0;padding:24px 16px;background:#f3f4f6;font-family:Arial,sans-serif">',
    '<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">',
    '<table width="600" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 4px 20px rgba(0,0,0,.10)">',
    // header
    '<tr><td style="background:linear-gradient(135deg,#7c3aed,#4f46e5);padding:32px 36px">',
    '<table width="100%"><tr>',
    `<td>${LOGO_IMG}</td>`,
    '<td align="right"><p style="margin:0;font-size:28px;font-weight:900;color:#fff;letter-spacing:2px">FACTURA</p>',
    `<p style="margin:4px 0 0;font-size:12px;color:#c4b5fd">${invoiceNumber}</p>`,
    `<p style="margin:2px 0 0;font-size:12px;color:#c4b5fd">${invoiceDate}</p></td>`,
    '</tr></table></td></tr>',
    // from/to
    '<tr><td style="padding:28px 36px 20px;border-bottom:2px solid #f3f4f6">',
    '<table width="100%"><tr>',
    '<td width="50%" style="vertical-align:top">',
    '<p style="margin:0 0 6px;font-size:10px;font-weight:700;color:#7c3aed;letter-spacing:2px;text-transform:uppercase">EMITIDO POR</p>',
    '<p style="margin:0;font-size:14px;font-weight:700;color:#111827">BLANG English Academy</p>',
    '<p style="margin:3px 0 0;font-size:12px;color:#6b7280">blangenglishlearning@blangenglish.com</p>',
    `<p style="margin:2px 0 0;font-size:12px;color:#6b7280"><a href="${SITIO}" style="color:#6b7280;text-decoration:none">www.blangenglish.com</a></p></td>`,
    '<td width="50%" style="vertical-align:top;padding-left:20px;border-left:2px solid #f3f4f6">',
    '<p style="margin:0 0 6px;font-size:10px;font-weight:700;color:#7c3aed;letter-spacing:2px;text-transform:uppercase">FACTURADO A</p>',
    `<p style="margin:0;font-size:14px;font-weight:700;color:#111827">${studentName}</p>`,
    `<p style="margin:3px 0 0;font-size:12px;color:#6b7280">${studentEmail}</p>`,
    location ? `<p style="margin:2px 0 0;font-size:12px;color:#6b7280">${location}</p>` : '',
    '</td></tr></table></td></tr>',
    // table
    '<tr><td style="padding:20px 36px">',
    '<table width="100%" style="border:1px solid #e5e7eb;border-radius:10px;overflow:hidden">',
    '<thead><tr style="background:#7c3aed">',
    '<th style="padding:10px 12px;font-size:11px;font-weight:700;color:#fff;text-align:left;text-transform:uppercase">Fecha</th>',
    '<th style="padding:10px 12px;font-size:11px;font-weight:700;color:#fff;text-align:left;text-transform:uppercase">Descripcion</th>',
    '<th style="padding:10px 12px;font-size:11px;font-weight:700;color:#fff;text-align:center;text-transform:uppercase">Metodo</th>',
    '<th style="padding:10px 12px;font-size:11px;font-weight:700;color:#fff;text-align:center;text-transform:uppercase">Estado</th>',
    '<th style="padding:10px 12px;font-size:11px;font-weight:700;color:#fff;text-align:right;text-transform:uppercase">Valor</th>',
    `</tr></thead><tbody>${rows}</tbody></table></td></tr>`,
    // total
    '<tr><td style="padding:0 36px 24px"><table width="100%"><tr><td></td>',
    '<td align="right"><table style="border:2px solid #7c3aed;border-radius:10px;overflow:hidden">',
    '<tr style="background:#f9f7ff">',
    '<td style="padding:12px 18px;font-size:13px;color:#4b5563;font-weight:600">Total pagado</td>',
    `<td style="padding:12px 18px;font-size:20px;font-weight:900;color:#7c3aed">$${total.toFixed(2)} USD</td>`,
    '</tr></table></td></tr></table></td></tr>',
    // footer
    '<tr><td style="background:#f9f7ff;padding:20px 36px;border-top:2px solid #ede9fe">',
    '<p style="margin:0;font-size:14px;font-weight:700;color:#7c3aed">Gracias por tu confianza!</p>',
    '<p style="margin:6px 0 0;font-size:12px;color:#6b7280">Comprobante oficial de pago - BLANG English Academy</p>',
    '<p style="margin:2px 0 0;font-size:12px;color:#6b7280">Consultas: blangenglishlearning@blangenglish.com</p>',
    '</td></tr>',
    '</table></td></tr></table></body></html>',
  ].join('');

  const subject = `Factura de pago - BLANG English Academy (${invoiceNumber})`;

  // 1. Intentar enviar directo al estudiante
  if (studentEmail) {
    const r1 = await sendViaResend(apiKey, {
      from: fromEmail,
      to: [studentEmail],
      reply_to: ADMIN,
      subject,
      html: body,
    });
    if (r1.ok) {
      // Tambien enviar copia al admin (no critico si falla)
      await sendViaResend(apiKey, {
        from: fromEmail,
        to: [ADMIN],
        subject: `[Copia] ${subject}`,
        html: body,
      });
      return ok({ success: true, sentTo: 'student' });
    }
    console.log('[send-invoice-email] Fallo envio a estudiante:', r1.body, '- intentando con admin...');
  }

  // 2. Fallback: enviar al admin para que lo reenvie
  const notice = [
    '<div style="background:#fef9c3;border:2px solid #f59e0b;border-radius:10px;padding:14px 18px;margin-bottom:16px;font-family:Arial,sans-serif">',
    '<p style="margin:0;font-size:13px;font-weight:700;color:#92400e">Reenviar esta factura al estudiante:</p>',
    `<p style="margin:4px 0 0;font-size:13px;color:#78350f"><strong>${studentName}</strong> &mdash; <a href="mailto:${studentEmail}" style="color:#7c3aed">${studentEmail}</a></p>`,
    '</div>',
  ].join('');

  const r2 = await sendViaResend(apiKey, {
    from: fromEmail,
    to: [ADMIN],
    reply_to: studentEmail || ADMIN,
    subject: `[Factura para reenviar] ${studentName} (${invoiceNumber})`,
    html: notice + body,
  });

  if (r2.ok) {
    return ok({ success: true, sentTo: 'admin', studentEmail });
  }

  // Ambos fallaron - devolver 200 con el error para que el frontend lo muestre
  return ok({ success: false, error: `Resend rechazo el envio: ${r2.body}` });
});
