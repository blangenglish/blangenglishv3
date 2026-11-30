/**
 * Mensajes de la cinta del header, editables desde el panel.
 *
 * Viven en `page_sections` con `page_key = 'global'`, igual que las secciones
 * de la home, para reutilizar lo que ya existe: borrador, publicación y —lo
 * que interesa aquí— la ventana de fechas. Así hay dos juegos de mensajes:
 *
 *   topbar          → los de siempre, sin fechas
 *   topbar_navidad  → los navideños, con ventana del 1 dic al 6 ene
 *
 * Cuando los dos están activos manda el de `sort_order` más alto, así que en
 * diciembre se ven los navideños y el 7 de enero vuelven los normales solos.
 * Para añadir otra temporada basta con crear otra fila en el panel.
 *
 * Convención que hay que respetar al editar: **el primer mensaje es el del
 * descuento de primer mes**, que es exclusivo del curso de inglés y por eso se
 * oculta en la página de español. Se filtra por posición y no por texto para
 * que funcione igual en los dos idiomas.
 */
import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  usePageSections,
  NAVIDAD_DESDE,
  NAVIDAD_HASTA,
} from '@/lib/pageSections';
import type { Lang, PageSection } from '@/lib/pageSections';

/** Los mismos textos que estaban en translations.ts, palabra por palabra. */
export const TOPBAR_DEFAULTS: PageSection[] = [
  {
    page_key: 'global',
    section_key: 'topbar',
    sort_order: 1,
    is_visible: true,
    style: {},
    content: {
      messages: {
        es: [
          'Aprovecha el 25% en tu primer mes',
          'Speak up and Stand out with Blang',
          'Aprende otro idioma hoy',
          'Metodología progresiva',
        ],
        en: [
          'Get 25% off your first month',
          'Speak up and Stand out with Blang',
          'Learn another language today',
          'Progressive methodology',
        ],
      },
    },
  },
  {
    page_key: 'global',
    section_key: 'topbar_navidad',
    sort_order: 2,
    is_visible: true,
    style: {},
    visible_from: NAVIDAD_DESDE,
    visible_until: NAVIDAD_HASTA,
    content: {
      messages: {
        es: [
          '🎁 Regálate el 25% en tu primer mes',
          '🎄 ¡Felices fiestas desde BLANG!',
          '✨ Empieza el año hablando otro idioma',
          '🔔 Cupos abiertos para enero',
        ],
        en: [
          '🎁 Treat yourself: 25% off your first month',
          '🎄 Happy holidays from BLANG!',
          '✨ Start the year speaking another language',
          '🔔 January spots now open',
        ],
      },
    },
  },
];

/** Cómo se llama cada juego de mensajes en el panel. */
export const TOPBAR_REGISTRY = {
  topbar: { label: 'Cinta del encabezado — mensajes de siempre' },
  topbar_navidad: { label: 'Cinta del encabezado — versión navideña' },
} as const;

function leerMensajes(section: PageSection | undefined, lang: Lang): string[] {
  const m = section?.content?.messages as Record<string, unknown> | undefined;
  const lista = m?.[lang] ?? m?.es ?? m?.en;
  if (!Array.isArray(lista)) return [];
  return lista.map((x) => String(x ?? '').trim()).filter(Boolean);
}

/**
 * Devuelve los mensajes a mostrar hoy, en el idioma pedido.
 *
 * `ocultarPrimero` sirve para la página de español, donde el mensaje del
 * descuento no aplica. Si la base falla o se queda sin textos, caen los del
 * código, así que la cinta nunca aparece vacía.
 *
 * La referencia del arreglo se mantiene estable mientras los textos no
 * cambien: `TopMessageBar` reinicia su recorrido cada vez que cambia, y sin
 * esto la cinta daría un salto en cada render del Layout.
 */
export function useTopBarMessages(lang: Lang, ocultarPrimero: boolean): string[] {
  // Con `?preview=1` la cinta también muestra el borrador, para que el admin
  // pueda revisar sus mensajes antes de publicarlos. No hace falta comprobar
  // aquí quién mira: los borradores se piden por la edge function, que exige
  // ser admin, y a cualquier otro la petición le falla y se queda con los
  // textos del código.
  const [params] = useSearchParams();
  const preview = params.get('preview') === '1';
  const { sections } = usePageSections('global', TOPBAR_DEFAULTS, { preview });

  // La última variante activa manda: la navideña tiene sort_order mayor, así
  // que en diciembre tapa a la normal sin que nadie apague nada.
  const activa = useMemo(
    () => [...sections].reverse().find((s) => s.section_key.startsWith('topbar')),
    [sections],
  );

  const crudos = leerMensajes(activa, lang);
  const base = crudos.length
    ? crudos
    : leerMensajes(TOPBAR_DEFAULTS[0], lang);
  const finales = ocultarPrimero ? base.slice(1) : base;

  const huella = finales.join('\u0001');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => finales, [huella]);
}
