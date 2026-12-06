// @ts-nocheck
/**
 * Editor de la página de inicio y de la cinta del encabezado.
 *
 * Flujo: se edita sobre un borrador, se mira con «Vista previa» y solo al
 * pulsar «Publicar» pasa a verse en la web. Mientras tanto el público sigue
 * viendo lo publicado.
 *
 * Cada sección puede además tener **fechas**: así una franja o unos mensajes
 * de temporada se encienden y se apagan solos, sin que nadie tenga que
 * acordarse de quitarlos. Es lo que hace funcionar lo navideño.
 *
 * Todas las escrituras van por `adminWrite` (edge function con service_role),
 * nunca con la clave pública: la tabla `page_sections` no tiene política de
 * escritura a propósito.
 */
import { useEffect, useState, useCallback } from 'react';
import {
  Eye, EyeOff, ArrowUp, ArrowDown, Save, Rocket, Undo2, ExternalLink, Loader2,
  Plus, Trash2, CalendarClock,
} from 'lucide-react';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { Button } from '@/components/ui/button';
import { adminSelect, adminUpdate, adminUpsert } from '@/lib/adminWrite';
import { HOME_REGISTRY, HOME_DEFAULTS } from '@/components/sections/home';
import { TOPBAR_REGISTRY, TOPBAR_DEFAULTS } from '@/lib/topBar';
import { invalidatePageSections, dentroDeVentana } from '@/lib/pageSections';
import { PALETTES, DEFAULT_PALETTE_ID, applyTheme, getPalette } from '@/lib/theme';
import { cfg } from '@/lib/siteConfig';

/* ── Qué campos tiene cada sección ───────────────────────────────────── */
const FIELDS = {
  hero: [
    { key: 'greeting_left',  label: 'Saludo (izquierda)', type: 'text' },
    { key: 'greeting_right', label: 'Saludo (derecha)',   type: 'text' },
    { key: 'badge',          label: 'Etiqueta superior',  type: 'i18n' },
    { key: 'subtitle',       label: 'Subtítulo',          type: 'i18n' },
  ],
  banner: [
    { key: 'emoji',     label: 'Emoji',                   type: 'text' },
    { key: 'title',     label: 'Título',                  type: 'i18n' },
    { key: 'text',      label: 'Texto',                   type: 'i18n' },
    { key: 'cta_label', label: 'Texto del botón',         type: 'i18n' },
    { key: 'cta_route', label: 'Ruta del botón',          type: 'text' },
  ],
  brand: [
    { key: 'badge',         label: 'Etiqueta superior', type: 'i18n' },
    { key: 'slogan_pre',    label: 'Eslogan — inicio',  type: 'text' },
    { key: 'slogan_accent', label: 'Eslogan — resaltado', type: 'text' },
    { key: 'slogan_mid',    label: 'Eslogan — medio',   type: 'text' },
    { key: 'slogan_brand',  label: 'Eslogan — marca',   type: 'text' },
    { key: 'subtitle',      label: 'Subtítulo',         type: 'i18n' },
  ],
  programs: [
    { key: 'cta',   label: 'Texto del botón', type: 'i18n' },
    { key: 'items', label: 'Tarjetas',        type: 'cards' },
  ],
  reviews: [
    { key: 'limit', label: 'Cuántas reseñas mostrar', type: 'number' },
  ],
  nieve: [],
  guia: [
    { key: 'title',    label: 'Título de la tarjeta',    type: 'i18n' },
    { key: 'subtitle', label: 'Subtítulo',               type: 'i18n' },
    { key: 'nudge',    label: 'Texto del globito',       type: 'i18n' },
  ],
  topbar:         [{ key: 'messages', label: 'Mensajes de la cinta', type: 'messages' }],
  topbar_navidad: [{ key: 'messages', label: 'Mensajes de la cinta', type: 'messages' }],
};

/** Secciones sin apariencia propia: no tiene sentido ofrecerles fondo ni altura. */
const SIN_ESTILO = new Set(['nieve', 'guia', 'topbar', 'topbar_navidad']);

