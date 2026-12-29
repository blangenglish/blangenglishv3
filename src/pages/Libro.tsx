// @ts-nocheck
import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ROUTE_PATHS } from '@/lib/index';
import { useLanguage } from '@/lib/language';
import { AUTOESTUDIO_PRECIOS_BASE, PRECIOS, PRIMER_MES_FACTOR, SPEAKOLOGY_FEE, formatCOP, formatUSD } from '@/lib/precios';
import { openWhatsApp } from '@/lib/whatsapp';
import LevelQuiz from '@/components/LevelQuiz';

/**
 * El libro.
 *
 * Toda la parte pública de BLANG en un solo sitio: una tapa, unos
 * marcapáginas y una doble hoja que cambia al pulsarlos. Nadie tiene que
 * saltar de una página a otra para entender qué se vende.
 *
 * Cada cosa se dice una sola vez. Antes los cinco pasos del método estaban en
 * tres páginas distintas, los niveles en dos y las preguntas en tres; ahora
 * cada una tiene su hoja y ya.
 *
 * Por qué no usa el kit de `public/assets`: el kit está hecho para páginas
 * que se leen bajando, con una sección por pantalla, y redefine `h1`–`h4`,
 * `a` y `button` con selectores globales. El libro contradice esa forma por
 * diseño, así que trae su propio CSS (`/libro.css`) y nada más. Lo único que
 * comparten es la tipografía.
 *
 * Lo que se abre encima y no dentro: entrar, crear la cuenta y el test de
 * nivel. Son ventanas; al cerrarlas vuelves a la misma hoja.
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

/* Las cifras salen del código, nunca de la cabeza: `precios.ts` manda. */
const MENSUAL = AUTOESTUDIO_PRECIOS_BASE.mensual;
const TRIMESTRAL = AUTOESTUDIO_PRECIOS_BASE.trimestral;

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

const IconoLibro = () => (
  <svg className="sep__icono" viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true">
    <path {...trazo} d="M12 6.5C10.3 5.2 7.9 4.6 4.5 4.8v12.6c3.4-.2 5.8.4 7.5 1.7 1.7-1.3 4.1-1.9 7.5-1.7V4.8c-3.4-.2-5.8.4-7.5 1.7zM12 6.5v12.6" />
  </svg>
);

/* ── Los separadores ─────────────────────────────────────────────────── */

const SEPARADORES = [
  { id: 'inicio', ruta: '/', icono: Casa, nombre: ['Inicio', 'Home'] },
  { id: 'nivel', ruta: '/tu-nivel', icono: Barras, nombre: ['Tu nivel', 'Your level'] },
  { id: 'metodo', ruta: '/metodologia', icono: Birrete, nombre: ['Metodología', 'Method'] },
  { id: 'planes', ruta: '/planes', icono: Capas, nombre: ['Planes', 'Plans'] },
  { id: 'preguntas', ruta: '/preguntas', icono: Pregunta, nombre: ['Preguntas', 'Questions'] },
];

/* ── Inicio ──────────────────────────────────────────────────────────── */

