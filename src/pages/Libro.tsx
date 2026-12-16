// @ts-nocheck
import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ROUTE_PATHS } from '@/lib/index';
import { useLanguage } from '@/lib/language';
import { AUTOESTUDIO_PRECIOS_BASE, cotizacionDePlan, formatCOP } from '@/lib/precios';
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
const CON_PROFE = cotizacionDePlan('mensual-profesor');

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
        className="dibujo"
        src="/ilustraciones/heroe-correccion.webp"
        width="820"
        height="820"
        alt={t([
          'La práctica con IA corrigiendo una frase mal escrita por la correcta',
          'The AI practice correcting a badly written sentence into the right one',
        ], lang)}
      />
    </>
  );
}

function MetodoDerecha({ lang, aPlanes }) {
  return (
    <>
      <h2><span className="chispas">{t(['Y si quieres, con profesor', 'And if you want, with a teacher'], lang)}</span></h2>

      <article className="programa programa--alto">
        <img
          className="programa__dibujo"
          src="/ilustraciones/clases.webp"
          width="820"
          height="820"
          alt={t([
            'El profesor de BLANG dando una clase por videollamada a un alumno que saluda desde el portátil',
            'The BLANG teacher giving a video class to a student waving from the laptop',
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

      <div className="plan">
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

function PlanesDerecha({ lang, alHub }) {
  return (
    <>
      <h2><span className="chispas">{t(['Clases con profesor', 'Classes with a teacher'], lang)}</span></h2>
      <p className="hoja__lema">
        {t(['Van aparte del plan: eliges cuántos días a la semana y cuántas horas.',
          'Separate from the plan: you pick how many days a week and how many hours.'], lang)}
      </p>

      <div className="plan">
        <p className="plan__precio">
          <b>{t(['Desde ', 'From '], lang)}{formatCOP(CON_PROFE?.cop ?? 0)} COP</b>
          <span>{t(['al mes · según días y horas', 'a month · by days and hours'], lang)}</span>
        </p>
        <ul className="plan__lista">
          <li>{t(['El día y la franja que elijas', 'The day and slot you pick'], lang)}</li>
          <li>{t(['Por Google Meet, en inglés o en español', 'On Google Meet, in English or Spanish'], lang)}</li>
          <li>{t(['Cuantos más días, más barata sale la hora', 'The more days, the cheaper the hour'], lang)}</li>
        </ul>
        <button type="button" className="bt bt--lleno" onClick={alHub}>
          {t(['Armar mi plan de clases', 'Build my class plan'], lang)}
          <span aria-hidden="true">›</span>
        </button>
      </div>

      <p className="hoja__nota">
        {t([
          'El pago es por transferencia bancaria o por PayPal.',
          'Payment is by bank transfer or PayPal.',
        ], lang)}
      </p>
    </>
  );
}

/* ── Preguntas ───────────────────────────────────────────────────────── */

function PreguntasIzquierda({ lang }) {
  const dudas = [
    [t(['¿Cómo pago?', 'How do I pay?'], lang),
      t(['Por transferencia bancaria o por PayPal. Abrimos el acceso en máximo 48 horas hábiles.',
        'By bank transfer or PayPal. We open access within 48 business hours.'], lang)],
    [t(['¿Puedo cancelar cuando quiera?', 'Can I cancel whenever I want?'], lang),
      t(['Sí. No hay contrato ni permanencia: cancelas desde tu perfil.',
        'Yes. No contract, no tie-in: you cancel from your profile.'], lang)],
    [t(['¿Tengo que saber algo para empezar?', 'Do I need to know anything to start?'], lang),
      t(['No. El A1 empieza por el alfabeto. Si ya sabes algo, el test de nivel te dice por dónde entrar.',
        'No. A1 starts with the alphabet. If you know some, the level test says where to come in.'], lang)],
    [t(['¿En qué idioma se explica?', 'What language is it explained in?'], lang),
      t(['Hasta A2, la gramática se explica en español, para que la regla se entienda desde el primer día.',
        'Up to A2, the grammar is explained in Spanish, so the rule lands from day one.'], lang)],
    [t(['¿Sirve para niños?', 'Is it for children too?'], lang),
      t(['Sí. El inglés tiene tres módulos según la edad —niños, jóvenes y adultos—, cada uno con su ritmo y sus contenidos.',
        'Yes. English has three modules by age — kids, teens and adults — each with its own pace and content.'], lang)],
  ];

  return (
    <>
      <h2>{t(['Las ', 'The '], lang)}<em className="trazo">{t(['dudas', 'usual'], lang)}</em>{t([' de siempre', ' questions'], lang)}</h2>

      <dl className="dudas">
        {dudas.map(([q, a]) => (
          <div className="duda" key={q}>
            <dt>{q}</dt>
            <dd>{a}</dd>
          </div>
        ))}
      </dl>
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
    <>
      <h2><span className="chispas">{t(['¿Seguimos por WhatsApp?', 'Shall we talk on WhatsApp?'], lang)}</span></h2>

      <div className="temporada">
        <h3>{t(['Escríbenos', 'Write to us'], lang)}</h3>
        <p>
          {t([
            'Si tu duda no está aquí, pregúntala y ya. Contestamos en horario hábil.',
            'If your question is not here, just ask. We answer during business hours.',
          ], lang)}
        </p>
        <button type="button" className="bt bt--lleno" onClick={escribir}>
          {t(['Abrir WhatsApp', 'Open WhatsApp'], lang)}
          <span aria-hidden="true">›</span>
        </button>
      </div>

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
    </>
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
      <PlanesDerecha key="d" lang={lang} alHub={() => navigate(ROUTE_PATHS.ENGLISH_HUB)} />,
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
            </nav>

            <div className="libro__acceso">
              <button type="button" className="bt bt--lleno" onClick={crearCuenta}>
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

      <LevelQuiz
        open={test}
        onClose={() => setTest(false)}
        onRegister={() => { setTest(false); crearCuenta(); }}
      />
    </div>
  );
}