/** Nota de ayuda para las secciones que no son texto corriente. */
const NOTAS = {
  nieve: 'Copos cayendo sobre la parte alta de la web. No lleva texto: se enciende, se apaga y se programa con las fechas de abajo.',
  guia: 'El botón «?» de abajo a la derecha del inicio. Al pulsarlo abre una tarjeta con cuatro pasos para quien llega por primera vez. Los pasos están en el código porque describen cómo está montada la web; aquí se cambian el título, el subtítulo y el aviso que asoma en la primera visita.',
  banner: 'Franja ancha para anuncios. Con el fondo «Festivo» y las fechas puestas, es la franja navideña.',
  topbar_navidad: 'Mientras esta versión esté dentro de sus fechas, sustituye a la cinta de siempre. Fuera de fechas vuelve la otra sola.',
  topbar: 'Se ve en todas las páginas. Ojo: el primer mensaje es el del descuento del primer mes y se oculta solo en la página de español, así que conviene que siga siendo el primero.',
};

const FONDOS = [
  { id: 'none',    label: 'Sin fondo' },
  { id: 'tint',    label: 'Tintado suave' },
  { id: 'brand',   label: 'Degradado de marca' },
  { id: 'ink',     label: 'Oscuro' },
  { id: 'festive', label: 'Festivo (marca + dorado)' },
];
const ALTURAS = [
  { id: 'sm', label: 'Compacta' },
  { id: 'md', label: 'Normal' },
  { id: 'lg', label: 'Amplia' },
];

/* ── Fechas ──────────────────────────────────────────────────────────────
   Se guardan con la zona de Colombia fija (-05:00; aquí no hay horario de
   verano, así que no se mueve nunca). El «hasta» se guarda como el día
   siguiente a las 00:00 —es decir, es exclusivo— pero en el panel se muestra
   el último día en que SÍ se ve, que es lo que uno tiene en la cabeza. */
const TZ = '-05:00';

function aFechaLocal(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bogota', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(d);
}

/** ISO del «hasta» (exclusivo) → último día visible, para mostrarlo. */
function aFechaFinLocal(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return aFechaLocal(new Date(d.getTime() - 86400000).toISOString());
}

function desdeFecha(v) {
  return v ? `${v}T00:00:00${TZ}` : null;
}

/** Último día visible → ISO exclusivo (el día siguiente a las 00:00). */
function hastaFecha(v) {
  if (!v) return null;
  const [y, m, d] = v.split('-').map(Number);
  const sig = new Date(Date.UTC(y, m - 1, d + 1));
  return `${sig.toISOString().slice(0, 10)}T00:00:00${TZ}`;
}

/* ── Grupos de la pantalla ───────────────────────────────────────────── */
const GRUPOS = [
  {
    page_key: 'home',
    titulo: 'Secciones de la portada',
    ayuda: 'Orden, apariencia y textos de la página de inicio.',
    defaults: HOME_DEFAULTS,
    registry: HOME_REGISTRY,
    ordenable: true,
  },
  {
    page_key: 'global',
    titulo: 'Cinta de mensajes del encabezado',
    ayuda: 'Los mensajes que pasan en bucle arriba, en todas las páginas.',
    defaults: TOPBAR_DEFAULTS,
    registry: TOPBAR_REGISTRY,
    ordenable: false,
  },
];

/** Normaliza una fila de la base a lo que edita la pantalla. */
function aFila(d, r) {
  if (!r) {
    return {
      page_key: d.page_key, section_key: d.section_key,
      sort_order: d.sort_order, is_visible: d.is_visible,
      content: d.content, style: d.style ?? {},
      visible_from: d.visible_from ?? null,
      visible_until: d.visible_until ?? null,
      nueva: true,
    };
  }
  return {
    ...r,
    sort_order: r.draft_sort_order ?? r.sort_order,
    is_visible: r.draft_is_visible ?? r.is_visible,
    content: r.draft_content ?? r.content ?? {},
    style: r.draft_style ?? r.style ?? {},
    visible_from: r.draft_visible_from ?? r.visible_from ?? null,
    visible_until: r.draft_visible_until ?? r.visible_until ?? null,
    tieneBorrador: r.draft_content != null || r.draft_style != null
      || r.draft_sort_order != null || r.draft_is_visible != null
      || r.draft_visible_from != null || r.draft_visible_until != null,
  };
}

