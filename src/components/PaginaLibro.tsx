// @ts-nocheck
import type { ReactNode } from 'react';

/**
 * El marco de libro de las páginas sueltas (/ingles, /espanol, /nivel-ingles y
 * los tres programas): misma tapa morada y misma hoja blanca que el libro del
 * inicio, para que pasar de una a otra no se sienta como cambiar de web.
 *
 * Solo pone el marco. Los colores, la letra y las esquinas salen de los
 * tokens `--libro-*` de src/index.css, que son los mismos que usa
 * public/libro.css: el diseño vive en un único sitio.
 *
 * Va dentro de <Layout>, así que la cabecera y el pie no cambian.
 */
export default function PaginaLibro({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`pagina-libro ${className}`.trim()}>
      <div className="pagina-libro__tapa">
        <div className="pagina-libro__hoja">{children}</div>
      </div>
    </div>
  );
}
