// @ts-nocheck
import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ROUTE_PATHS } from '@/lib/index';
import type { AuthModal } from '@/lib/index';
import { useLanguage } from '@/lib/language';
import { useTasteKit } from '@/lib/tasteKit';
import GuiaPrimeraVez, { GUIA_DEFAULT_CONTENT } from '@/components/GuiaPrimeraVez';
import { AUTOESTUDIO_PRECIOS_BASE, cotizacionDePlan, formatCOP } from '@/lib/precios';
import { openWhatsApp } from '@/lib/whatsapp';

/**
 * Inicio.
 *
 * Construido con el kit de `public/assets` siguiendo el reparto de
 * PLAN-INICIO.md: tipo software, héroe `centred`, efecto `grain-gradient`,
 * momentos `iris-opens` y `counter-rolls`, nav al centro, pie oscuro, cierre
 * tipográfico, ritmo con banda oscura, botones `tonal`.
 *
 * El tipo es software y no servicio porque lo que se vende es el acceso a una
 * plataforma de cursos, no horas de un profesor. Eso tiene una consecuencia
 * visible: la página enseña la plataforma de verdad, en HTML vivo, en vez de
 * fotografías de archivo de desconocidos estudiando.
 *
 * Todas las cifras salen del código: `precios.ts`, el temario y OnboardingFlow.
 * No hay ninguna inventada.
 */

const MENSUAL = AUTOESTUDIO_PRECIOS_BASE.mensual;
const CON_PROFE = cotizacionDePlan('mensual-profesor');

/** Devuelve el texto en el idioma activo. */
const t = (par, lang) => (lang === 'en' ? par[1] : par[0]);

export default function Home({ onOpenAuth, isLoggedIn }) {
  const navigate = useNavigate();
  const { lang } = useLanguage();
  const kitListo = useTasteKit();

  useEffect(() => {
    if (isLoggedIn) navigate(ROUTE_PATHS.DASHBOARD, { replace: true });
  }, [isLoggedIn, navigate]);

  const ir = (ruta) => (e) => { e.preventDefault(); navigate(ruta); };
  const registro = (e) => { e.preventDefault(); onOpenAuth?.('register'); };

  // Nada se pinta hasta que el sistema de diseño está aplicado: ver tasteKit.
  if (!kitListo) return null;

  return (
    <>
      <Nav lang={lang} onRegistro={registro} ir={ir} />

      <main id="top">
        <Hero lang={lang} onRegistro={registro} ir={ir} />
        <Plataforma lang={lang} />
        <Programas lang={lang} ir={ir} />
        <Unidad lang={lang} ir={ir} />
        <Cifras lang={lang} />
        <Precios lang={lang} onRegistro={registro} ir={ir} />
        <Preguntas lang={lang} />
      </main>

      <Cierre lang={lang} onRegistro={registro} ir={ir} />

      <GuiaPrimeraVez content={GUIA_DEFAULT_CONTENT} lang={lang} onOpenAuth={onOpenAuth} />
    </>
  );
}

/* ── NAV (nav-centre) ──────────────────────────────────────────────────────────── */

function Nav({ lang, onRegistro, ir }) {
  return (
    <header className="nav nav--centre">
      <div className="wrap nav__bar">
        {/* Primera parada del tabulador, oculto hasta que recibe el foco. */}
        <a className="skip-link" href="#top">{t(['Saltar al contenido', 'Skip to content'], lang)}</a>
        <a className="nav__logo" href="#top" onClick={ir(ROUTE_PATHS.HOME ?? '/')}>
          <img
            className="marca-blang"
            src="/marca/blang.webp"
            width="329"
            height="160"
            alt="BLANG English Academy"
          />
        </a>
        <nav className="nav__links" aria-label={t(['Principal', 'Main'], lang)}>
          <div className="nav__item">
            <a className="nav__link" href="#plataforma">{t(['La plataforma', 'The platform'], lang)}</a>
          </div>
          <div className="nav__item">
            <a className="nav__link" href="#programas">{t(['Programas', 'Programs'], lang)}</a>
          </div>
          <div className="nav__item">
            <a className="nav__link" href="#precios">{t(['Precios', 'Pricing'], lang)}</a>
          </div>
          <div className="nav__item">
            <a className="nav__link" href="#preguntas">{t(['Preguntas', 'Questions'], lang)}</a>
          </div>
        </nav>
        <div className="nav__actions">
          <a className="nav__link" href="/#/nivel-ingles" onClick={ir(ROUTE_PATHS.LEVEL_TEST)}>
            {t(['Conoce tu nivel', 'Find your level'], lang)}
          </a>
          <a className="btn btn--primary" href="#precios" onClick={onRegistro}>
            {t(['Crear mi cuenta', 'Create my account'], lang)}
          </a>
        </div>
        <button className="nav__toggle" type="button" aria-expanded="false" aria-label={t(['Menú', 'Menu'], lang)}>
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
            <path d="M2 5h14M2 13h14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        </button>
      </div>
    </header>
  );
}

