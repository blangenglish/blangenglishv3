
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, X-Client-Info, apikey, Content-Type, X-Application-Name',
};

const ADMIN_EMAILS = [
  'blangenglishlearning@blangenglish.com',
  'blangenglishacademy@gmail.com',
];

// Lista blanca de tablas escribibles desde el panel.
// Antes esta funcion aceptaba CUALQUIER tabla con service_role, asi que un fallo
// en la comprobacion de admin daba acceso total a la base. Si falta una tabla
// legitima, el error es explicito y basta anadirla aqui.
// Deliberadamente FUERA: admin_users y admin_pins (no se gestionan identidades
// desde el panel de contenido).
const ALLOWED_TABLES = new Set([
  'courses',
  'daily_activity',
  'english_for_students_sections',
  'leads',
  'level_exam_attempts',
  'level_exam_questions',
  'materials',
  'mundo_real_overrides',
  'mundo_real_progress',
  'page_sections',
  'payment_config',
  'payment_history',
  'pricing_plans',
  'quiz_attempts',
  'quiz_questions',
  'quizzes',
  'schedule_slots_archived',
  'session_requests',
  'site_settings',
  'student_module_access',
  'student_profiles',
  'student_progress',
  'student_reviews',
  'subscriptions',
  'trial_requests',
  'unit_completions',
  'unit_content_blocks',
  'unit_progress',
  'unit_stage_materials',
  'unit_stage_quizzes',
  'units',
]);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceKey  = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    // ── 1. Token ────────────────────────────────────────────────────
    const authHeader = req.headers.get('Authorization') ?? '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : authHeader.trim();
    if (!token) {
      return new Response(JSON.stringify({ error: 'Missing Authorization header' }), {
        status: 401, headers: corsHeaders,
      });
    }

    // ── 2. Verificar usuario ────────────────────────────────────────
    const adminClient = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false },
    });

    const { data: { user }, error: userErr } = await adminClient.auth.getUser(token);
    if (userErr || !user) {
      return new Response(JSON.stringify({ error: 'Invalid token', detail: userErr?.message }), {
        status: 401, headers: corsHeaders,
      });
    }

    // ── 3. Verificar admin ──────────────────────────────────────────
    // Solo dos caminos, ambos fuera del control del propio usuario:
    //   a) email en la lista de arriba
    //   b) fila en admin_users
    // Se ha ELIMINADO el tercer camino anterior (student_profiles.is_admin_only):
    // la politica RLS own_profile deja a cada alumno editar su propia fila, asi
    // que cualquiera podia marcarse ese flag y obtener service_role.
    const userEmail = (user.email ?? '').trim().toLowerCase();
    const isAdminByEmail = ADMIN_EMAILS.map(e => e.toLowerCase()).includes(userEmail);

    let isAdminByFlag = false;
    if (!isAdminByEmail) {
      const { data: adminRow } = await adminClient
        .from('admin_users')
        .select('id')
        .eq('email', userEmail)
        .maybeSingle();
      isAdminByFlag = !!adminRow;
    }

    if (!isAdminByEmail && !isAdminByFlag) {
      return new Response(JSON.stringify({
        error: 'Access denied: not an admin',
        user_email: user.email,
      }), { status: 403, headers: corsHeaders });
    }

    // ── 4. Parsear body ─────────────────────────────────────────────
    // deno-lint-ignore no-explicit-any
    const body: any = await req.json();
    const { action, table, data, id, filters, on_conflict } = body;

    // ── 4b. Comprobar la tabla contra la lista blanca ───────────────
    if (typeof table !== 'string' || !ALLOWED_TABLES.has(table)) {
      console.warn(`[admin-content-write] tabla no permitida: ${table} (user ${userEmail})`);
      return new Response(JSON.stringify({
        error: `Table not allowed: ${table}`,
      }), { status: 403, headers: corsHeaders });
    }

    // deno-lint-ignore no-explicit-any
    type Q = any;

    function applyFilters(q: Q, flt: Record<string, unknown>): Q {
      let qq = q;
      for (const [k, v] of Object.entries(flt)) {
        if (v !== null && v !== undefined) qq = qq.eq(k, v);
      }
      return qq;
    }

    let result: { data: unknown; error: unknown } = { data: null, error: null };

    // ── INSERT ──────────────────────────────────────────────────────
    if (action === 'insert') {
      result = await adminClient.from(table).insert(data).select();

    // ── UPDATE ──────────────────────────────────────────────────────
    } else if (action === 'update') {
      let q = adminClient.from(table).update(data);
      if (id)      q = q.eq('id', id);
      if (filters) q = applyFilters(q, filters);
      result = await q.select();

    // ── UPSERT (con onConflict opcional) ────────────────────────────
    } else if (action === 'upsert') {
      const upsertOpts = on_conflict ? { onConflict: on_conflict } : undefined;
      result = upsertOpts
        ? await adminClient.from(table).upsert(data, upsertOpts).select()
        : await adminClient.from(table).upsert(data).select();

    // ── REPLACE: DELETE + INSERT en una transaccion logica ──────────
    } else if (action === 'replace') {
      let delQ = adminClient.from(table).delete();
      if (filters) {
        for (const [k, v] of Object.entries(filters as Record<string, unknown>)) {
          if (v !== null && v !== undefined) delQ = delQ.eq(k, v);
        }
      }
      const delResult = await delQ.select();
      if (delResult.error) {
        console.error(`[admin-content-write] replace/delete ${table}:`, delResult.error);
        return new Response(JSON.stringify({ error: delResult.error }), {
          status: 400, headers: corsHeaders,
        });
      }

      if (data !== null && data !== undefined) {
        result = await adminClient.from(table).insert(data).select();
      } else {
        result = { data: [], error: null };
      }

    // ── DELETE ──────────────────────────────────────────────────────
    } else if (action === 'delete') {
      let q = adminClient.from(table).delete();
      if (id) q = q.eq('id', id);
      if (filters) {
        for (const [k, v] of Object.entries(filters as Record<string, unknown>)) {
          if (v !== null && v !== undefined) q = q.eq(k, v);
        }
      }
      result = await q.select();

    // ── SELECT ──────────────────────────────────────────────────────
    } else if (action === 'select') {
      const d = (data ?? {}) as Record<string, unknown>;
      let q = adminClient.from(table).select((d.select as string) ?? '*');
      if (id)      q = q.eq('id', id);
      if (filters) q = applyFilters(q, filters);
      if (d.order) {
        const ord = d.order as { column: string; ascending?: boolean };
        q = q.order(ord.column, { ascending: ord.ascending ?? true });
      }
      if (d.limit) q = q.limit(d.limit as number);
      result = await q;

    } else {
      return new Response(JSON.stringify({ error: `Unknown action: ${action}` }), {
        status: 400, headers: corsHeaders,
      });
    }

    if (result.error) {
      console.error(`[admin-content-write] ${action} ${table}:`, result.error);
      return new Response(JSON.stringify({ error: result.error }), {
        status: 400, headers: corsHeaders,
      });
    }

    return new Response(JSON.stringify({ data: result.data }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (e) {
    console.error('[admin-content-write] fatal:', e);
    return new Response(JSON.stringify({ error: String(e) }), {
      status: 500, headers: corsHeaders,
    });
  }
});
