// @ts-nocheck
import { useEffect, useState } from 'react';

/**
 * Monta el kit de diseño (public/assets) mientras el inicio está en pantalla.
 *
 * Por qué no va en index.html: el kit redefine `html`, `body`, `h1`–`h4`, `a`,
 * `button` e `img` con selectores globales. Cargarlo para todo el sitio
 * repintaría la plataforma del alumno y el panel de admin, que no son
 * escaparate y no se han rediseñado. Así solo vive mientras el inicio existe:
 * al desmontarse, cada `<link>` y cada atributo se retiran y el resto de la web
 * vuelve a ser exactamente lo que era.
 *
 * Los `<link>` se añaden al final de `<head>`, después del CSS de Tailwind, que
 * es lo que hace que el kit gane en igualdad de especificidad.
 */

const CSS = [
  'https://fonts.googleapis.com/css2?family=Baloo+2:wght@500;600;700&family=Nunito:wght@400;600;700&family=DM+Mono:wght@400;500&display=swap',
  '/assets/system.css',
  '/assets/ui/cards.css',
  '/assets/ui/base.css',
  '/assets/ui/window/fragment.css',
  '/assets/ui/doc/fragment.css',
  '/assets/ui/chat/fragment.css',
  '/assets/motion/motion.css',
  '/assets/backgrounds/backgrounds.css',
  '/assets/layout/layout.css',
  '/assets/icons/icon.css',
  '/assets/moments/iris-opens/moment.css',
  '/assets/moments/counter-rolls/moment.css',
  // El último: el CSS propio del inicio gana sobre el del kit.
  '/inicio.css',
];

/** Los módulos del kit se cargan una vez por sesión; no se pueden descargar. */
const JS = [
  '/assets/system.js',
  '/assets/ui/ui.js',
  '/assets/motion/motion.js',
  '/assets/layout/layout.js',
  '/assets/moments/moments.js',
];

/**
 * Tokens de la marca.
 *
 * El reparto automático del kit daba blanco, negro y un gris frío, y el
 * cliente pidió lo contrario: una academia de idiomas, con color y con SU
 * morado llevando la página. Así que la paleta se escribe a mano a partir del
 * morado de BLANG, con un ámbar cálido como segundo color para que la banda
 * oscura y el pie no sean un agujero negro.
 *
 * El fondo se queda en blanco puro a propósito: las ilustraciones de la marca
 * vienen con fondo blanco, y sobre cualquier crema se les vería el recuadro.
 * El calor entra por las bandas de color, no por el papel.
 *
 * Contrastes comprobados: #574a6b sobre blanco 7.8:1 · blanco sobre #6d28d9
 * 7.3:1 · #d6c7f5 sobre #3b1178 8.2:1 · #2a0b55 sobre #ffc95c 10:1.
 */
const TOKENS = `
:root {
  --p-bg: #ffffff; --p-surface: #f3edff; --p-ink: #1a1033; --p-muted: #574a6b;
  --p-accent: #6d28d9; --p-accent-ink: #ffffff; --p-action: #6d28d9; --p-action-ink: #ffffff;
  --p-inv-bg: #3b1178; --p-inv-surface: #4c1d95; --p-inv-ink: #ffffff; --p-inv-muted: #d6c7f5;
  --p-inv-accent: #ffc95c; --p-inv-accent-ink: #2a0b55; --p-inv-action: #ffffff; --p-inv-action-ink: #3b1178;
  /* El segundo color de la casa, para los detalles alegres. */
  --blang-ambar: #ffc95c; --blang-lila: #f3edff; --blang-morado-hondo: #3b1178;
  /* Baloo 2 y Nunito: redondas y cálidas. Instrument Sans se leía como un
     informe médico, no como una academia de idiomas. */
  --font-display: "Baloo 2", system-ui, sans-serif;
  --font-text: "Nunito", system-ui, sans-serif;
  --font-mono: "DM Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  --display-weight: 600;
  --display-tracking: -0.005em;
  --display-tracking-xl: -0.012em;
  --display-stretch: 100%;
  --ly-scale: 1.04;
}
`;

/**
 * Los atributos del sistema. El radio pasa a `round` y los botones a `solid`
 * porque el cliente pidió formas redondas y amables, no el filo sobrio que
 * repartió el kit para una página de software.
 */
const ATTRS = {
  'data-type': 'software',
  'data-radius': 'round',
  'data-buttons': 'solid',
  'data-motion': 'on',
};

let jsCargado = false;

/**
 * Devuelve `true` cuando las hojas de estilo del kit ya están aplicadas.
 *
 * El inicio no pinta nada hasta entonces: si pintara antes, el navegador
 * dibujaría la página sin el sistema de diseño y la recolocaría al llegar el
 * CSS, que es un salto de maquetación de 0,5 y un parpadeo feo. La hoja de
 * Google Fonts no cuenta para la espera —lleva `display=swap` y la fuente
 * entra sola— y hay un tope de 1,2 s para que una red lenta no deje la
 * página en blanco.
 */
export function useTasteKit() {
  const [listo, setListo] = useState(false);

  useEffect(() => {
    const raiz = document.documentElement;
    const puestos = [];
    const propias = CSS.filter((h) => h.startsWith('/'));
    let faltan = propias.length;
    let cerrado = false;
    const listoYa = () => {
      if (cerrado) return;
      cerrado = true;
      setListo(true);
    };
    const uno = () => {
      faltan -= 1;
      if (faltan <= 0) listoYa();
    };

    for (const href of CSS) {
      const l = document.createElement('link');
      l.rel = 'stylesheet';
      l.href = href;
      l.dataset.taste = '1';
      if (href.startsWith('/')) {
        l.addEventListener('load', uno, { once: true });
        l.addEventListener('error', uno, { once: true });
      }
      document.head.appendChild(l);
      puestos.push(l);
    }
    const tope = setTimeout(listoYa, 1200);

    const estilo = document.createElement('style');
    estilo.dataset.taste = '1';
    estilo.textContent = TOKENS;
    document.head.appendChild(estilo);
    puestos.push(estilo);

    const previos = {};
    for (const [k, v] of Object.entries(ATTRS)) {
      previos[k] = raiz.getAttribute(k);
      raiz.setAttribute(k, v);
    }

    // La entrada del héroe y el arranque de los momentos, igual que en el
    // starter del kit: `m-enter` dura lo que la animación, `mo-js` dice que
    // hay JavaScript y `mo-safe` destapa todo pase lo que pase.
    raiz.classList.add('m-enter', 'mo-js');
    const t1 = setTimeout(() => raiz.classList.add('m-enter-done'), 700);
    const t2 = setTimeout(() => raiz.classList.add('mo-safe'), 2500);

    if (!jsCargado) {
      jsCargado = true;
      for (const src of JS) {
        const s = document.createElement('script');
        s.type = 'module';
        s.src = src;
        document.body.appendChild(s);
      }
    }

    return () => {
      clearTimeout(tope);
      clearTimeout(t1);
      clearTimeout(t2);
      for (const el of puestos) el.remove();
      for (const [k, v] of Object.entries(previos)) {
        if (v === null) raiz.removeAttribute(k);
        else raiz.setAttribute(k, v);
      }
      raiz.classList.remove('m-enter', 'm-enter-done', 'mo-js', 'mo-safe');
    };
  }, []);

  return listo;
}