function InicioIzquierda({ lang, aPlanes }) {
  const video = useRef(null);
  // Con «reducir movimiento» el saludo se queda quieto en su primer fotograma.
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) video.current?.pause();
  }, []);
  return (
    <>
      {/* Tres piezas en una sola rejilla: el saludo, el personaje y lo que se
          dice. En el teléfono el personaje va al lado del saludo (arriba, donde
          se ve); en pantalla grande se queda abajo a la izquierda y crece hasta
          llenar la hoja. El 25% se dice una vez, dentro de la tarjeta: antes
          había una pastilla ancha y una tarjeta que decían lo mismo. */}
      <div className="bienvenida">
        <div className="bienvenida__saludo">
          <h2>
            {t(['Bienvenido/a / ', 'Welcome / '], lang)}
            <em className="trazo">{t(['Welcome', 'Bienvenido/a'], lang)}</em>
          </h2>
          <p className="hoja__lema">
            {t(['Aprende un nuevo idioma desde ya', 'Start a new language today'], lang)}
          </p>
        </div>

        <div className="temporada">
          <p className="temporada__sello">
            <span aria-hidden="true">★</span>
            {t(['25% de descuento en tu primer mes', '25% off your first month'], lang)}
          </p>
          <h3>{t(['¡Felices fiestas desde BLANG!', 'Happy holidays from BLANG!'], lang)}</h3>
          <p>{t(['Empieza el año hablando otro idioma.', 'Start the year speaking another language.'], lang)}</p>
          <button type="button" className="bt bt--lleno" onClick={aPlanes}>
            {t(['Ver precios', 'See pricing'], lang)}
            <span aria-hidden="true">›</span>
          </button>
        </div>

        {/* El personaje y el lema juntos: en escritorio van pegados, en el
            teléfono el contenedor desaparece y cada pieza ocupa su sitio. */}
        <div className="bienvenida__pie">
          <video
            ref={video}
            className="personaje"
            src="/ilustraciones/saludo.mp4"
            poster="/ilustraciones/saludo-poster.webp"
            width="480"
            height="572"
            autoPlay
            loop
            muted
            playsInline
            disablePictureInPicture
            role="img"
            aria-label={t([
              'El profesor de BLANG saludando con la mano',
              'The BLANG teacher waving hello',
            ], lang)}
          />
          <p className="firma">
            <b>BLANG Academy</b>
            <span>Speak Up and Stand Out with BLANG</span>
          </p>
        </div>
      </div>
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
          src="/ilustraciones/espanol.webp"
          width="820"
          height="820"
          alt={t([
            'El profesor de BLANG con las banderas de Colombia, México, España y Argentina',
            'The BLANG teacher with the flags of Colombia, Mexico, Spain and Argentina',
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
          src="/ilustraciones/ingles.webp"
          width="820"
          height="820"
          alt={t([
            'El profesor de BLANG con las banderas de Estados Unidos, Reino Unido, Canadá y Australia',
            'The BLANG teacher with the flags of the United States, the United Kingdom, Canada and Australia',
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

      <p className="repaso">
        {t(['¿Solo quieres repasar un tema?', 'Just want to review a topic?'], lang)}{' '}
        <a href="/ingles-gratis/">{t(['Explora Inglés gratis', 'Explore Free English'], lang)}</a>
      </p>
    </>
  );
}

/* ── Conoce tu nivel ─────────────────────────────────────────────────── */

function NivelIzquierda({ lang }) {
  const peldanos = [
    ['A1', t(['Empiezas por el alfabeto. Te presentas, dices dónde vives y a qué te dedicas.',
      'You start at the alphabet. You introduce yourself, say where you live and what you do.'], lang)],
    ['A2', t(['Cuentas tu día, pides en un sitio y hablas de lo que hiciste ayer.',
      'You tell your day, order somewhere and talk about yesterday.'], lang)],
    ['B1', t(['Te defiendes solo en un viaje y explicas por qué piensas lo que piensas.',
      'You manage a trip on your own and explain why you think what you think.'], lang)],
    ['B2', t(['Discutes un tema con detalle y sigues una serie sin subtítulos.',
      'You argue a point in detail and follow a series without subtitles.'], lang)],
    ['C1', t(['Hablas sin ir pensando en la gramática: trabajo, estudio, lo que salga.',
      'You speak without thinking about grammar: work, study, whatever comes up.'], lang)],
  ];

  return (
    <>
      <h2>{t(['Del ', 'From '], lang)}<em className="trazo">A1</em>{t([' al C1', ' to C1'], lang)}</h2>
      <p className="hoja__lema">
        {t(['Cinco cursos, uno detrás de otro. Esto es lo que sabes hacer al terminar cada uno.',
          'Five courses, one after another. This is what you can do at the end of each.'], lang)}
      </p>

      <ol className="peldanos">
        {peldanos.map(([nivel, texto]) => (
          <li className="peldano" key={nivel}>
            <span className="peldano__chapa">{nivel}</span>
            <span>{texto}</span>
          </li>
        ))}
      </ol>

      <dl className="cifras">
        <div><dt>14</dt><dd>{t(['unidades solo en el curso A1', 'units in the A1 course alone'], lang)}</dd></div>
        <div><dt>132</dt><dd>{t(['temas en Inglés para el Mundo Real', 'topics in English for the Real World'], lang)}</dd></div>
      </dl>
    </>
  );
}

function NivelDerecha({ lang, abrirTest }) {
  return (
    <>
      <h2><span className="chispas">{t(['¿Por dónde entro yo?', 'Where do I come in?'], lang)}</span></h2>

      <div className="temporada">
        <h3>{t(['El test de nivel', 'The level test'], lang)}</h3>
        <p>
          {t([
            'Treinta preguntas, unos diez minutos. Al terminar te dice qué curso te toca. No hace falta cuenta ni pagar nada para hacerlo.',
            'Thirty questions, about ten minutes. At the end it tells you which course is yours. No account, no payment needed.',
          ], lang)}
        </p>
        <button type="button" className="bt bt--lleno" onClick={abrirTest}>
          {t(['Hacer el test ahora', 'Take the test now'], lang)}
          <span aria-hidden="true">›</span>
        </button>
      </div>

      <p className="hoja__nota">
        {t([
          '¿Nunca has estudiado inglés? No hace falta el test: empiezas por el A1, que arranca desde cero.',
          'Never studied English? Skip the test: you start at A1, which begins from scratch.',
        ], lang)}
      </p>

      <img
        className="dibujo"
        src="/ilustraciones/niveles.webp"
        width="820"
        height="820"
        alt={t([
          'El profesor de BLANG subiendo los escalones A1, A2, B1, B2 y C1',
          'The BLANG teacher climbing the A1, A2, B1, B2 and C1 steps',
        ], lang)}
      />
    </>
  );
}

/* ── Nuestra metodología ─────────────────────────────────────────────── */

function MetodoIzquierda({ lang }) {
  const recetas = [
    [t(['Gramática', 'Grammar'], lang),
      t(['La regla, con sus ejemplos. Hasta A2 se explica en español.',
        'The rule with its examples. Up to A2 it is explained in Spanish.'], lang)],
    [t(['Vocabulario', 'Vocabulary'], lang),
      t(['Las palabras de la unidad, con su pronunciación.',
        'The unit’s words, with their pronunciation.'], lang)],
    [t(['Lectura', 'Reading'], lang),
      t(['Un texto donde esa gramática aparece de verdad.',
        'A text where that grammar actually turns up.'], lang)],
    [t(['Escucha', 'Listening'], lang),
      t(['Audio a velocidad real, con la transcripción detrás.',
        'Audio at real speed, with the transcript behind it.'], lang)],
    [t(['Práctica con IA', 'AI practice'], lang),
      t(['Conversación escrita y hablada que corrige al momento.',
        'Written and spoken conversation, corrected as you go.'], lang)],
  ];

  return (
    <>
      <h2>{t(['Una unidad, ', 'One unit, '], lang)}<em className="trazo">{t(['cinco pasos', 'five steps'], lang)}</em></h2>
      <p className="hoja__lema">
        {t(['Siempre en este orden. Primero entender, después usar.',
          'Always in this order. Understand first, then use it.'], lang)}
      </p>

      <ol className="recetas">
        {recetas.map(([nombre, texto], i) => (
          <li className="receta" key={nombre}>
            <span className="receta__num" aria-hidden="true">{i + 1}</span>
            <span><b>{nombre}</b>{texto}</span>
          </li>
        ))}
      </ol>

      <img
        className="dibujo dibujo--llena"
        src="/ilustraciones/cinco-pasos.webp"
        width="820"
        height="820"
        alt={t([
          'El profesor de BLANG sentado sobre libros, señalando los cinco pasos: gramática, vocabulario, lectura, escucha y práctica con IA',
          'The BLANG teacher sitting on a stack of books, pointing at the five steps: grammar, vocabulary, reading, listening and AI practice',
        ], lang)}
      />
    </>
  );
}

function MetodoDerecha({ lang, aPlanes }) {
  return (
    <>
      <h2><span className="chispas">{t(['Y si quieres, con profesor', 'And if you want, with a teacher'], lang)}</span></h2>

      <article className="programa programa--vertical">
        <img
          className="programa__dibujo"
          src="/ilustraciones/clase-en-vivo.webp"
          width="820"
          height="820"
          alt={t([
            'El profesor de BLANG con auriculares dando una clase en vivo desde su escritorio',
            'The BLANG teacher wearing a headset, giving a live class from his desk',
          ], lang)}
        />
        <div className="programa__filete" aria-hidden="true" />
        <div className="programa__texto">
          <h3>{t(['Clases en vivo, 1 a 1', 'Live classes, one to one'], lang)}</h3>
          <p className="programa__sub">{t(['Por Google Meet', 'On Google Meet'], lang)}</p>
          <p>
            {t([
              'El día y la franja que elijas, en inglés o en español según te convenga. Van aparte del plan de los cursos.',
              'The day and slot you pick, in English or Spanish as suits you. They are separate from the course plan.',
            ], lang)}
          </p>
          <button type="button" className="bt bt--linea" onClick={aPlanes}>
            {t(['Ver precios', 'See pricing'], lang)}
            <span aria-hidden="true">›</span>
          </button>
        </div>
      </article>

      <p className="hoja__nota">
        {t([
          'Tu panel guarda por dónde vas: al volver sigues en la unidad donde lo dejaste.',
          'Your dashboard keeps your place: when you come back you pick up at the same unit.',
        ], lang)}
      </p>
    </>
  );
}

/* ── Planes ──────────────────────────────────────────────────────────── */

function PlanesIzquierda({ lang, crearCuenta }) {
  return (
    <>
      <h2>{t(['El plan ', 'The '], lang)}<em className="trazo">{t(['mensual', 'monthly'], lang)}</em>{t([' de los cursos', ' course plan'], lang)}</h2>
      <p className="hoja__lema">
        {t(['Los cinco cursos, del A1 al C1, con la práctica de IA incluida.',
          'All five courses, A1 to C1, with the AI practice included.'], lang)}
      </p>

      <div className="plan plan--hoja">
        <p className="plan__precio">
          <b>{formatCOP(MENSUAL.cop)} COP</b>
          <span>{t([`al mes · unos ${MENSUAL.usd} USD`, `a month · about ${MENSUAL.usd} USD`], lang)}</span>
        </p>
        <ul className="plan__lista">
          <li>{t(['25% de descuento el primer mes', '25% off the first month'], lang)}</li>
          <li>{t(['Los cinco cursos, del A1 al C1', 'All five courses, A1 to C1'], lang)}</li>
          <li>{t(['Práctica con IA en cada unidad', 'AI practice in every unit'], lang)}</li>
          <li>{t(['Sin permanencia: cancelas desde tu perfil', 'No tie-in: you cancel from your profile'], lang)}</li>
        </ul>
        <p className="plan__otro">
          {t([`O por trimestre: ${formatCOP(TRIMESTRAL.cop)} COP, unos ${TRIMESTRAL.usd} USD.`,
            `Or quarterly: ${formatCOP(TRIMESTRAL.cop)} COP, about ${TRIMESTRAL.usd} USD.`], lang)}
        </p>
        <button type="button" className="bt bt--lleno" onClick={crearCuenta}>
          {t(['Crear mi cuenta', 'Create my account'], lang)}
          <span aria-hidden="true">›</span>
        </button>
      </div>

      <p className="hoja__nota">
        {t([
          'Crear la cuenta es gratis. El plan se pide desde tu panel y se abre en un máximo de 48 horas hábiles.',
          'Creating the account is free. You request the plan from your dashboard and access opens within 48 business hours.',
        ], lang)}
      </p>
    </>
  );
}

/**
 * «Armar mi plan», paso a paso y sin salir de la hoja.
 *
 * Antes este botón te echaba a otra página con los tres módulos. Ahora la
 * misma hoja va preguntando: primero qué idioma, luego —si es inglés— qué
 * edad, y al final el precio real de esa combinación. Cada paso sustituye al
 * anterior, así que nunca ves más de una pregunta a la vez.
 *
 * El español no entra en la tabla de precios: tiene precios propios y en
 * dólares, así que en esa rama se dice eso y se pasa a WhatsApp en vez de
 * enseñar una cifra que no le corresponde.
 */
function PlanesDerecha({ lang }) {
  const [via, setVia] = useState(null);   // 'en' | 'es'
  const [edad, setEdad] = useState(null); // 'adultos' | 'jovenes' | 'ninos'
  const [dias, setDias] = useState(2);
  const [horas, setHoras] = useState(1);
  const [descuento, setDescuento] = useState(false); // 25% del primer mes
  const [speak, setSpeak] = useState(false);         // Speakology en el plan
  const infoRef = useRef(null);                      // el diálogo «¿Qué es Speakology?»

  const escribir = (texto) => openWhatsApp(texto);

  const EDADES = [
    ['adultos', t(['Adultos', 'Adults'], lang), t(['Por niveles, con horario flexible', 'By level, flexible timetable'], lang)],
    ['jovenes', t(['Jóvenes', 'Teens'], lang), t(['14 a 17 años · conversación y examen', '14 to 17 · conversation and exams'], lang)],
    ['ninos', t(['Niños', 'Kids'], lang), t(['8 a 13 años · sesiones cortas con juegos', '8 to 13 · short sessions with games'], lang)],
  ];

  /* ── Paso 1: ¿qué idioma? ── */
  if (!via) {
    return (
      <>
        <h2><span className="chispas">{t(['Arma tu plan de clases', 'Build your class plan'], lang)}</span></h2>
        <p className="hoja__lema">
          {t(['Clases 1 a 1 con profesor, aparte del plan de los cursos. Empieza por aquí:',
            'One-to-one classes with a teacher, separate from the course plan. Start here:'], lang)}
        </p>

        <div className="escoge">
          <button type="button" className="opcion" onClick={() => setVia('en')}>
            <b>{t(['Inglés para hispanohablantes', 'English for Spanish speakers'], lang)}</b>
            <span>{t(['Niños, jóvenes y adultos', 'Kids, teens and adults'], lang)}</span>
          </button>
          <button type="button" className="opcion" onClick={() => setVia('es')}>
            <b>{t(['Español para extranjeros', 'Spanish for foreigners'], lang)}</b>
            <span>Spanish for Foreigners</span>
          </button>
        </div>

        {/* El profesor entre las dos puertas: la ilustración que faltaba por
            usar. Llena lo que queda de hoja bajo las dos opciones. */}
        <img
          className="dibujo dibujo--llena"
          src="/ilustraciones/dos-idiomas.webp"
          width="820"
          height="820"
          alt={t([
            'El profesor de BLANG entre dos puertas, una para inglés y otra para español',
            'The BLANG teacher between two doors, one for English and one for Spanish',
          ], lang)}
        />
      </>
    );
  }

  /* ── Paso 2: ¿qué edad? Solo en inglés; el español no se divide por edad. ── */
  if (via === 'en' && !edad) {
    return (
      <>
        <h2><span className="chispas">{t(['¿Para quién es?', 'Who is it for?'], lang)}</span></h2>
        <button type="button" className="volver" onClick={() => setVia(null)}>
          <span aria-hidden="true">‹</span> {t(['Cambiar de idioma', 'Change language'], lang)}
        </button>

        <div className="escoge">
          {EDADES.map(([id, nombre, detalle]) => (
            <button type="button" className="opcion" key={id} onClick={() => setEdad(id)}>
              <b>{nombre}</b>
              <span>{detalle}</span>
            </button>
          ))}
        </div>

        <p className="hoja__nota">
          {t(['Si es menor de edad, la cuenta y el pago los hace el padre, la madre o quien tenga la tutela.',
            'For under-18s, the account and the payment are made by a parent or legal guardian.'], lang)}
        </p>
      </>
    );
  }

  /* ── Paso 3a: el español va por WhatsApp, no por la tabla ── */
  if (via === 'es') {
    return (
      <>
        <h2><span className="chispas">{t(['Español para extranjeros', 'Spanish for foreigners'], lang)}</span></h2>
        <button type="button" className="volver" onClick={() => setVia(null)}>
          <span aria-hidden="true">‹</span> {t(['Cambiar de idioma', 'Change language'], lang)}
        </button>

        <div className="plan">
          <p>
            {t([
              'El curso de español tiene sus propios precios, en dólares, y se paga por PayPal. Escríbenos y te pasamos la tabla completa según los días y las horas que quieras.',
              'The Spanish course has its own pricing, in US dollars, paid by PayPal. Write to us and we will send you the full table for the days and hours you want.',
            ], lang)}
          </p>
          <button
            type="button"
            className="bt bt--lleno"
            onClick={() => escribir(lang === 'en'
              ? 'Hi! I would like the pricing for Spanish for Foreigners.'
              : '¡Hola! Quisiera los precios del curso de Español para Extranjeros.')}
          >
            {t(['Pedir precios por WhatsApp', 'Ask for pricing on WhatsApp'], lang)}
            <span aria-hidden="true">›</span>
          </button>
        </div>
      </>
    );
  }

  /* ── Paso 3b: la tabla real de inglés, por días y horas ──
     Es el mismo paso para adultos, jóvenes y niños: la tabla de precios es
     una sola. Encima se pueden sumar, cada uno por su lado, el 25% del primer
     mes (una vez por cuenta) y Speakology (pago único cada tres meses). */
  const tarifa = PRECIOS[horas]?.[dias];
  const nombreEdad = EDADES.find(([id]) => id === edad)?.[1] ?? '';

  const aPagarPlan = descuento ? Math.round(tarifa.final * PRIMER_MES_FACTOR) : tarifa.final;
  const total = aPagarPlan + (speak ? SPEAKOLOGY_FEE : 0);
  const conExtras = descuento || speak;
  // La tabla trae «clase»/«hora» en español: en inglés se traducen.
  const clase = tarifa.label === 'clase';
  const nombreUnidad = lang === 'en' ? (clase ? 'class' : 'hour') : tarifa.label;
  const unidades = `${tarifa.unidades} ${lang === 'en' ? (clase ? 'classes' : 'hours') : `${tarifa.label}s`}`;

  const pedir = () => {
    const extras = [];
    if (descuento) extras.push(lang === 'en'
      ? 'I would like to apply the 25% first-month discount.'
      : 'Quiero aplicar el 25% de descuento del primer mes.');
    if (speak) extras.push(lang === 'en'
      ? `I would like to add Speakology AI (${formatCOP(SPEAKOLOGY_FEE)} COP, one payment every 3 months).`
      : `Quiero agregar Speakology IA (${formatCOP(SPEAKOLOGY_FEE)} COP, pago único cada 3 meses).`);
    if (conExtras) extras.push(lang === 'en'
      ? `Total for this month: ${formatCOP(total)} COP.`
      : `Total de este mes: ${formatCOP(total)} COP.`);
    escribir([
      lang === 'en'
        ? `Hi! I want to build a class plan: English, ${nombreEdad}, ${dias} days a week, ${horas} hour(s) per class.`
        : `¡Hola! Quiero armar un plan de clases: inglés, ${nombreEdad}, ${dias} días a la semana, ${horas} hora(s) por clase.`,
      ...extras,
    ].join('\n'));
  };

  return (
    <>
      <h2><span className="chispas">{t(['Tu plan', 'Your plan'], lang)}</span></h2>
      <button type="button" className="volver" onClick={() => setEdad(null)}>
        <span aria-hidden="true">‹</span> {t(['Cambiar de grupo', 'Change group'], lang)}
      </button>

      <p className="hoja__lema">
        {t([`Inglés · ${nombreEdad}. Elige cuántos días y de cuánto:`,
          `English · ${nombreEdad}. Pick how many days and how long:`], lang)}
      </p>

      <div className="mandos">
        <div className="mando">
          <span className="mando__nombre">{t(['Días a la semana', 'Days a week'], lang)}</span>
          <div className="mando__fila" role="group">
            {[1, 2, 3, 4, 5].map((d) => (
              <button
                type="button"
                key={d}
                className="ficha"
                aria-pressed={d === dias}
                onClick={() => setDias(d)}
              >{d}</button>
            ))}
          </div>
        </div>
        <div className="mando">
          <span className="mando__nombre">{t(['Horas por clase', 'Hours per class'], lang)}</span>
          <div className="mando__fila" role="group">
            {[1, 2].map((h) => (
              <button
                type="button"
                key={h}
                className="ficha"
                aria-pressed={h === horas}
                onClick={() => setHoras(h)}
              >{h}</button>
            ))}
          </div>
        </div>
      </div>

      {/* Los dos extras. Cada uno es un interruptor: se pulsa para sumarlo y
          otra vez para quitarlo. El (i) de Speakology es un botón aparte, no
          va dentro del otro, y abre el diálogo con lo que es. */}
      <div className="extras">
        <button
          type="button"
          className="extra"
          aria-pressed={descuento}
          onClick={() => setDescuento((v) => !v)}
        >
          <span className="extra__marca" aria-hidden="true" />
          <span className="extra__texto">
            <b>{t(['Aplicar 25% de descuento primer mes', 'Apply 25% off the first month'], lang)}</b>
            <small>{t(['Una sola vez por cuenta · se confirma al activar tu plan',
              'Once per account · confirmed when your plan is activated'], lang)}</small>
          </span>
        </button>

        <div className="extra-fila">
          <button
            type="button"
            className="extra"
            aria-pressed={speak}
            onClick={() => setSpeak((v) => !v)}
          >
            <span className="extra__marca" aria-hidden="true" />
            <span className="extra__texto">
              <b>{t(['Agregar a mi plan Speakology', 'Add Speakology to my plan'], lang)} · +{formatCOP(SPEAKOLOGY_FEE)} COP</b>
              <small>{t(['Pago único cada 3 meses · el mes siguiente no lo pagas',
                'One payment every 3 months · you do not pay it next month'], lang)}</small>
            </span>
          </button>
          <button
            type="button"
            className="info"
            aria-label={t(['¿Qué es Speakology?', 'What is Speakology?'], lang)}
            aria-haspopup="dialog"
            onClick={() => infoRef.current?.showModal()}
          >i</button>
        </div>
      </div>

      <div className="plan">
        <p className="plan__precio">
          <b>{formatCOP(total)} COP</b>
          <span>
            {conExtras
              ? t(['total de este mes', 'total for this month'], lang)
              : t([`al mes · ${unidades} · ${formatCOP(tarifa.valorUnit)} cada ${nombreUnidad}`,
                `a month · ${unidades} · ${formatCOP(tarifa.valorUnit)} each`], lang)}
          </span>
        </p>

        {conExtras && (
          <dl className="desglose">
            <div>
              <dt>{t([`Plan · ${unidades}`, `Plan · ${unidades}`], lang)}</dt>
              <dd>{formatCOP(tarifa.final)}</dd>
            </div>
            {descuento && (
              <div>
                <dt>{t(['25% primer mes', '25% first month'], lang)}</dt>
                <dd>−{formatCOP(tarifa.final - aPagarPlan)}</dd>
              </div>
            )}
            {speak && (
              <div>
                <dt>Speakology</dt>
                <dd>+{formatCOP(SPEAKOLOGY_FEE)}</dd>
              </div>
            )}
          </dl>
        )}
        {descuento && (
          <p className="desglose__nota">
            {t([`Desde el segundo mes: ${formatCOP(tarifa.final)} al mes.`,
              `From the second month: ${formatCOP(tarifa.final)} a month.`], lang)}
          </p>
        )}

        <button type="button" className="bt bt--lleno" onClick={pedir}>
          {t(['Pedir este plan', 'Request this plan'], lang)}
          <span aria-hidden="true">›</span>
        </button>
      </div>

      <p className="hoja__nota">
        {t(['Te asignamos el mismo horario fijo cada semana, por Google Meet.',
          'We fix the same weekly slot for you, on Google Meet.'], lang)}
      </p>

      <dialog
        ref={infoRef}
        className="info-dialogo"
        aria-labelledby="speakology-titulo"
        onClick={(e) => { if (e.target === infoRef.current) infoRef.current.close(); }}
      >
        <div className="info-dialogo__caja">
          <h3 id="speakology-titulo">{t(['¿Qué es Speakology?', 'What is Speakology?'], lang)}</h3>
          <p>
            {t(['Es una plataforma de práctica de conversación con inteligencia artificial. Hablas por videollamada con un avatar de IA, con distintos acentos y personalidades, a la hora que quieras.',
              'It is an AI conversation-practice platform. You talk on a video call with an AI avatar, with different accents and personalities, whenever you like.'], lang)}
          </p>
          <ul>
            <li>{t(['Al terminar cada conversación recibes retroalimentación al instante: gramática, vocabulario, pronunciación y si cumpliste la tarea.',
              'After every conversation you get instant feedback: grammar, vocabulary, pronunciation and whether you completed the task.'], lang)}</li>
            <li>{t(['Más de 200 temas de conversación por idioma para elegir.',
              'Over 200 conversation topics per language to choose from.'], lang)}</li>
            <li>{t(['En tu plan de BLANG se conecta con los módulos de la página para tener práctica extra.',
              'In your BLANG plan it connects with the modules on the site for extra practice.'], lang)}</li>
          </ul>
          <p className="info-dialogo__precio">
            {t([`Es opcional. Cuesta ${formatCOP(SPEAKOLOGY_FEE)} COP (${formatUSD(SPEAKOLOGY_FEE)}), en un solo pago cada tres meses: el mes siguiente no pagas este valor. Sin Speakology practicas con ChatGPT, sin costo adicional.`,
              `It is optional. It costs ${formatCOP(SPEAKOLOGY_FEE)} COP (${formatUSD(SPEAKOLOGY_FEE)}), in a single payment every three months: you do not pay it the following month. Without Speakology you practise with ChatGPT at no extra cost.`], lang)}
          </p>
          <div className="info-dialogo__pie">
            <a href="https://speakology.ai/" target="_blank" rel="noopener noreferrer">
              {t(['Ver speakology.ai', 'Visit speakology.ai'], lang)} <span aria-hidden="true">↗</span>
            </a>
            <button type="button" className="bt bt--lleno" onClick={() => infoRef.current?.close()}>
              {t(['Entendido', 'Got it'], lang)}
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}

/* ── Preguntas ───────────────────────────────────────────────────────── */

/**
 * Las preguntas van plegadas, no en una lista larga.
 *
 * Son doce, y doce respuestas abiertas no caben en una hoja: o se desbordaba
 * la página o había que recortarlas hasta dejarlas inútiles. Plegadas caben
 * las doce, se ve el índice entero de un vistazo y cada quien abre la suya.
 * La primera va abierta para que se entienda que se abren.
 *
 * Todas salen de `src/pages/FAQ.tsx`, que es donde viven las respuestas
 * oficiales; aquí no hay ninguna escrita de nuevo.
 */
function PreguntasIzquierda({ lang }) {
  const dudas = [
    [t(['¿Tengo que saber algo para empezar?', 'Do I need to know anything to start?'], lang),
      t(['No. El A1 empieza por el alfabeto. Si ya sabes algo, puedes entrar directo en A2 o B1, y el test de nivel te dice cuál te toca.',
        'No. A1 starts with the alphabet. If you already know some, you can come straight in at A2 or B1, and the level test tells you which.'], lang)],
    [t(['¿Cuánto tiempo tengo que dedicarle?', 'How much time does it take?'], lang),
      t(['Una unidad por semana: unos cuatro días de 30 a 45 minutos. Pero vas a tu ritmo, más rápido o más lento.',
        'One unit a week: about four days of 30 to 45 minutes. But you go at your own pace, faster or slower.'], lang)],
    [t(['¿Hay que instalar algo?', 'Do I need to install anything?'], lang),
      t(['No. Funciona desde el navegador, en computador, tablet o celular. Solo necesitas internet.',
        'No. It runs in the browser, on a computer, tablet or phone. You only need internet.'], lang)],
    [t(['¿En qué idioma se explica?', 'What language is it explained in?'], lang),
      t(['Hasta A2, la gramática se explica en español, para que la regla se entienda desde el primer día.',
        'Up to A2, the grammar is explained in Spanish, so the rule lands from day one.'], lang)],
    [t(['¿Sirve para niños y adolescentes?', 'Is it for kids and teens?'], lang),
      t(['Sí. Al armar el plan de clases eliges entre niños (8 a 13), jóvenes (14 a 17) y adultos. Si es menor de edad, la cuenta y el pago los hace el padre, la madre o quien tenga la tutela.',
        'Yes. When you build the class plan you choose kids (8 to 13), teens (14 to 17) or adults. For under-18s, the account and payment are made by a parent or legal guardian.'], lang)],
    [t(['¿Cómo pago?', 'How do I pay?'], lang),
      t(['PayPal en dólares desde cualquier país; desde Colombia, además, Bold/PSE, transferencia Bancolombia y Bre-B. El pago se coordina por WhatsApp.',
        'PayPal in US dollars from anywhere; from Colombia also Bold/PSE, Bancolombia transfer and Bre-B. Payment is arranged over WhatsApp.'], lang)],
    [t(['¿Cómo funciona el 25% del primer mes?', 'How does the 25% first month work?'], lang),
      t(['Es para cuentas nuevas que nunca han pagado: un cuarto menos, no un mes gratis. Solo en el plan mensual de inglés, una vez por cuenta.',
        'It is for new accounts that have never paid: a quarter off, not a free month. Monthly English plan only, once per account.'], lang)],
    [t(['¿Puedo cancelar cuando quiera?', 'Can I cancel whenever I want?'], lang),
      t(['Sí. El acceso sigue hasta el final del periodo ya pagado y no se hacen más cobros.',
        'Yes. Access runs to the end of the period you already paid for, and there are no further charges.'], lang)],
    [t(['¿Hacen reembolsos?', 'Do you give refunds?'], lang),
      t(['No, una vez procesado el pago. Si hay un fallo técnico grave que sea culpa nuestra, escríbenos y lo miramos.',
        'No, once the payment has gone through. If there is a serious technical fault on our side, write to us and we will look at it.'], lang)],
    [t(['¿Qué son las clases en vivo?', 'What are the live classes?'], lang),
      t(['Clases 1 a 1 con profesor por Google Meet, con el mismo horario fijo cada semana. Van aparte del plan de los cursos.',
        'One-to-one classes with a teacher on Google Meet, same fixed slot every week. They are separate from the course plan.'], lang)],
    [t(['¿Puedo cambiar una clase de día?', 'Can I move a class?'], lang),
      t(['Sí, avisando por WhatsApp con 24 horas de antelación. Si no, la clase cuenta como dada.',
        'Yes, by telling us on WhatsApp 24 hours ahead. Otherwise the class counts as taken.'], lang)],
    [t(['¿Puedo compartir mi cuenta?', 'Can I share my account?'], lang),
      t(['No. Cada cuenta es personal, y el material del curso tampoco se puede copiar ni repartir.',
        'No. Each account is personal, and the course material cannot be copied or passed around either.'], lang)],
  ];

  return (
    <>
      <h2>{t(['Las ', 'The '], lang)}<em className="trazo">{t(['dudas', 'usual'], lang)}</em>{t([' de siempre', ' questions'], lang)}</h2>

      <div className="dudas">
        {dudas.map(([q, a], i) => (
          <details className="duda" key={q} open={i === 0}>
            <summary>{q}</summary>
            <p>{a}</p>
          </details>
        ))}
      </div>
    </>
  );
}

function PreguntasDerecha({ lang }) {
  const escribir = () => openWhatsApp(
    lang === 'en'
      ? 'Hi! I have a question about the BLANG courses.'
      : '¡Hola! Tengo una duda sobre los cursos de BLANG.',
  );

  return (
    <div className="centrado">
      <h2><span className="chispas">{t(['¿Seguimos por WhatsApp?', 'Shall we talk on WhatsApp?'], lang)}</span></h2>

      <img
        className="dibujo"
        src="/ilustraciones/dudas.webp"
        width="820"
        height="820"
        alt={t([
          'El profesor de BLANG respondiendo una pregunta desde el teléfono',
          'The BLANG teacher answering a question from his phone',
        ], lang)}
      />

      <p className="hoja__lema">
        {t([
          'Si tu duda no está en la lista, pregúntala y ya. Revisamos los mensajes de lunes a sábado.',
          'If your question is not on the list, just ask. We read messages Monday to Saturday.',
        ], lang)}
      </p>

      <button type="button" className="bt bt--lleno" onClick={escribir}>
        {t(['Abrir WhatsApp', 'Open WhatsApp'], lang)}
        <span aria-hidden="true">›</span>
      </button>
    </div>
  );
}

/* ── El libro ────────────────────────────────────────────────────────── */

export default function Libro({ onOpenAuth }) {
  const listo = useLibroCss();
  const { lang, setLang } = useLanguage();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const activo = SEPARADORES.find((s) => s.ruta === pathname) ?? SEPARADORES[0];

  /** En el teléfono solo cabe una hoja: 0 la izquierda, 1 la derecha. */
  const [hoja, setHoja] = useState(0);
  /** El test se abre encima del libro, como entrar o crear la cuenta. */
  const [test, setTest] = useState(false);

  const primeraVez = useRef(true);
  useEffect(() => {
    // Al cambiar de separador se abre siempre por la hoja izquierda, como
    // cuando pasas a un capítulo nuevo: empiezas por el principio.
    if (primeraVez.current) { primeraVez.current = false; return; }
    setHoja(0);
  }, [activo.id]);

  const aPlanes = () => navigate('/planes');
  const crearCuenta = () => onOpenAuth?.('register');

  const hojas = {
    inicio: [
      <InicioIzquierda key="i" lang={lang} aPlanes={aPlanes} />,
      <InicioDerecha key="d" lang={lang} aPlanes={aPlanes} />,
    ],
    nivel: [
      <NivelIzquierda key="i" lang={lang} />,
      <NivelDerecha key="d" lang={lang} abrirTest={() => setTest(true)} />,
    ],
    metodo: [
      <MetodoIzquierda key="i" lang={lang} />,
      <MetodoDerecha key="d" lang={lang} aPlanes={aPlanes} />,
    ],
    planes: [
      <PlanesIzquierda key="i" lang={lang} crearCuenta={crearCuenta} />,
      <PlanesDerecha key="d" lang={lang} />,
    ],
    preguntas: [
      <PreguntasIzquierda key="i" lang={lang} />,
      <PreguntasDerecha key="d" lang={lang} />,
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
              {/* Enlace normal, sin #: «Inglés gratis» son páginas estáticas fuera de la app. */}
              <a className="sep" href="/ingles-gratis/">
                <IconoLibro />
                {t(['Inglés gratis', 'Free English'], lang)}
              </a>
            </nav>

            <div className="libro__acceso">
              <div className="idioma" role="group" aria-label={t(['Idioma', 'Language'], lang)}>
                {[['es', 'ES', 'Español'], ['en', 'EN', 'English']].map(([cod, sigla, nombre]) => (
                  <button
                    key={cod}
                    type="button"
                    lang={cod}
                    aria-pressed={lang === cod}
                    aria-label={nombre}
                    onClick={() => setLang(cod)}
                  >
                    {sigla}
                  </button>
                ))}
              </div>
              <button type="button" className="bt bt--lleno" onClick={crearCuenta}>
                {t(['Crear mi cuenta\u00a0/ Iniciar sesión', 'Create account\u00a0/ Log in'], lang)}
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

      <LevelQuiz
        open={test}
        onClose={() => setTest(false)}
        onRegister={() => { setTest(false); crearCuenta(); }}
      />
    </div>
  );
}
