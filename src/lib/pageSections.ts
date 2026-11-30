/**
 * Secciones editables de las páginas públicas.
 *
 * Patrón deliberado, el mismo que ya usa Mundo Real: **el código manda por
 * defecto y la base manda si hay fila**. Si la tabla está vacía, si la consulta
 * falla o si a una fila le falta un campo, la página se pinta igual que antes
 * usando los valores por defecto del registro. La web nunca se queda en blanco
 * por un problema de datos.
 */
import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { adminSelect } from '@/lib/adminWrite';

export type Lang = 'es' | 'en';

/**
 * Temporada navideña: del 1 de diciembre al 6 de enero (Reyes) incluidos, en
 * hora de Colombia. El corte de arriba es exclusivo, así que el 7 de enero a
 * las 00:00 ya está apagado.
 *
 * Vive en el código además de en la base para que el respaldo sea una copia
 * fiel de lo sembrado: si la consulta falla un 24 de diciembre la web se sigue
 * viendo navideña, y si falla en marzo no aparece nada fuera de sitio. Las
 * fechas reales las manda la base y se editan en el panel.
 */
export const NAVIDAD_DESDE = '2026-12-01T00:00:00-05:00';
export const NAVIDAD_HASTA = '2027-01-07T00:00:00-05:00';

/** Texto bilingüe tal como se guarda en el jsonb. */
export type Localized = { es?: string; en?: string };

export interface SectionStyle {
  /** Fondo de la sección. Mapea a las utilidades de index.css. */
  bg?: 'none' | 'tint' | 'brand' | 'ink' | 'festive';
  /** Altura vertical. */
  pad?: 'sm' | 'md' | 'lg';
}

export interface PageSection {
  id?: string;
  page_key: string;
  section_key: string;
  sort_order: number;
  is_visible: boolean;
  content: Record<string, unknown>;
  style: SectionStyle;
  /** Ventana de fechas. ISO con zona, o null para «sin límite». */
  visible_from?: string | null;
  visible_until?: string | null;
}

/**
 * ¿Toca mostrar esta sección hoy?
 *
 * Las fechas se guardan como timestamptz, así que la comparación ya es
 * absoluta: una ventana que empieza el 1 de diciembre a medianoche de Colombia
 * se enciende en ese instante para todo el mundo, no a medianoche de cada
 * visitante. `null` significa «sin límite» por ese lado.
 */
export function dentroDeVentana(
  s: Pick<PageSection, 'visible_from' | 'visible_until'>,
  ahora: number = Date.now(),
): boolean {
  const desde = s.visible_from ? Date.parse(s.visible_from) : NaN;
  const hasta = s.visible_until ? Date.parse(s.visible_until) : NaN;
  // Una fecha ilegible no debe esconder la sección: se ignora.
  if (!Number.isNaN(desde) && ahora < desde) return false;
  if (!Number.isNaN(hasta) && ahora >= hasta) return false;
  return true;
}

/** Resuelve un campo bilingüe con caída a español y luego a cadena vacía. */
export function tx(node: unknown, lang: Lang): string {
  if (typeof node === 'string') return node;
  if (node && typeof node === 'object') {
    const n = node as Localized;
    return n[lang] ?? n.es ?? n.en ?? '';
  }
  return '';
}

/** Clase de fondo para una sección. */
export function bgClass(style: SectionStyle | undefined): string {
  switch (style?.bg) {
    case 'brand':   return 'surface-brand';
    case 'tint':    return 'surface-tint';
    case 'ink':     return 'surface-ink';
    case 'festive': return 'surface-festive';
    default:        return '';
  }
}

/** ¿Lleva fondo oscuro? Decide si el texto va en blanco. */
export function esFondoOscuro(style: SectionStyle | undefined): boolean {
  return style?.bg === 'brand' || style?.bg === 'ink' || style?.bg === 'festive';
}

/** Clase de altura para una sección. */
export function padClass(style: SectionStyle | undefined): string {
  switch (style?.pad) {
    case 'sm': return 'section-pad-sm';
    case 'lg': return 'section-pad-lg';
    default:   return 'section-pad-md';
  }
}

interface Options {
  /** En vista previa se leen los borradores, y hace falta ser admin. */
  preview?: boolean;
}

export interface UsePageSections {
  sections: PageSection[];
  loading: boolean;
  /** true si lo que se está pintando viene del código, no de la base. */
  usingDefaults: boolean;
  reload: () => void;
}

