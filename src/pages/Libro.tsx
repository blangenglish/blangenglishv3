// @ts-nocheck
import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ROUTE_PATHS } from '@/lib/index';
import { useLanguage } from '@/lib/language';

/**
 * El libro.
 *
 * Toda la parte pública de BLANG en un solo sitio: una tapa, unos
 * marcapáginas y una doble hoja que cambia al pulsarlos. Nadie tiene que
 * saltar de una página a otra para entender qué se vende.
 *
 * Por qué no usa el kit de `public/assets`: el kit está hecho para páginas
 * que se leen bajando, con una sección por pantalla, y redefine `h1`–`h4`,
 * `a` y `button` con selectores globales. El libro contradice esa forma por
 * diseño, así que trae su propio CSS (`/libro.css`) y nada más. Lo único que
 * comparten es la tipografía.
 *
 * El panel del alumno y el de admin se quedan fuera a propósito: son
 * herramientas, no escaparate, y meterlos entre marcapáginas los empeoraría.
 */

/** La tipografía de la casa y el CSS del libro, cargados una sola vez. */
const HOJAS_CSS = [
  'https://fonts.googleapis.com/css2?family=Baloo+2:wght@500;600;700&family=Nunito:wght@400;600;700&display=swap',
  '/libro.css',
];

function useLibroCss() {
  const [listo, setListo] = useState(false);
  useEffect(() => {
    let vivo = true;
    let pendientes = HOJAS_CSS.length;
    const rendirse = setTimeout(() => vivo && setListo(true), 1500);
    const puestos = HOJAS_CSS.map((href) => {
      const ya = document.querySelector(`link[data-libro="${href}"]`);
      if (ya) { pendientes -= 1; return null; }
      const l = document.createElement('link');
      l.rel = 'stylesheet';
      l.href = href;
      l.dataset.libro = href;
      const hecho = () => {
        pendientes -= 1;
        if (pendientes <= 0 && vivo) { clearTimeout(rendirse); setListo(true); }
      };
      l.addEventListener('load', hecho);
      l.addEventListener('error', hecho);
      document.head.appendChild(l);
      return l;
    });
    if (pendientes <= 0) { clearTimeout(rendirse); setListo(true); }
    return () => {
      vivo = false;
      clearTimeout(rendirse);
      puestos.forEach((l) => l?.remove());
    };
  }, []);
  return listo;
}

/** Devuelve el texto en el idioma activo. */
const t = (par, lang) => (lang === 'en' ? par[1] : par[0]);

/* ── Los iconos de los marcapáginas ──────────────────────────────────────
   Dibujados a mano y no emoji: Windows parte los emoji de bandera en dos
   letras negras, y los demás cambian de forma en cada sistema. */

const trazo = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.9, strokeLinecap: 'round', strokeLinejoin: 'round' };

const Casa = () => (
  <svg className="sep__icono" viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true">
    <path {...trazo} d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z" />
  </svg>
);
const Barras = () => (
  <svg className="sep__icono" viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true">
    <path {...trazo} d="M5 20v-6m7 6V8m7 12V4" />
  </svg>
);
const Birrete = () => (
  <svg className="sep__icono" viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true">
    <path {...trazo} d="M2.5 9 12 4.5 21.5 9 12 13.5z" />
    <path {...trazo} d="M6.5 11v5c0 1.4 2.5 2.5 5.5 2.5s5.5-1.1 5.5-2.5v-5" />
  </svg>
);
const Capas = () => (
  <svg className="sep__icono" viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true">
    <path {...trazo} d="M12 3.5 21 8l-9 4.5L3 8z" />
    <path {...trazo} d="M3.5 12.5 12 16.8l8.5-4.3M3.5 16.5 12 20.8l8.5-4.3" />
  </svg>
);
const Pregunta = () => (
  <svg className="sep__icono" viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true">
    <circle {...trazo} cx="12" cy="12" r="8.5" />
    <path {...trazo} d="M9.6 9.4a2.5 2.5 0 1 1 3.2 2.9c-.5.2-.8.7-.8 1.2v.4" />
    <path {...trazo} d="M12 17.1h.01" />
  </svg>
);

/* ── Los separadores ─────────────────────────────────────────────────── */