export default function AdminSiteEditor() {
  // Un arreglo de filas por grupo, en el mismo orden que GRUPOS.
  const [grupos, setGrupos] = useState(() => GRUPOS.map(() => []));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState(null);
  const [paleta, setPaleta] = useState(DEFAULT_PALETTE_ID);

  const cargar = useCallback(async () => {
    setLoading(true);
    try {
      const listas = await Promise.all(GRUPOS.map(async (g) => {
        const data = await adminSelect('page_sections', {
          filters: { page_key: g.page_key },
          order: { column: 'sort_order', ascending: true },
        });
        // Si una sección del código todavía no tiene fila, se muestra igual
        // para poder editarla; al guardar se crea.
        const porClave = new Map((data ?? []).map((r) => [r.section_key, r]));
        return g.defaults
          .map((d) => aFila(d, porClave.get(d.section_key)))
          .sort((a, b) => a.sort_order - b.sort_order);
      }));
      setGrupos(listas);
      setPaleta(cfg('theme_palette', DEFAULT_PALETTE_ID));
    } catch (e) {
      setMsg({ tipo: 'error', texto: 'No se pudo cargar: ' + (e?.message ?? e) });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void cargar(); }, [cargar]);

  const editar = (g, idx, cambios) =>
    setGrupos((prev) => prev.map((lista, gi) =>
      gi !== g ? lista : lista.map((r, i) => (i === idx ? { ...r, ...cambios } : r))));

  const editarContenido = (g, idx, key, valor) =>
    setGrupos((prev) => prev.map((lista, gi) =>
      gi !== g ? lista : lista.map((r, i) =>
        i === idx ? { ...r, content: { ...r.content, [key]: valor } } : r)));

  const mover = (g, idx, delta) => {
    setGrupos((prev) => prev.map((lista, gi) => {
      if (gi !== g) return lista;
      const destino = idx + delta;
      if (destino < 0 || destino >= lista.length) return lista;
      const copia = [...lista];
      [copia[idx], copia[destino]] = [copia[destino], copia[idx]];
      return copia.map((r, i) => ({ ...r, sort_order: i + 1 }));
    }));
  };

  /** Las filas de un grupo, listas para escribir. */
  const paraGuardar = (gi, publicando) => grupos[gi].map((r) => ({
    page_key: GRUPOS[gi].page_key,
    section_key: r.section_key,
    ...(publicando
      ? {
        sort_order: r.sort_order,
        is_visible: r.is_visible,
        content: r.content,
        style: r.style,
        visible_from: r.visible_from,
        visible_until: r.visible_until,
        draft_sort_order: null,
        draft_is_visible: null,
        draft_content: null,
        draft_style: null,
        draft_visible_from: null,
        draft_visible_until: null,
      }
      : {
        // Si la fila es nueva hay que darle también los campos publicados, o
        // quedaría una sección sin contenido para el público.
        ...(r.nueva ? {
          sort_order: r.sort_order, is_visible: r.is_visible,
          content: r.content, style: r.style,
          visible_from: r.visible_from, visible_until: r.visible_until,
        } : {}),
        draft_sort_order: r.sort_order,
        draft_is_visible: r.is_visible,
        draft_content: r.content,
        draft_style: r.style,
        draft_visible_from: r.visible_from,
        draft_visible_until: r.visible_until,
      }),
    updated_at: new Date().toISOString(),
  }));

  const escribirTodo = async (publicando) => {
    for (let gi = 0; gi < GRUPOS.length; gi += 1) {
      await adminUpsert('page_sections', paraGuardar(gi, publicando), 'page_key,section_key');
    }
    await guardarPaleta();
    invalidatePageSections(); // que el propio navegador vea el cambio ya
  };

  /** Guarda en el borrador. Lo público no cambia. */
  const guardarBorrador = async () => {
    setSaving(true); setMsg(null);
    try {
      await escribirTodo(false);
      setMsg({ tipo: 'ok', texto: 'Borrador guardado. Míralo con «Vista previa».' });
      await cargar();
    } catch (e) {
      setMsg({ tipo: 'error', texto: 'No se pudo guardar: ' + (e?.message ?? e) });
    } finally { setSaving(false); }
  };

  /** Pasa el borrador a publicado y lo limpia. */
  const publicar = async () => {
    setSaving(true); setMsg(null);
    try {
      await escribirTodo(true);
      setMsg({ tipo: 'ok', texto: 'Publicado. Ya se ve en la web.' });
      await cargar();
    } catch (e) {
      setMsg({ tipo: 'error', texto: 'No se pudo publicar: ' + (e?.message ?? e) });
    } finally { setSaving(false); }
  };

  const descartarBorrador = async () => {
    setSaving(true); setMsg(null);
    try {
      for (const g of GRUPOS) {
        await adminUpdate('page_sections', {
          draft_sort_order: null, draft_is_visible: null,
          draft_content: null, draft_style: null,
          draft_visible_from: null, draft_visible_until: null,
        }, undefined, { page_key: g.page_key });
      }
      invalidatePageSections();
      setMsg({ tipo: 'ok', texto: 'Borrador descartado.' });
      await cargar();
    } catch (e) {
      setMsg({ tipo: 'error', texto: 'No se pudo descartar: ' + (e?.message ?? e) });
    } finally { setSaving(false); }
  };

  const guardarPaleta = async () => {
    await adminUpsert('site_settings', {
      key: 'theme_palette', value: paleta,
      label: 'Paleta de colores del sitio', group_name: 'theme',
      updated_at: new Date().toISOString(),
    }, 'key');
  };

  const elegirPaleta = (id) => {
    setPaleta(id);
    applyTheme(getPalette(id).tokens); // se ve al momento en el propio panel
  };

  const hayBorrador = grupos.some((lista) => lista.some((r) => r.tieneBorrador));

  if (loading) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center py-24">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="max-w-5xl mx-auto pb-24">
        <header className="mb-6">
          <h1 className="text-2xl font-black">Página de inicio</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Cambia textos, orden, colores, fechas y qué secciones se ven. Los
            cambios se guardan como borrador y no salen a la web hasta que
            pulses Publicar.
          </p>
        </header>

        {msg && (
          <div className={`mb-5 rounded-xl px-4 py-3 text-sm font-medium ${
            msg.tipo === 'ok' ? 'bg-green-50 text-green-800 border border-green-200'
                              : 'bg-red-50 text-red-800 border border-red-200'}`}>
            {msg.texto}
          </div>
        )}

        {/* ── Paleta ──────────────────────────────────────────────── */}
        <section className="mb-8 rounded-2xl border border-border bg-card p-5">
          <h2 className="font-bold mb-1">Colores del sitio</h2>
          <p className="text-sm text-muted-foreground mb-4">
            Se aplica a toda la web. Al elegir una la ves aquí mismo al instante.
          </p>
          <div className="flex flex-wrap gap-3">
            {PALETTES.map((p) => (
              <button
                key={p.id}
                onClick={() => elegirPaleta(p.id)}
                className={`rounded-xl border-2 px-4 py-3 text-left transition-all ${
                  paleta === p.id ? 'border-primary shadow-md' : 'border-border hover:border-primary/40'}`}
              >
                <div className="flex gap-1 mb-2">
                  {p.swatch.map((c) => (
                    <span key={c} className="w-6 h-6 rounded-md border border-black/10" style={{ background: c }} />
                  ))}
                </div>
                <span className="text-sm font-semibold">{p.name}</span>
              </button>
            ))}
          </div>
        </section>

        {/* ── Secciones, por grupo ────────────────────────────────── */}
        {GRUPOS.map((g, gi) => (
          <div key={g.page_key} className="mb-10">
            <h2 className="font-bold text-lg">{g.titulo}</h2>
            <p className="text-sm text-muted-foreground mb-4">{g.ayuda}</p>

            <div className="space-y-4">
              {grupos[gi].map((r, idx) => (
                <Seccion
                  key={r.section_key}
                  fila={r}
                  idx={idx}
                  total={grupos[gi].length}
                  grupo={g}
                  onEditar={(cambios) => editar(gi, idx, cambios)}
                  onEditarContenido={(key, valor) => editarContenido(gi, idx, key, valor)}
                  onMover={(delta) => mover(gi, idx, delta)}
                />
              ))}
            </div>
          </div>
        ))}

        {/* ── Barra de acciones ───────────────────────────────────── */}
        <div className="fixed bottom-0 left-0 right-0 bg-background/95 backdrop-blur border-t border-border px-4 py-3 z-50">
          <div className="max-w-5xl mx-auto flex flex-wrap items-center gap-2 justify-end">
            {hayBorrador && (
              <Button variant="ghost" onClick={descartarBorrador} disabled={saving}>
                <Undo2 className="w-4 h-4 mr-1" /> Descartar borrador
              </Button>
            )}
            <a href="#/?preview=1" target="_blank" rel="noreferrer">
              <Button variant="secondary" disabled={saving}>
                <ExternalLink className="w-4 h-4 mr-1" /> Vista previa
              </Button>
            </a>
            <Button variant="secondary" onClick={guardarBorrador} disabled={saving}>
              {saving ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Save className="w-4 h-4 mr-1" />}
              Guardar borrador
            </Button>
            <Button onClick={publicar} disabled={saving}>
              {saving ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Rocket className="w-4 h-4 mr-1" />}
              Publicar
            </Button>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}

/* ── Una sección ─────────────────────────────────────────────────────── */

function Seccion({ fila: r, idx, total, grupo, onEditar, onEditarContenido, onMover }) {
  const programada = r.visible_from || r.visible_until;
  const activaHoy = r.is_visible && dentroDeVentana(r);
  const nota = NOTAS[r.section_key];

  return (
    <section className="rounded-2xl border border-border bg-card overflow-hidden">
      <header className="flex items-center gap-2 px-5 py-3 bg-muted/40 border-b border-border">
        {grupo.ordenable && (
          <span className="text-xs font-mono text-muted-foreground w-6">{idx + 1}</span>
        )}
        <h3 className="font-bold flex-1 flex flex-wrap items-center gap-2">
          {grupo.registry[r.section_key]?.label ?? r.section_key}
          {r.tieneBorrador && (
            <span className="text-xs font-semibold text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full">
              con cambios sin publicar
            </span>
          )}
          {programada && (
            <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
              activaHoy ? 'text-green-800 bg-green-100' : 'text-slate-600 bg-slate-100'}`}>
              {activaHoy ? 'activa hoy' : 'fuera de fechas hoy'}
            </span>
          )}
        </h3>
        {grupo.ordenable && (
          <>
            <Button size="sm" variant="ghost" onClick={() => onMover(-1)} disabled={idx === 0} title="Subir">
              <ArrowUp className="w-4 h-4" />
            </Button>
            <Button size="sm" variant="ghost" onClick={() => onMover(1)} disabled={idx === total - 1} title="Bajar">
              <ArrowDown className="w-4 h-4" />
            </Button>
          </>
        )}
        <Button
          size="sm"
          variant={r.is_visible ? 'ghost' : 'secondary'}
          onClick={() => onEditar({ is_visible: !r.is_visible })}
          title={r.is_visible ? 'Ocultar en la web' : 'Mostrar en la web'}
        >
          {r.is_visible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
        </Button>
      </header>

      <div className={`p-5 space-y-4 ${r.is_visible ? '' : 'opacity-50'}`}>
        {nota && <p className="text-xs text-muted-foreground leading-relaxed">{nota}</p>}

        {!SIN_ESTILO.has(r.section_key) && (
          <div className="grid grid-cols-2 gap-4">
            <label className="block">
              <span className="text-xs font-semibold text-muted-foreground">Fondo</span>
              <select
                className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                value={r.style?.bg ?? 'none'}
                onChange={(e) => onEditar({ style: { ...r.style, bg: e.target.value } })}
              >
                {FONDOS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-muted-foreground">Altura</span>
              <select
                className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                value={r.style?.pad ?? 'md'}
                onChange={(e) => onEditar({ style: { ...r.style, pad: e.target.value } })}
              >
                {ALTURAS.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
              </select>
            </label>
          </div>
        )}

        {/* ── Fechas ───────────────────────────────────────────── */}
        <div className="rounded-xl border border-border bg-muted/20 p-4">
          <div className="flex items-center gap-2 mb-1">
            <CalendarClock className="w-4 h-4 text-muted-foreground" />
            <span className="text-xs font-semibold text-muted-foreground">
              Mostrar solo entre estas fechas
            </span>
          </div>
          <p className="text-xs text-muted-foreground mb-3">
            Déjalas vacías para que se vea siempre. Los dos días cuentan
            completos, en hora de Colombia.
          </p>
          <div className="grid grid-cols-2 gap-4">
            <label className="block">
              <span className="text-xs text-muted-foreground">Desde</span>
              <input
                type="date"
                className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                value={aFechaLocal(r.visible_from)}
                onChange={(e) => onEditar({ visible_from: desdeFecha(e.target.value) })}
              />
            </label>
            <label className="block">
              <span className="text-xs text-muted-foreground">Hasta (incluido)</span>
              <input
                type="date"
                className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                value={aFechaFinLocal(r.visible_until)}
                onChange={(e) => onEditar({ visible_until: hastaFecha(e.target.value) })}
              />
            </label>
          </div>
          {programada && (
            <Button
              size="sm" variant="ghost" className="mt-2"
              onClick={() => onEditar({ visible_from: null, visible_until: null })}
            >
              Quitar las fechas
            </Button>
          )}
        </div>

        {(FIELDS[r.section_key] ?? []).map((f) => (
          <Campo
            key={f.key}
            def={f}
            valor={r.content?.[f.key]}
            onChange={(v) => onEditarContenido(f.key, v)}
          />
        ))}
      </div>
    </section>
  );
}

/* ── Campos ──────────────────────────────────────────────────────────── */

function Campo({ def, valor, onChange }) {
  if (def.type === 'i18n')     return <CampoI18n def={def} valor={valor} onChange={onChange} />;
  if (def.type === 'cards')    return <CampoTarjetas def={def} valor={valor} onChange={onChange} />;
  if (def.type === 'messages') return <CampoMensajes def={def} valor={valor} onChange={onChange} />;
  if (def.type === 'number') {
    return (
      <label className="block">
        <span className="text-xs font-semibold text-muted-foreground">{def.label}</span>
        <input
          type="number" min={1} max={24}
          className="mt-1 w-32 rounded-lg border border-border bg-background px-3 py-2 text-sm"
          value={Number(valor) || 6}
          onChange={(e) => onChange(Number(e.target.value))}
        />
      </label>
    );
  }
  return (
    <label className="block">
      <span className="text-xs font-semibold text-muted-foreground">{def.label}</span>
      <input
        className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
        value={valor ?? ''}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}

/** Campo con pestañas ES / EN y aviso si falta la traducción. */
function CampoI18n({ def, valor, onChange }) {
  const [tab, setTab] = useState('es');
  const v = typeof valor === 'object' && valor ? valor : { es: valor ?? '', en: '' };
  const faltaEn = (v.es ?? '').trim() !== '' && (v.en ?? '').trim() === '';

  return (
    <div>
      <div className="flex items-center gap-2 mb-1">
        <span className="text-xs font-semibold text-muted-foreground">{def.label}</span>
        <div className="flex gap-1">
          {['es', 'en'].map((l) => (
            <button
              key={l}
              onClick={() => setTab(l)}
              className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                tab === l ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}
            >
              {l}
            </button>
          ))}
        </div>
        {faltaEn && (
          <span className="text-[10px] font-semibold text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full">
            falta traducción
          </span>
        )}
      </div>
      <textarea
        rows={2}
        className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm resize-y"
        value={v[tab] ?? ''}
        onChange={(e) => onChange({ ...v, [tab]: e.target.value })}
      />
    </div>
  );
}

/**
 * Lista de mensajes de la cinta, con pestañas de idioma.
 *
 * Añadir y quitar actúa sobre los dos idiomas a la vez, para que el mensaje
 * número 1 sea el mismo en español y en inglés: la página de español oculta
 * ese primero por posición, y si las listas se descuadraran ocultaría un
 * mensaje distinto en cada idioma.
 */
function CampoMensajes({ def, valor, onChange }) {
  const [tab, setTab] = useState('es');
  const v = (valor && typeof valor === 'object' && !Array.isArray(valor)) ? valor : {};
  const es = Array.isArray(v.es) ? v.es : [];
  const en = Array.isArray(v.en) ? v.en : [];
  const lista = tab === 'es' ? es : en;
  const largo = Math.max(es.length, en.length);

  const editarUno = (i, texto) =>
    onChange({ ...v, [tab]: Array.from({ length: largo }, (_, j) => (j === i ? texto : (lista[j] ?? ''))) });

  const añadir = () =>
    onChange({ ...v, es: [...es, ''], en: [...en, ''] });

  const quitar = (i) =>
    onChange({ ...v, es: es.filter((_, j) => j !== i), en: en.filter((_, j) => j !== i) });

  return (
    <div>
      <div className="flex items-center gap-2 mb-2">
        <span className="text-xs font-semibold text-muted-foreground">{def.label}</span>
        <div className="flex gap-1">
          {['es', 'en'].map((l) => (
            <button
              key={l}
              onClick={() => setTab(l)}
              className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                tab === l ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}
            >
              {l}
            </button>
          ))}
        </div>
        <Button size="sm" variant="secondary" className="ml-auto" onClick={añadir}>
          <Plus className="w-3 h-3 mr-1" /> Añadir mensaje
        </Button>
      </div>

      <div className="space-y-2">
        {Array.from({ length: largo }).map((_, i) => (
          <div key={i} className="flex items-center gap-2">
            <span className="text-xs font-mono text-muted-foreground w-4">{i + 1}</span>
            <input
              className="flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm"
              value={lista[i] ?? ''}
              onChange={(e) => editarUno(i, e.target.value)}
              placeholder={tab === 'es' ? 'Mensaje en español' : 'Message in English'}
            />
            <Button size="sm" variant="ghost" onClick={() => quitar(i)} title="Quitar mensaje">
              <Trash2 className="w-4 h-4 text-red-600" />
            </Button>
          </div>
        ))}
        {largo === 0 && (
          <p className="text-xs text-muted-foreground">Sin mensajes. La cinta usará los del código.</p>
        )}
      </div>
    </div>
  );
}

/** Lista de tarjetas de programa: añadir, borrar y editar cada una. */
function CampoTarjetas({ def, valor, onChange }) {
  const items = Array.isArray(valor) ? valor : [];

  const editarItem = (i, key, v) =>
    onChange(items.map((it, j) => (j === i ? { ...it, [key]: v } : it)));

  const añadir = () =>
    onChange([...items, {
      id: `tarjeta-${Date.now()}`, emoji: '✨', route: '/',
      title: { es: 'Nueva tarjeta', en: 'New card' },
      subtitle: { es: '', en: '' }, desc: { es: '', en: '' },
    }]);

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-semibold text-muted-foreground">{def.label}</span>
        <Button size="sm" variant="secondary" onClick={añadir}>
          <Plus className="w-3 h-3 mr-1" /> Añadir tarjeta
        </Button>
      </div>

      <div className="space-y-3">
        {items.map((it, i) => (
          <div key={it.id ?? i} className="rounded-xl border border-border p-4 space-y-3 bg-muted/20">
            <div className="flex items-center gap-2">
              {/* Código manda sobre emoji. No pongas banderas: Windows no las
                  tiene y las parte en dos letras negras sin estilo. */}
              <input
                className="w-16 rounded-lg border border-border bg-background px-2 py-1.5 text-center text-sm font-black uppercase"
                value={it.code ?? ''}
                onChange={(e) => editarItem(i, 'code', e.target.value.toUpperCase().slice(0, 3))}
                placeholder="ES"
                title="Código de idioma (manda sobre el emoji). Máximo 3 letras."
              />
              <input
                className="w-16 rounded-lg border border-border bg-background px-2 py-1.5 text-center text-lg"
                value={it.emoji ?? ''}
                onChange={(e) => editarItem(i, 'emoji', e.target.value)}
                title="Emoji, solo si la tarjeta no lleva código. Nada de banderas: Windows no las dibuja."
              />
              <input
                className="flex-1 rounded-lg border border-border bg-background px-3 py-1.5 text-sm font-mono"
                value={it.route ?? ''}
                onChange={(e) => editarItem(i, 'route', e.target.value)}
                placeholder="/ruta-destino"
              />
              <Button
                size="sm" variant="ghost"
                onClick={() => onChange(items.filter((_, j) => j !== i))}
                title="Quitar tarjeta"
              >
                <Trash2 className="w-4 h-4 text-red-600" />
              </Button>
            </div>
            <CampoI18n def={{ label: 'Título' }}    valor={it.title}    onChange={(v) => editarItem(i, 'title', v)} />
            <CampoI18n def={{ label: 'Subtítulo' }} valor={it.subtitle} onChange={(v) => editarItem(i, 'subtitle', v)} />
            <CampoI18n def={{ label: 'Descripción' }} valor={it.desc}   onChange={(v) => editarItem(i, 'desc', v)} />
          </div>
        ))}
      </div>
    </div>
  );
}