/* ── HÉROE (centred) ──────────────────────────────────────────────────────────── */

function Hero({ lang, onRegistro, ir }) {
  return (
    <section className="hero hero--centred" data-enter aria-labelledby="hero-h">
      <div className="wrap"><div className="hero-text">
        <div className="hero__c">
          <a className="pill" href="#precios">
            <span>{t(['25% en tu primer mes', '25% off your first month'], lang)}</span>
            <span className="muted">{t(['Ver los precios', 'See the pricing'], lang)}</span>
          </a>
          <h1 id="hero-h">
            {t(['Aprende inglés en tu idioma', 'Learn English in your language'], lang)}
          </h1>
          <p className="hero__lead">
            {t([
              'Cinco cursos, del A1 al C1, con una unidad nueva cada semana. En A1 y A2 te lo explicamos en español.',
              'Five courses, A1 to C1, with a new unit every week. A1 and A2 are explained in Spanish.',
            ], lang)}
          </p>
          <div className="btn-row">
            <a className="btn btn--primary" href="#precios" onClick={onRegistro}>
              {t(['Crear mi cuenta', 'Create my account'], lang)}
            </a>
            <a className="btn btn--secondary" href="/#/nivel-ingles" onClick={ir(ROUTE_PATHS.LEVEL_TEST)}>
              {t(['Hacer el test de nivel', 'Take the level test'], lang)}
            </a>
          </div>
        </div>

        <div className="hero__window hero__window--dibujo">
          <img
            className="ilus ilus--heroe"
            src="/ilustraciones/heroe-correccion.webp"
            width="820"
            height="820"
            alt={t([
              'El profesor de BLANG señala dos frases: «I no am ready», como suele decirse mal, y «I am not ready», como se dice bien',
              'The BLANG teacher points at two sentences: “I no am ready”, the way it usually comes out wrong, and “I am not ready”, the way it is said right',
            ], lang)}
          />
        </div>
      </div></div>
    </section>
  );
}
/**
 * La ventana del héroe: la práctica con IA, que es la superficie del producto
 * que más se usa y la que mejor se entiende de un vistazo.
 *
 * Es el fragmento `chat` del kit (assets/ui/chat), reescrito con contenido de
 * verdad: el error que más cometen los hispanohablantes con el verbo TO BE en
 * la unidad 3 del A1, y la corrección que da la plataforma. No se usa el mock
 * `d-win` de las demos del kit porque su CSS vive en layout/demo.css, que el
 * propio kit marca como «solo para las páginas de ejemplo».
 */