const SEPARADORES = [
  { id: 'inicio', ruta: '/', icono: Casa, nombre: ['Inicio', 'Home'] },
  { id: 'nivel', ruta: '/tu-nivel', icono: Barras, nombre: ['Conoce tu nivel de inglés', 'Find your English level'] },
  { id: 'metodo', ruta: '/metodologia', icono: Birrete, nombre: ['Nuestra metodología', 'Our method'] },
  { id: 'planes', ruta: '/planes', icono: Capas, nombre: ['Planes', 'Plans'] },
  { id: 'preguntas', ruta: '/preguntas', icono: Pregunta, nombre: ['Preguntas', 'Questions'] },
];

/* ── Inicio ──────────────────────────────────────────────────────────── */

function InicioIzquierda({ lang, aPlanes }) {
  return (
    <>
      <p className="aviso">
        <span className="aviso__icono" aria-hidden="true">★</span>
        {t(['25% de descuento en tu primer mes', '25% off your first month'], lang)}
      </p>

      <h2>
        {t(['Bienvenido/a / ', 'Welcome / '], lang)}
        <em className="trazo">{t(['Welcome', 'Bienvenido/a'], lang)}</em>
      </h2>
      <p className="hoja__lema">
        {t(['Aprende un nuevo idioma desde ya', 'Start a new language today'], lang)}
      </p>

      <div className="temporada">
        <h3>{t(['¡Felices fiestas desde BLANG!', 'Happy holidays from BLANG!'], lang)}</h3>
        <p>
          {t(['Empieza el año hablando otro idioma: ', 'Start the year speaking another language: '], lang)}
          <mark>{t(['25% de descuento', '25% off'], lang)}</mark>
          {t([' en tu primer mes.', ' your first month.'], lang)}
        </p>
        <button type="button" className="bt bt--lleno" onClick={aPlanes}>
          {t(['Ver precios', 'See pricing'], lang)}
          <span aria-hidden="true">›</span>
        </button>
      </div>

      <p className="firma">
        <b>BLANG Academy</b>
        <span>Speak Up and Stand Out with BLANG</span>
      </p>

      <img
        className="personaje"
        src="/ilustraciones/cierre.webp"
        width="820"
        height="820"
        alt={t([
          'El profesor de BLANG abriendo una puerta e invitando a pasar',
          'The BLANG teacher opening a door and waving you in',
        ], lang)}
      />
    </>
  );
}

function InicioDerecha({ lang, aPlanes }) {
  return (
    <>
      <h2><span className="chispas">{t(['Elige el programa que mejor se adapte a ti', 'Pick the programme that fits you best'], lang)}</span></h2>

      <article className="programa">
        <img
          className="programa__dibujo"
          src="/ilustraciones/clases.webp"
          width="820"
          height="820"
          alt={t([
            'El profesor de BLANG dando una clase de español por videollamada',
            'The BLANG teacher giving a Spanish class over video',
          ], lang)}
        />
        <div className="programa__filete" aria-hidden="true" />
        <div className="programa__texto">
          <h3>{t(['Español para extranjeros', 'Spanish for foreigners'], lang)}</h3>
          <p className="programa__sub">Spanish for Foreigners</p>
          <p>
            {t([
              'Aprende español bajo inmersión: primero comprender —leer y escuchar—, después producir: hablar y escribir.',
              'Learn Spanish by immersion: comprehension first — reading and listening — then production: speaking and writing.',
            ], lang)}
          </p>
          <button type="button" className="bt bt--linea" onClick={aPlanes}>
            {t(['Conoce precios', 'See pricing'], lang)}
            <span aria-hidden="true">›</span>
          </button>
        </div>
      </article>

      <article className="programa">
        <img
          className="programa__dibujo"
          src="/ilustraciones/niveles.webp"
          width="820"
          height="820"
          alt={t([
            'El profesor de BLANG subiendo los escalones A1, A2, B1, B2 y C1',
            'The BLANG teacher climbing the A1, A2, B1, B2 and C1 steps',
          ], lang)}
        />
        <div className="programa__filete" aria-hidden="true" />
        <div className="programa__texto">
          <h3>{t(['Inglés para hispanohablantes', 'English for Spanish speakers'], lang)}</h3>
          <p className="programa__sub">{t(['Niños, jóvenes y adultos', 'Kids, teens and adults'], lang)}</p>
          <p>
            {t([
              'Tres módulos según la edad, cada uno con su propio ritmo y contenidos. Entra y elige el que te corresponde.',
              'Three modules by age, each with its own pace and content. Come in and pick yours.',
            ], lang)}
          </p>
          <button type="button" className="bt bt--linea" onClick={aPlanes}>
            {t(['Conoce precios', 'See pricing'], lang)}
            <span aria-hidden="true">›</span>
          </button>
        </div>
      </article>
    </>
  );
}