/**
 * Caché en memoria por página, con caducidad corta.
 *
 * Hace falta porque la cinta del header vive en Layout y Layout se vuelve a
 * montar en cada cambio de ruta: sin esto, navegar por la web dispararía una
 * consulta por página visitada. Con la caché se pide una vez y las siguientes
 * navegaciones pintan al instante, sin parpadeo. Se vacía al publicar.
 */
const CACHE = new Map<string, { rows: PageSection[] | null; t: number }>();
const CACHE_TTL_MS = 5 * 60 * 1000;

/** Olvida lo cacheado. Se llama al publicar desde el panel. */
export function invalidatePageSections(): void {
  CACHE.clear();
}

/**
 * Lo cacheado y aún fresco, o null. La vista previa nunca lee de caché: el
 * admin tiene que ver lo que acaba de guardar, no lo de hace un minuto.
 */
function leerCache(pageKey: string, preview: boolean) {
  if (preview) return null;
  const hit = CACHE.get(pageKey);
  if (!hit || Date.now() - hit.t >= CACHE_TTL_MS) return null;
  return hit;
}

/**
 * Trae las secciones de una página ya ordenadas y filtradas por visibilidad.
 * `defaults` es la lista del código y se usa como respaldo y como relleno.
 */
export function usePageSections(
  pageKey: string,
  defaults: PageSection[],
  options: Options = {},
): UsePageSections {
  const { preview = false } = options;
  const cached = leerCache(pageKey, preview);
  const [rows, setRows] = useState<PageSection[] | null>(cached ? cached.rows : null);
  const [loading, setLoading] = useState(cached === null);

  const load = useCallback(async () => {
    const hit = leerCache(pageKey, preview);
    if (hit) {
      setRows(hit.rows);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      if (preview) {
        // Los borradores no son legibles con la clave pública: se piden por la
        // edge function, que valida que quien mira es admin.
        const data = await adminSelect('page_sections', {
          filters: { page_key: pageKey },
          order: { column: 'sort_order', ascending: true },
        });
        const mapped = (data ?? []).map((r: Record<string, unknown>) => ({
          page_key: r.page_key as string,
          section_key: r.section_key as string,
          sort_order: (r.draft_sort_order ?? r.sort_order) as number,
          is_visible: (r.draft_is_visible ?? r.is_visible) as boolean,
          content: (r.draft_content ?? r.content ?? {}) as Record<string, unknown>,
          style: (r.draft_style ?? r.style ?? {}) as SectionStyle,
          visible_from: (r.draft_visible_from ?? r.visible_from ?? null) as string | null,
          visible_until: (r.draft_visible_until ?? r.visible_until ?? null) as string | null,
        }));
        setRows(mapped.length ? mapped : null); // la vista previa no se cachea
      } else {
        const { data, error } = await supabase
          .from('page_sections')
          .select('page_key, section_key, sort_order, is_visible, content, style, visible_from, visible_until')
          .eq('page_key', pageKey)
          .order('sort_order', { ascending: true });
        if (error) throw error;
        const filas = data?.length ? (data as PageSection[]) : null;
        CACHE.set(pageKey, { rows: filas, t: Date.now() });
        setRows(filas);
      }
    } catch {
      setRows(null); // nos quedamos con los valores del código
    } finally {
      setLoading(false);
    }
  }, [pageKey, preview]);

  useEffect(() => { void load(); }, [load]);

  const usingDefaults = rows === null;
  const source = rows ?? defaults;

  // Una sección nueva en el código que todavía no tenga fila se añade al final,
  // para que al desplegarla no quede invisible hasta que alguien siembre la BD.
  const known = new Set(source.map((s) => s.section_key));
  const faltantes = defaults.filter((d) => !known.has(d.section_key));

  // En vista previa se ignora la ventana de fechas a propósito: así el admin
  // puede ver hoy cómo quedará la sección de diciembre antes de que llegue.
  const sections = [...source, ...faltantes]
    .filter((s) => s.is_visible && (preview || dentroDeVentana(s)))
    .sort((a, b) => a.sort_order - b.sort_order);

  return { sections, loading, usingDefaults, reload: load };
}

/**
 * Mezcla el contenido de la base con el del código, campo a campo. Así una
 * fila a medio rellenar sigue pintando bien: lo que falte lo pone el código.
 */
export function withDefaults<T extends Record<string, unknown>>(
  content: Record<string, unknown> | undefined,
  defaults: T,
): T {
  if (!content) return defaults;
  const out = { ...defaults } as Record<string, unknown>;
  for (const [k, v] of Object.entries(content)) {
    if (v !== null && v !== undefined && v !== '') out[k] = v;
  }
  return out as T;
}