function VentanaUnidad({ lang }) {
  return (
    <div className="stage stage--fade-b">
      <div className="at-rise to-edge fit" style={{ '--fit-max': '400px' }}>
        <div className="ui ui-panel ui-chat" data-ui="chat" aria-hidden="true">
          <div className="ui-head">
            <span className="ui-agent" />
            <div className="ui-title">{t(['Práctica con IA', 'AI practice'], lang)}</div>
            <span className="ui-chat__online">A1 · {t(['Unidad 3', 'Unit 3'], lang)}</span>
            <span className="ui-spacer" />
          </div>
          <div className="ui-chat__body">
            <div className="ui-chat__day">{t(['Hoy, 9:41', 'Today, 9:41'], lang)}</div>
            <div className="ui-msg ui-msg--me" data-chat-q>
              <span className="ui-msg__text">I no am ready for the test.</span>
            </div>
            <div className="ui-msg ui-msg--bot" data-chat-a>
              <span className="ui-agent ui-msg__av" />
              <span className="ui-msg__col">
                <span className="ui-chat__answer">
                  {t(['Casi. El ', 'Almost. The '], lang)}<b>not</b>
                  {t([' va después del verbo: ', ' goes after the verb: '], lang)}
                  <b>I am not ready</b>
                  {t(['. Al hablar se junta: I’m not.', '. In speech it joins up: I’m not.'], lang)}
                </span>
                <span className="ui-chat__srcs">
                  <span className="ui-chat__src">
                    <svg className="ui-icon" viewBox="0 0 16 16"><path d="M4 2.5h5l3 3v8H4z" /><path d="M9 2.5v3h3" /></svg>
                    {t(['Unidad 3 · gramática', 'Unit 3 · grammar'], lang)}
                  </span>
                  <span className="ui-chat__src">
                    <svg className="ui-icon" viewBox="0 0 16 16"><path d="M2.5 8h11" /><path d="M9.5 4 13.5 8l-4 4" /></svg>
                    {t(['Verbo TO BE', 'Verb TO BE'], lang)}
                  </span>
                </span>
              </span>
            </div>
            <div className="ui-msg ui-msg--me">
              <span className="ui-msg__text">{t(['¡Ahora sí! Gracias.', 'Got it now, thanks!'], lang)}</span>
            </div>
          </div>
          <div className="ui-chat__input">
            <span className="ui-chat__ph">{t(['Escribe tu respuesta', 'Write your answer'], lang)}</span>
            <span className="ui-chat__send">
              <svg viewBox="0 0 16 16" width="14" height="14">
                <path d="M8 13V3.5M3.8 7.5 8 3.3l4.2 4.2" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── LA PLATAFORMA (app-frame) ──────────────────────────────────────────────────────────── */

function Plataforma({ lang }) {
  return (
    <section className="section" id="plataforma" style={{ '--h': 1 }} aria-labelledby="plataforma-h">
      <div className="wrap">
        <div className="section-head">
          <h2 id="plataforma-h">
            {t(['El curso entero, abierto desde el primer día.', 'The whole course, open from day one.'], lang)}
          </h2>
          <p>
              {t([
                'Las catorce unidades del A1 están ahí; una se desbloquea cada semana para que nadie corra.',
                'All fourteen A1 units are there; one unlocks each week so nobody rushes.',
              ], lang)}
          </p>
        </div>
        <div
          className="ui app fill"
          role="img"
          data-ui-pause-host
          aria-label={t([
            'La lista de las catorce unidades del curso A1 junto a la unidad abierta, con su regla de gramática marcada',
            'The list of the fourteen A1 units beside the open unit, with its grammar rule marked',
          ], lang)}
        >
          <div className="app__pane app__pane--list"><ListaUnidades lang={lang} /></div>
          <div className="app__pane app__pane--open" data-ui-loop><UnidadAbierta lang={lang} /></div>
        </div>
      </div>
    </section>
  );
}

/** El panel izquierdo del marco: las catorce unidades del A1. */
function ListaUnidades({ lang }) {
  const filas = [
    ['01', 'AL', t(['El alfabeto y los saludos', 'The alphabet and greetings'], lang), 'done', t(['Terminada', 'Finished'], lang)],
    ['02', 'NU', t(['Los números del 1 al 100', 'Numbers 1 to 100'], lang), 'done', t(['Terminada', 'Finished'], lang)],
    ['03', 'PR', t(['Presentarse · verbo TO BE', 'Introducing yourself · verb TO BE'], lang), 'work', t(['En curso', 'In progress'], lang)],
    ['04', 'FA', t(['Mi familia · TO BE en pregunta', 'My family · TO BE in questions'], lang), 'open', t(['Lunes', 'Monday'], lang)],
    ['05', 'CA', t(['La casa · there is, there are', 'The house · there is, there are'], lang), 'open', t(['Semana 5', 'Week 5'], lang)],
    ['06', 'CO', t(['Los colores y la ropa', 'Colours and clothes'], lang), 'open', t(['Semana 6', 'Week 6'], lang)],
    ['07', 'RU', t(['La rutina · presente simple', 'Routine · present simple'], lang), 'open', t(['Semana 7', 'Week 7'], lang)],
    ['08', 'CI', t(['La ciudad · preposiciones', 'The city · prepositions'], lang), 'open', t(['Semana 8', 'Week 8'], lang)],
    ['09', 'CM', t(['La comida · contables', 'Food · countables'], lang), 'open', t(['Semana 9', 'Week 9'], lang)],
    ['10', 'TI', t(['El tiempo · la hora', 'Weather · telling the time'], lang), 'open', t(['Semana 10', 'Week 10'], lang)],
  ];

  return (
    <div className="ui ui-panel ui-win" data-ui="window" data-open="Abierta" data-work="En curso" data-done="Terminada">
      <div className="ui-win__bar">
        <span className="ui-dots" aria-hidden="true"><i /><i /><i /></span>
        <span className="ui-win__crumb">BLANG <i>/</i> <b>A1</b></span>
        <span className="ui-spacer" />
      </div>
      <div className="ui-win__body">
        <nav className="ui-win__side" aria-hidden="true">
          <span className="ui-win__nav is-on">{t(['Unidades', 'Units'], lang)}<em>14</em></span>
          <span className="ui-win__nav">{t(['Vocabulario', 'Vocabulary'], lang)}<em>312</em></span>
          <span className="ui-win__nav">{t(['Escucha', 'Listening'], lang)}<em>28</em></span>
          <span className="ui-win__label">{t(['Cursos', 'Courses'], lang)}</span>
          <span className="ui-win__nav"><span className="ui-win__hash">#</span>A2</span>
          <span className="ui-win__nav"><span className="ui-win__hash">#</span>B1</span>
        </nav>
        <div className="ui-win__main">
          <div className="ui-win__cols" aria-hidden="true">
            <span>{t(['Unidad', 'Unit'], lang)}</span>
            <span>{t(['Tema', 'Topic'], lang)}</span>
            <span>{t(['Estado', 'Status'], lang)}</span>
            <span>{t(['Se abre', 'Opens'], lang)}</span>
          </div>
          <ul className="ui-win__rows">
            {filas.map(([n, ini, tema, estado, cuando]) => (
              <li className="ui-win__row" data-row key={n}>
                <span className="ui-avatar" data-tone={(Number(n) % 5) + 1}>{ini}</span>
                <span className="ui-win__who">{t(['Unidad ', 'Unit '], lang)}{n}</span>
                <span className="ui-win__sub">{tema}</span>
                <span
                  className={`ui-win__st${estado === 'done' ? ' is-done' : estado === 'work' ? ' is-you' : ''}`}
                  data-st
                >
                  {estado === 'done' ? t(['Terminada', 'Finished'], lang) : estado === 'work' ? t(['En curso', 'In progress'], lang) : t(['Cerrada', 'Locked'], lang)}
                </span>
                <span className="ui-win__age">{cuando}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

/** El panel derecho: la unidad abierta por su regla de gramática. */
function UnidadAbierta({ lang }) {
  return (
    <div className="ui ui-doc" data-ui="doc">
      <article className="ui-doc__page">
        <div className="ui-doc__label">{t(['A1 · Unidad 3 · Paso 1 de 5', 'A1 · Unit 3 · Step 1 of 5'], lang)}</div>
        <div className="ui-doc__title">{t(['Gramática · el verbo TO BE', 'Grammar · the verb TO BE'], lang)}</div>
        <div className="ui-doc__text">
          {t(['En inglés el verbo ', 'In English the verb '], lang)}
          <mark className="ui-doc__mark is-on">to be</mark>
          {t([' cambia con la persona: I am, you are, he is. En español el «yo soy» ya lleva la persona dentro; en inglés el pronombre nunca se cae.', ' changes with the person: I am, you are, he is. In Spanish the person is inside the verb; in English the pronoun never drops.'], lang)}
        </div>
        <div className="ui-doc__text">
          I <b>am</b> from Colombia. · She <b>is</b> my teacher. · They <b>are</b> students.
        </div>
        <div className="ui-doc__text">
          {t(['Para negar basta añadir ', 'To make it negative just add '], lang)}
          <mark
            className="ui-doc__mark"
            data-kind={t(['Ojo', 'Careful'], lang)}
            data-msg={t(['No se dice «I no am»: el not va después del verbo.', 'Not “I no am”: the not comes after the verb.'], lang)}
            data-where={t(['Unidad 3 · gramática', 'Unit 3 · grammar'], lang)}
          >not</mark>
          {t([' detrás: I am not ready. En la lengua hablada se junta: I’m not.', ' after it: I am not ready. In speech it joins up: I’m not.'], lang)}
        </div>
        <div className="ui-doc__text">
          {t(['La pregunta da la vuelta al orden: Are you from Bogotá? Is she your teacher?', 'A question flips the order: Are you from Bogotá? Is she your teacher?'], lang)}
        </div>
        <div className="ui-doc__text">
          {t(['Hasta la unidad 14 no entra ningún otro verbo. Todo el curso A1 se construye sobre este.', 'No other verb comes in before unit 14. The whole A1 course is built on this one.'], lang)}
        </div>
      </article>
      <aside className="ui-doc__note ui-panel is-on" aria-live="polite">
        <div className="ui-doc__kind"><span className="ui-doc__dot" /><span data-doc-kind>{t(['En español', 'In Spanish'], lang)}</span></div>
        <div className="ui-doc__msg" data-doc-msg>
          {t(['En A1 y A2 la explicación va en tu idioma.', 'In A1 and A2 the explanation is in your language.'], lang)}
        </div>
        <div className="ui-doc__where" data-doc-where>{t(['Desde B1, todo en inglés', 'From B1 on, all in English'], lang)}</div>
      </aside>
    </div>
  );
}

/* ── PROGRAMAS ──────────────────────────────────────────────────────────── */

function Programas({ lang, ir }) {
  return (
    <section className="section" id="programas" style={{ '--h': 1 }} aria-labelledby="programas-h">
      <div className="wrap">
        <div className="section-head cabecera--ilus">
          <h2 id="programas-h">
            {t(['Dos idiomas, cada uno con su puerta.', 'Two languages, each with its own door.'], lang)}
          </h2>
          <p>
              {t([
                'El de inglés se parte en tres módulos por edad, cada uno con su ritmo.',
                'The English one splits into three modules by age, each at its own pace.',
              ], lang)}
          </p>
          <img
            className="ilus ilus--cabecera"
            src="/ilustraciones/dos-idiomas.webp"
            width="820"
            height="820"
            alt={t([
              'El profesor de BLANG entre dos puertas, una marcada EN y otra marcada ES, invitando a elegir una',
              'The BLANG teacher between two doors, one marked EN and one marked ES, inviting you to pick one',
            ], lang)}
          />
        </div>
        <div className="grid">
          <article className="card span-6">
            <span className="cod" aria-hidden="true">EN</span>
            <h3>{t(['Inglés para hispanohablantes', 'English for Spanish speakers'], lang)}</h3>
            <p>
              {t([
                'Del A1 al C1. En los dos primeros niveles se explica en español; desde B1, todo en inglés.',
                'A1 to C1. The first two levels are explained in Spanish; from B1, all in English.',
              ], lang)}
            </p>
            <Escalera lang={lang} />
            <p className="t-small">
              {t([
                'Tres módulos por edad: niños desde 8, jóvenes desde 14, adultos desde 18.',
                'Three modules by age: kids from 8, teens from 14, adults from 18.',
              ], lang)}
            </p>
            <a className="btn btn--secondary" href="/#/ingles" onClick={ir(ROUTE_PATHS.ENGLISH_HUB)}>
              {t(['Ver el curso de inglés', 'See the English course'], lang)}
            </a>
          </article>
          <article className="card span-6">
            <span className="cod" aria-hidden="true">ES</span>
            <h3>{t(['Español para extranjeros', 'Spanish for foreigners'], lang)}</h3>
            <p>
              {t([
                'Inmersión desde la primera clase. Primero entender —leer y escuchar—, después producir: hablar y escribir.',
                'Immersion from the first class. Comprehension first — reading and listening — then production: speaking and writing.',
              ], lang)}
            </p>
            <Fases lang={lang} />
            <p className="t-small">
              {t(['El plan se pide sin crear cuenta.', 'Asked for without creating an account.'], lang)}
            </p>
            <a className="btn btn--secondary" href="/#/espanol" onClick={ir(ROUTE_PATHS.SPANISH)}>
              {t(['Ver el curso de español', 'See the Spanish course'], lang)}
            </a>
          </article>
        </div>
      </div>
    </section>
  );
}

/**
 * La escalera de niveles: el contenido real del curso, no un adorno.
 * Hasta A2 la explicación va en español; desde B1, toda la clase en inglés.
 */
function Escalera({ lang }) {
  const niveles = [
    ['A1', t(['Desde cero', 'From scratch'], lang), 'es'],
    ['A2', t(['Elemental', 'Elementary'], lang), 'es'],
    ['B1', t(['Intermedio', 'Intermediate'], lang), 'en'],
    ['B2', t(['Interm. alto', 'Upper interm.'], lang), 'en'],
    ['C1', t(['Avanzado', 'Advanced'], lang), 'en'],
  ];
  return (
    <div className="ui ui-panel niveles" aria-hidden="true">
      {niveles.map(([n, nombre, idioma]) => (
        <span className="niveles__fila" key={n}>
          <b>{n}</b>
          <span>{nombre}</span>
          <em data-idioma={idioma}>
            {idioma === 'es'
              ? t(['Explicado en español', 'Explained in Spanish'], lang)
              : t(['100% en inglés', '100% in English'], lang)}
          </em>
        </span>
      ))}
    </div>
  );
}

/** Las dos fases del método de español. */
function Fases({ lang }) {
  return (
    <div className="ui ui-panel fases" aria-hidden="true">
      <span className="fases__f">
        <b>1</b>
        <span>{t(['Comprensión', 'Comprehension'], lang)}</span>
        <em>{t(['Lectura y escucha', 'Reading and listening'], lang)}</em>
      </span>
      <span className="fases__linea" />
      <span className="fases__f">
        <b>2</b>
        <span>{t(['Producción', 'Production'], lang)}</span>
        <em>{t(['Habla y escritura', 'Speaking and writing'], lang)}</em>
      </span>
    </div>
  );
}

/* ── LA UNIDAD, PASO A PASO (iris-opens sobre la banda oscura) ──────────────────────────────────────────────────────────── */

function Unidad({ lang, ir }) {
  const pasos = [
    [t(['Gramática', 'Grammar'], lang), t(['La regla, con sus ejemplos. Hasta A2 se explica en español.', 'The rule with its examples. Up to A2 it is explained in Spanish.'], lang)],
    [t(['Vocabulario', 'Vocabulary'], lang), t(['Las palabras de la unidad, con su pronunciación.', 'The unit’s words, with their pronunciation.'], lang)],
    [t(['Lectura', 'Reading'], lang), t(['Un texto donde esa gramática aparece de verdad.', 'A text where that grammar actually turns up.'], lang)],
    [t(['Escucha', 'Listening'], lang), t(['Audio a velocidad real, con la transcripción detrás.', 'Audio at real speed, with the transcript behind it.'], lang)],
    [t(['Práctica con IA', 'AI practice'], lang), t(['Conversación escrita y hablada que corrige al momento.', 'Written and spoken conversation, corrected as you go.'], lang), '/iconos/openai.svg', 'OpenAI'],
  ];

  return (
    <section
      className="section ground-inverse"
      id="unidad"
      style={{ '--h': 1, '--hm': 2 }}
      data-moment="iris-opens"
      aria-labelledby="unidad-h"
    >
      <div className="wrap">
        <div className="section-head">
          <h2 id="unidad-h">
            {t(['Cada unidad recorre cinco pasos, siempre en el mismo orden.', 'Every unit runs through five steps, always in the same order.'], lang)}
          </h2>
          <p>
              {t([
                'Una unidad por semana: el orden es lo que hace que la gramática de la semana pasada vuelva en la lectura de esta.',
                'One unit a week: the order is what brings last week’s grammar back into this week’s reading.',
              ], lang)}
          </p>
          <a className="link" href="/#/ingles" onClick={ir(ROUTE_PATHS.ENGLISH_HUB)}>
            {t(['Ver el temario completo del A1', 'See the full A1 syllabus'], lang)}
          </a>
        </div>
        <ol className="grid">
          {pasos.map(([nombre, texto, icono, marca], i) => (
            <li className="card span-4" key={nombre}>
              <span className="step-num" aria-hidden="true">{i + 1}</span>
              <h3>{nombre}</h3>
              <p>{texto}</p>
              {icono ? <img loading="lazy" className="ic ic-32 ic-ink paso__ic" src={icono} alt={marca} width="32" height="32" /> : null}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ── CIFRAS (counter-rolls) ──────────────────────────────────────────────────────────── */

function Cifras({ lang }) {
  const cifras = [
    ['5', t(['cursos, del A1 al C1', 'courses, A1 to C1'], lang)],
    ['14', t(['unidades en el curso A1', 'units in the A1 course'], lang)],
    ['30', t(['preguntas en el test de nivel', 'questions in the level test'], lang)],
    ['132', t(['temas en Inglés para el Mundo Real', 'topics in English for the Real World'], lang)],
  ];

  return (
    <section
      className="section statement"
      id="cifras"
      style={{ '--h': 1 }}
      data-moment="counter-rolls"
      aria-labelledby="cifras-h"
    >
      <div className="wrap">
        <div className="section-head cabecera--ilus">
          <h2 id="cifras-h">{t(['El temario del curso A1, en números', 'The A1 course syllabus, in numbers'], lang)}</h2>
          <img
            className="ilus ilus--cabecera"
            src="/ilustraciones/niveles.webp"
            width="820"
            height="820"
            alt={t([
              'El profesor de BLANG subiendo cinco escalones dibujados, marcados A1, A2, B1, B2 y C1',
              'The BLANG teacher climbing five drawn steps marked A1, A2, B1, B2 and C1',
            ], lang)}
          />
        </div>
        <dl className="stats">
          {cifras.map(([n, texto]) => (
            <div key={texto}>
              <dt>{texto}</dt>
              <dd className="t-stat" data-m-count>{n}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

/* ── PRECIOS ──────────────────────────────────────────────────────────── */

function Precios({ lang, onRegistro, ir }) {
  return (
    <section className="section" id="precios" style={{ '--h': 1, '--hm': 2 }} aria-labelledby="precios-h">
      <div className="wrap">
        <div className="section-head cabecera--ilus">
          <h2 id="precios-h">
            {t(['Un plan para los cursos; las clases con profesor van aparte.', 'One plan for the courses; classes with a teacher are separate.'], lang)}
          </h2>
          <p>
              {t([
                'Crear la cuenta es gratis; el plan se pide desde tu panel.',
                'Creating the account is free; you ask for the plan from your dashboard.',
              ], lang)}
          </p>
          <img
            loading="lazy"
            className="ilus ilus--cabecera"
            src="/ilustraciones/clases.webp"
            width="820"
            height="820"
            alt={t([
              'El profesor de BLANG dando una clase por videollamada a un alumno que saluda desde la pantalla del portátil',
              'The BLANG teacher giving a video class to a student waving from the laptop screen',
            ], lang)}
          />
        </div>
        <div className="grid">
          <article className="card card--plan span-6">
            <p className="herramientas" aria-hidden="true">
              <img loading="lazy" className="ic ic-24 ic-ink" src="/iconos/openai.svg" alt="" width="24" height="24" />
              <img loading="lazy" className="ic ic-24" src="/iconos/paypal.svg" alt="" width="20" height="24" />
            </p>
            <h3>{t(['Plan mensual de los cursos', 'Monthly course plan'], lang)}</h3>
            <p className="price">
              <span className="t-stat">{formatCOP(MENSUAL.cop)} COP</span>
              <span className="muted">{t([`al mes · unos ${MENSUAL.usd} USD`, `a month · about ${MENSUAL.usd} USD`], lang)}</span>
            </p>
            <ul className="checks">
              <li>{t(['25% de descuento el primer mes', '25% off the first month'], lang)}</li>
              <li>{t(['Los cinco cursos, del A1 al C1', 'All five courses, A1 to C1'], lang)}</li>
              <li>{t(['Práctica con IA en cada unidad', 'AI practice in every unit'], lang)}</li>
            </ul>
            <a className="btn btn--primary" href="#precios" onClick={onRegistro}>
              {t(['Crear mi cuenta', 'Create my account'], lang)}
            </a>
          </article>
          <article className="card card--plan span-6">
            <p className="herramientas" aria-hidden="true">
              <img loading="lazy" className="ic ic-24 ic-land" src="/iconos/google-meet.svg" alt="" width="24" height="19" />
              <img loading="lazy" className="ic ic-24" src="/iconos/whatsapp.svg" alt="" width="24" height="24" />
            </p>
            <h3>{t(['Clases 1 a 1 con profesor', 'One-to-one classes'], lang)}</h3>
            <p className="price">
              <span className="t-stat">{t(['Desde ', 'From '], lang)}{formatCOP(CON_PROFE?.cop ?? 0)} COP</span>
              <span className="muted">{t(['al mes · según días y horas', 'a month · by days and hours'], lang)}</span>
            </p>
            <ul className="checks">
              <li>{t(['El día y la franja que elijas', 'The day and slot you pick'], lang)}</li>
              <li>{t(['Por Google Meet, en inglés o en español', 'On Google Meet, in English or Spanish'], lang)}</li>
            </ul>
            <a className="btn btn--secondary" href="/#/ingles" onClick={ir(ROUTE_PATHS.ENGLISH_HUB)}>
              {t(['Armar mi plan de clases', 'Build my class plan'], lang)}
            </a>
          </article>
        </div>
      </div>
    </section>
  );
}

/* ── PREGUNTAS ──────────────────────────────────────────────────────────── */

function Preguntas({ lang }) {
  const onWhatsApp = () =>
    openWhatsApp(
      lang === "en"
        ? "Hi! I have a question about the BLANG courses."
        : "¡Hola! Tengo una duda sobre los cursos de BLANG."
    );
  const qa = [
    [
      t(['¿Cómo pago?', 'How do I pay?'], lang),
      t([
        'Por transferencia bancaria o por PayPal. Abrimos el acceso en máximo 48 horas hábiles.',
        'By bank transfer or PayPal. We open access within 48 business hours.',
      ], lang),
    ],
    [
      t(['¿Puedo cancelar cuando quiera?', 'Can I cancel whenever I want?'], lang),
      t([
        'Sí. No hay contrato ni permanencia: cancelas desde tu perfil.',
        'Yes. No contract, no tie-in: you cancel from your profile.',
      ], lang),
    ],
    [
      t(['¿Tengo que saber algo para empezar?', 'Do I need to know anything to start?'], lang),
      t([
        'No. El A1 empieza por el alfabeto. Si ya sabes algo, el test de nivel te dice por dónde entrar: 30 preguntas, diez minutos.',
        'No. A1 starts with the alphabet. If you know some, the level test says where to come in: 30 questions, ten minutes.',
      ], lang),
    ],
  ];

  return (
    <section className="section" id="preguntas" aria-labelledby="preguntas-h">
      <div className="wrap">
        <div className="section-head cabecera--ilus">
          <h2 id="preguntas-h">{t(['Preguntas sobre el plan y los cursos', 'Questions about the plan and the courses'], lang)}</h2>
          <img
            loading="lazy"
            className="ilus ilus--cabecera"
            src="/ilustraciones/dudas.webp"
            width="820"
            height="820"
            alt={t([
              'El profesor de BLANG mirando el móvil con un mensaje recién llegado',
              'The BLANG teacher looking at his phone with a message just in',
            ], lang)}
          />
        </div>
        <div className="faq">
          {qa.map(([q, a]) => (
            <details key={q}>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
        {/* El canal real por el que BLANG responde. El icono es la marca de
            WhatsApp, no un dibujo; el dibujo que va al lado es el personaje
            de la casa, contestando. */}
        <p className="faq__mas">
          <img loading="lazy" className="ic ic-40" src="/iconos/whatsapp.svg" alt="WhatsApp" width="40" height="40" />
          <button type="button" className="btn btn--secondary" onClick={onWhatsApp}>
            {t(['Escríbenos por WhatsApp', 'Write to us on WhatsApp'], lang)}
          </button>
        </p>
      </div>
    </section>
  );
}

/* ── CIERRE (close-type sobre footer-dark) ──────────────────────────────────────────────────────────── */

function Cierre({ lang, onRegistro, ir }) {
  return (
    <footer className="footer closing footer--dark ground-inverse" aria-labelledby="cierre-h">
      <div className="wrap">
        <div className="closing__cta close--type">
          <h2 id="cierre-h">{t(['Empieza por el A1 esta semana', 'Start A1 this week'], lang)}</h2>
          <p className="t-small muted">
            {t([
              'Crear la cuenta es gratis. El plan se pide desde tu panel.',
              'Creating the account is free. You ask for the plan from your dashboard.',
            ], lang)}
          </p>
          <a className="btn btn--primary btn--xl btn--wide" href="#precios" onClick={onRegistro}>
            {t(['Crear mi cuenta', 'Create my account'], lang)}
            <svg className="m-arrow" viewBox="0 0 12 12" aria-hidden="true">
              <path className="m-arrow__stem" d="M1 6h8" />
              <path className="m-arrow__head" d="M4.5 2.5 8 6l-3.5 3.5" />
            </svg>
          </a>
          <img
            loading="lazy"
            className="ilus ilus--cierre"
            src="/ilustraciones/cierre.webp"
            width="820"
            height="820"
            alt={t([
              'El profesor de BLANG abriendo una puerta e invitando a pasar',
              'The BLANG teacher holding a door open, waving you in',
            ], lang)}
          />
        </div>
        <div className="closing__links">
          <div className="grid">
            <div className="span-6 stack-5">
              <a className="footer__mark" href="#top">
                <img
                  className="marca-blang marca-blang--pie"
                  src="/marca/blang.webp"
                  width="329"
                  height="160"
                  alt="BLANG English Academy"
                />
              </a>
            </div>
            <div className="span-3 start-7 footer__col">
              <h4>{t(['Cursos', 'Courses'], lang)}</h4>
              <ul>
                <li><a href="/#/ingles" onClick={ir(ROUTE_PATHS.ENGLISH_HUB)}>{t(['Inglés', 'English'], lang)}</a></li>
                <li><a href="/#/espanol" onClick={ir(ROUTE_PATHS.SPANISH)}>{t(['Español', 'Spanish'], lang)}</a></li>
                <li><a href="/#/nivel-ingles" onClick={ir(ROUTE_PATHS.LEVEL_TEST)}>{t(['Test de nivel', 'Level test'], lang)}</a></li>
              </ul>
            </div>
            <div className="span-3 footer__col">
              <h4>BLANG</h4>
              <ul>
                <li><a href="/#/faq" onClick={ir(ROUTE_PATHS.FAQ)}>{t(['Preguntas frecuentes', 'FAQ'], lang)}</a></li>
                <li><a href="/#/terms" onClick={ir(ROUTE_PATHS.TERMS)}>{t(['Términos', 'Terms'], lang)}</a></li>
                <li><a href="/#/privacy" onClick={ir(ROUTE_PATHS.PRIVACY)}>{t(['Privacidad', 'Privacy'], lang)}</a></li>
              </ul>
            </div>
          </div>
          <div className="footer__legal">
            <span>© 2026 BLANG English Academy</span>
            <span>blangenglishlearning@blangenglish.com</span>
          </div>
        </div>
      </div>
    </footer>
  );
}