/** Lo que todavía no se ha mudado al libro. */
function PorLlegar({ lang, nombre }) {
  return (
    <p className="hoja__lema">
      {t([`Aquí va «${nombre}». Esta hoja se está escribiendo.`,
        `“${nombre}” goes here. This page is being written.`], lang)}
    </p>
  );
}

/* ── El libro ────────────────────────────────────────────────────────── */

export default function Libro({ onOpenAuth }) {
  const listo = useLibroCss();
  const { lang } = useLanguage();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const activo = SEPARADORES.find((s) => s.ruta === pathname) ?? SEPARADORES[0];

  /** En el teléfono solo cabe una hoja: 0 la izquierda, 1 la derecha. */
  const [hoja, setHoja] = useState(0);
  const primeraVez = useRef(true);
  useEffect(() => {
    // Al cambiar de separador se abre siempre por la hoja izquierda, como
    // cuando pasas a un capítulo nuevo: empiezas por el principio.
    if (primeraVez.current) { primeraVez.current = false; return; }
    setHoja(0);
  }, [activo.id]);

  const aPlanes = () => navigate('/planes');

  const hojas = {
    inicio: [
      <InicioIzquierda key="i" lang={lang} aPlanes={aPlanes} />,
      <InicioDerecha key="d" lang={lang} aPlanes={aPlanes} />,
    ],
    nivel: [
      <PorLlegar key="i" lang={lang} nombre="La escalera A1 → C1" />,
      <PorLlegar key="d" lang={lang} nombre="El test de nivel" />,
    ],
    metodo: [
      <PorLlegar key="i" lang={lang} nombre="Los cinco pasos de una unidad" />,
      <PorLlegar key="d" lang={lang} nombre="La plataforma por dentro" />,
    ],
    planes: [
      <PorLlegar key="i" lang={lang} nombre="El plan mensual" />,
      <PorLlegar key="d" lang={lang} nombre="Las clases con profesor" />,
    ],
    preguntas: [
      <PorLlegar key="i" lang={lang} nombre="Las preguntas" />,
      <PorLlegar key="d" lang={lang} nombre="Escríbenos" />,
    ],
  }[activo.id];

  return (
    <div className="libro" data-listo={listo ? '1' : '0'} style={listo ? undefined : { visibility: 'hidden' }}>
      <div className="libro__tapa">
        <div className="libro__hojas">
          <div className="libro__cabecera">
            <a
              className="libro__logo"
              href="#/"
              onClick={(e) => { e.preventDefault(); navigate(ROUTE_PATHS.HOME); }}
            >
              <img src="/marca/blang.webp" width="329" height="160" alt="BLANG English Academy" />
            </a>

            <nav className="libro__seps" aria-label={t(['Secciones del libro', 'Book sections'], lang)}>
              {SEPARADORES.map(({ id, ruta, icono: Icono, nombre }) => (
                <button
                  key={id}
                  type="button"
                  className="sep"
                  aria-current={id === activo.id ? 'page' : undefined}
                  onClick={() => navigate(ruta)}
                >
                  <Icono />
                  {t(nombre, lang)}
                </button>
              ))}
            </nav>

            <div className="libro__acceso">
              <button type="button" className="bt bt--lleno" onClick={() => onOpenAuth?.('register')}>
                {t(['Crear mi cuenta', 'Create my account'], lang)}
              </button>
            </div>
          </div>

          <div className="libro__doble">
            <section className="hoja" data-fuera={hoja === 0 ? 'no' : 'si'}>{hojas[0]}</section>
            <div className="libro__lomo" aria-hidden="true" />
            <section className="hoja" data-fuera={hoja === 1 ? 'no' : 'si'}>{hojas[1]}</section>
          </div>

          <div className="libro__pie">
            <button
              type="button"
              className="paso"
              onClick={() => setHoja(0)}
              disabled={hoja === 0}
              aria-label={t(['Hoja anterior', 'Previous page'], lang)}
            >‹</button>
            <span className="libro__cuenta">
              {t([`${hoja + 1} de 2`, `${hoja + 1} of 2`], lang)}
            </span>
            <button
              type="button"
              className="paso"
              onClick={() => setHoja(1)}
              disabled={hoja === 1}
              aria-label={t(['Hoja siguiente', 'Next page'], lang)}
            >›</button>
          </div>
        </div>
      </div>
    </div>
  );
}
