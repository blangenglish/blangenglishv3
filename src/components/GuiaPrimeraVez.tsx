// @ts-nocheck
/**
 * Guía de primera vez.
 *
 * Un botón «?» fijo abajo a la derecha que abre una tarjeta corta explicando
 * por dónde empezar. No es un tour ni un modal que bloquee la entrada: quien
 * ya sabe moverse no lo abre nunca y la página se comporta igual que antes.
 *
 * Tres decisiones a propósito:
 *
 * 1. **No se abre solo.** Un modal al entrar es justo lo que hace que la gente
 *    cierre sin leer. En la primera visita aparece un globito discreto al lado
 *    del botón y nada más; el visitante decide.
 * 2. **Cinco bloques plegados.** Cada uno cuenta qué contiene una parte de la
 *    web y lleva su botón para irse ya allí. Plegados caben los cinco títulos
 *    en pantalla —que ya son el mapa del sitio— y el visitante abre solo el
 *    que le interesa, en vez de tragarse mil pixeles de texto seguidos.
 * 3. **Los bloques viven en el código**, no en la base. Describen cómo está
 *    montado el sitio y cuánto cuesta; si eso cambia, cambia con el código, y
 *    los precios salen de `precios.ts` para no quedarse viejos. Lo que sí se
 *    edita desde el panel son el título, el subtítulo y el encendido/apagado.
 */
import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { X, ChevronRight, ChevronDown, MessageCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ROUTE_PATHS } from '@/lib/index';
import { tx, withDefaults } from '@/lib/pageSections';
import { openWhatsApp } from '@/lib/whatsapp';
import { AUTOESTUDIO_PRECIOS_BASE, cotizacionDePlan, formatCOP } from '@/lib/precios';

/** Marca de «ya lo vio» para no repetir el globito en cada visita. */
const CLAVE_VISTA = 'blang_guia_vista';

/** Cuánto espera el globito antes de asomarse, para no competir con el hero. */
const RETRASO_GLOBITO = 2800;

const MENSAJE_WHATSAPP =
  '¡Hola BLANG English! Estoy mirando la página por primera vez y quiero que me '
  + 'cuenten cómo funciona, por favor.';

/* ── Precios ───────────────────────────────────────────────────────────────
   Salen de `precios.ts`, que es la única fuente de verdad del proyecto. Si
   aquí se copiaran a mano, el día que suban se quedaría una cifra vieja en la
   guía diciéndole al visitante algo que no es. */
const MENSUAL = AUTOESTUDIO_PRECIOS_BASE.mensual;
const CON_PROFE = cotizacionDePlan('mensual-profesor');

/**
 * Qué hay en cada parte de la web. `accion` es lo que hace el botón:
 *  - `ruta`     → navega dentro de la web
 *  - `registro` → abre el modal de registro
 *
 * Todo lo que se afirma aquí sale de lo que ya dicen las propias páginas
 * (el hub de inglés, «Los 5 pasos», «¿Cómo funciona el pago?» y las
 * preguntas frecuentes). Si cambia lo de allá, hay que cambiarlo aquí.
 */
const PASOS = [
  {
    emoji: '🌍',
    titulo: { es: 'Dos programas, dos páginas', en: 'Two programs, two pages' },
    texto: {
      es: 'Inglés para hispanohablantes y español para extranjeros. El de inglés se divide en tres módulos: niños (8–13), jóvenes (14–17) y adultos.',
      en: 'English for Spanish speakers and Spanish for foreigners. English is split into three modules: kids (8–13), teens (14–17) and adults.',
    },
    // Sin banderas a propósito: en Windows los emoji de bandera salen como
    // dos letras sueltas («GB», «ES») y quedan feos.
    botones: [
      { etiqueta: { es: 'Ver inglés', en: 'See English' }, ruta: ROUTE_PATHS.ENGLISH_HUB },
      { etiqueta: { es: 'Ver español', en: 'See Spanish' }, ruta: ROUTE_PATHS.SPANISH },
    ],
  },
  {
    emoji: '🎯',
    titulo: { es: 'El test de nivel', en: 'The level test' },
    texto: {
      es: '30 preguntas de vocabulario, gramática, lectura y escucha; unos 10 minutos. Gratis, sin registrarte y con el resultado al momento: te dice si vas por A1, A2, B1…',
      en: '30 questions on vocabulary, grammar, reading and listening; about 10 minutes. Free, no sign-up, and the result comes right away: A1, A2, B1…',
    },
    botones: [
      { etiqueta: { es: 'Hacer el test', en: 'Take the test' }, ruta: ROUTE_PATHS.LEVEL_TEST },
    ],
  },
  {
    emoji: '📚',
    titulo: { es: 'Qué hay dentro de un curso', en: 'What a course contains' },
    texto: {
      es: 'Cinco cursos, del A1 al C1. Avanzas una unidad por semana y cada unidad recorre cinco pasos: gramática, vocabulario, lectura, escucha y práctica con inteligencia artificial. En A1 y A2 las explicaciones van en español; desde B1, todo en inglés.',
      en: 'Five courses, A1 to C1. One unit per week, and each unit runs through five steps: grammar, vocabulary, reading, listening and AI practice. A1 and A2 are explained in Spanish; from B1 on, everything is in English.',
    },
    botones: [],
  },
  {
    emoji: '💳',
    titulo: { es: 'Cuánto cuesta y cómo se paga', en: 'Price and payment' },
    texto: {
      es: `Crear la cuenta es gratis. Desde tu panel pides una de dos cosas: 7 días de prueba gratis o el plan mensual, que vale ${formatCOP(MENSUAL.cop)} COP (unos ${MENSUAL.usd} USD) con 25% de descuento el primer mes. En los dos casos revisamos la solicitud, te decimos cómo seguir y te abrimos el acceso en máximo 48 horas hábiles. Sin contrato: cancelas cuando quieras.`,
      en: `Creating the account is free. From your dashboard you ask for one of two things: a 7-day free trial, or the monthly plan at ${formatCOP(MENSUAL.cop)} COP (about ${MENSUAL.usd} USD), 25% off the first month. Either way we review the request, tell you how to carry on, and open your access within 48 business hours. No contract: cancel whenever you like.`,
    },
    botones: [
      { etiqueta: { es: 'Crear mi cuenta', en: 'Create my account' }, accion: 'registro' },
    ],
  },
  {
    emoji: '🎥',
    titulo: { es: 'Las clases en vivo van aparte', en: 'Live classes are separate' },
    texto: {
      es: `Las clases 1 a 1 con profe no entran en el plan mensual: son un servicio adicional desde ${formatCOP(CON_PROFE?.cop ?? 0)} COP al mes, según cuántos días y cuántas horas armes. Eliges el horario y se coordinan por WhatsApp.`,
      en: `One-to-one classes with a teacher are not part of the monthly plan: they are an add-on from ${formatCOP(CON_PROFE?.cop ?? 0)} COP a month, depending on how many days and hours you book. You pick the schedule and arrange it over WhatsApp.`,
    },
    botones: [],
  },
];

export const GUIA_DEFAULT_CONTENT = {
  title: { es: '¿Es tu primera vez en BLANG?', en: 'First time at BLANG?' },
  subtitle: {
    es: 'Qué hay en cada parte y cómo se empieza.',
    en: 'What each part holds, and how to start.',
  },
  nudge: { es: '¿Primera vez aquí?', en: 'First time here?' },
};

export default function GuiaPrimeraVez({ content, lang = 'es', onOpenAuth }) {
  const c = withDefaults(content, GUIA_DEFAULT_CONTENT);
  const navigate = useNavigate();

  const [abierta, setAbierta] = useState(false);
  const [globito, setGlobito] = useState(false);
  /** Qué bloque está desplegado; -1 es «ninguno». */
  const [activo, setActivo] = useState(0);
  const panelRef = useRef(null);
  /** El botón se esconde cuando el pie entra en pantalla: si no, en el móvil
   *  se queda encima de los enlaces del pie y no deja pulsarlos. */
  const [tapaPie, setTapaPie] = useState(false);

  const marcarVista = () => {
    try { localStorage.setItem(CLAVE_VISTA, '1'); } catch (_) { /* modo privado */ }
  };

  // El globito solo en la primera visita, y con retraso. Si localStorage no
  // está disponible se trata como «ya vista»: mejor no insistir que insistir
  // en cada carga.
  useEffect(() => {
    let yaVista = true;
    try { yaVista = localStorage.getItem(CLAVE_VISTA) === '1'; } catch (_) { /* ignore */ }
    if (yaVista) return;

    const t = setTimeout(() => setGlobito(true), RETRASO_GLOBITO);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    const pie = document.querySelector('footer');
    if (!pie || typeof IntersectionObserver === 'undefined') return;
    const vigia = new IntersectionObserver(
      ([e]) => setTapaPie(e.isIntersecting),
      { rootMargin: '0px 0px -40% 0px' },
    );
    vigia.observe(pie);
    return () => vigia.disconnect();
  }, []);

  // Escape cierra, como cualquier diálogo.
  useEffect(() => {
    if (!abierta) return;
    const alPulsar = (e) => { if (e.key === 'Escape') setAbierta(false); };
    window.addEventListener('keydown', alPulsar);
    return () => window.removeEventListener('keydown', alPulsar);
  }, [abierta]);

  // Al abrir, el foco entra en la tarjeta para que el teclado y el lector de
  // pantalla sigan al contenido nuevo.
  useEffect(() => {
    if (abierta && panelRef.current) panelRef.current.focus();
  }, [abierta]);

  const abrir = () => {
    setGlobito(false);
    setActivo(0);   // siempre se vuelve a abrir igual que la primera vez
    setAbierta(true);
    marcarVista();
  };

  const cerrarGlobito = (e) => {
    e.stopPropagation();
    setGlobito(false);
    marcarVista();
  };

  const irA = (ruta) => {
    setAbierta(false);
    navigate(ruta);
  };

  const ejecutar = (boton) => {
    if (boton.accion === 'registro') {
      setAbierta(false);
      onOpenAuth?.('register');
      return;
    }
    if (boton.ruta) irA(boton.ruta);
  };

  return (
    <>
      {/* Fondo. Oscurece lo justo para que la tarjeta destaque y cualquier
          clic fuera la cierre. Va en su propio AnimatePresence porque
          AnimatePresence no mira dentro de un fragmento: con los dos juntos
          se perdería la animación de salida. */}
      <AnimatePresence>
        {abierta && (
          <motion.div
            key="guia-fondo"
            className="fixed inset-0 z-30 bg-black/40"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => setAbierta(false)}
            aria-hidden="true"
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {abierta && (
            <motion.div
              key="guia-panel"
              ref={panelRef}
              tabIndex={-1}
              role="dialog"
              aria-modal="true"
              aria-labelledby="guia-titulo"
              className="fixed z-40 left-3 right-3 bottom-24 sm:left-auto sm:right-6 sm:w-[27rem]
                         max-h-[76vh] overflow-y-auto overscroll-contain
                         rounded-3xl bg-card border border-border shadow-2xl outline-none"
              initial={{ opacity: 0, y: 16, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 16, scale: 0.97 }}
              transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            >
              {/* Cabecera */}
              <div className="surface-brand px-5 py-4 sm:px-6 sm:py-5 relative">
                <button
                  onClick={() => setAbierta(false)}
                  className="absolute top-3 right-3 p-1.5 rounded-full text-white/80
                             hover:text-white hover:bg-white/15 transition-colors"
                  aria-label="Cerrar la guía"
                >
                  <X className="w-4 h-4" />
                </button>
                <h2
                  id="guia-titulo"
                  className="text-xl sm:text-2xl font-black leading-tight text-white pr-8"
                >
                  {tx(c.title, lang)}
                </h2>
                {tx(c.subtitle, lang) && (
                  <p className="text-sm text-white/80 mt-1.5">{tx(c.subtitle, lang)}</p>
                )}
              </div>

              {/* Bloques plegables.
                  Todo abierto a la vez eran mil pixeles de texto: había que
                  rodar sin saber cuánto faltaba. Plegado, los cinco títulos
                  caben de un vistazo —que ya son el mapa de la web— y cada
                  uno se abre solo si interesa. El primero viene abierto para
                  que se entienda que se despliegan. */}
              <ol className="px-5 sm:px-6 py-1">
                {PASOS.map((paso, i) => (
                  <li key={i} className="border-b border-border/70 last:border-0">
                    <button
                      onClick={() => setActivo(activo === i ? -1 : i)}
                      aria-expanded={activo === i}
                      className="w-full flex items-center gap-3 py-3 text-left group"
                    >
                      <span
                        className="shrink-0 w-9 h-9 rounded-full bg-secondary
                                   flex items-center justify-center text-lg leading-none"
                        aria-hidden="true"
                      >
                        {paso.emoji}
                      </span>
                      <span className="flex-1 min-w-0 font-bold text-[15px] text-foreground leading-snug">
                        {tx(paso.titulo, lang)}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 shrink-0 text-muted-foreground transition-transform
                                    ${activo === i ? 'rotate-180' : ''}`}
                        aria-hidden="true"
                      />
                    </button>

                    <AnimatePresence initial={false}>
                      {activo === i && (
                        <motion.div
                          key="cuerpo"
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.22, ease: 'easeOut' }}
                          className="overflow-hidden"
                        >
                          <div className="pl-12 pr-1 pb-4">
                            {/* foreground/75 y no muted-foreground: el gris de
                                la marca (#9CA3AF) se queda en 2,5:1 sobre
                                blanco, por debajo del mínimo legible. Esta
                                tarjeta está para leerse. */}
                            <p className="text-sm text-foreground/75 leading-snug">
                              {tx(paso.texto, lang)}
                            </p>

                            {paso.botones.length > 0 && (
                              <div className="flex flex-wrap gap-2 mt-3">
                                {paso.botones.map((b, j) => (
                                  <Button
                                    key={j}
                                    size="sm"
                                    variant={j === 0 ? 'default' : 'outline'}
                                    className="rounded-full gap-1 h-8 px-3.5 text-xs font-semibold"
                                    onClick={() => ejecutar(b)}
                                  >
                                    {tx(b.etiqueta, lang)}
                                    <ChevronRight className="w-3.5 h-3.5" />
                                  </Button>
                                ))}
                              </div>
                            )}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </li>
                ))}
              </ol>

              {/* Pie: la salida para quien sigue con dudas. Va al final a
                  propósito, para que primero intente los cuatro pasos. */}
              <div className="border-t border-border bg-muted/40 px-5 sm:px-6 py-3.5">
                <p className="text-sm font-semibold text-foreground">
                  {lang === 'en' ? 'Still not sure?' : '¿Te quedó alguna duda?'}
                </p>
                <div className="flex flex-wrap items-center gap-2 mt-2">
                  <Button
                    size="sm"
                    className="rounded-full gap-1.5 h-8 px-3.5 text-xs font-semibold
                               bg-[#25D366] text-white hover:bg-[#25D366]/90"
                    onClick={() => openWhatsApp(MENSAJE_WHATSAPP)}
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    {lang === 'en' ? 'Ask us on WhatsApp' : 'Escríbenos por WhatsApp'}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="rounded-full h-8 px-3 text-xs font-semibold"
                    onClick={() => irA(ROUTE_PATHS.FAQ)}
                  >
                    {lang === 'en' ? 'Common questions' : 'Preguntas frecuentes'}
                  </Button>
                </div>
              </div>
            </motion.div>
        )}
      </AnimatePresence>

      {/* Botón flotante y globito. Van en el mismo contenedor para que el
          globito se coloque solo encima del botón. */}
      <div
        className="fixed bottom-5 left-4 sm:bottom-6 sm:left-6 z-40 flex flex-col items-start gap-2.5 transition-opacity duration-200"
        style={tapaPie && !abierta ? { opacity: 0, pointerEvents: 'none' } : undefined}
        aria-hidden={tapaPie && !abierta ? true : undefined}
      >
        <AnimatePresence>
          {globito && !abierta && (
            <motion.div
              initial={{ opacity: 0, y: 8, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.9 }}
              transition={{ type: 'spring', stiffness: 400, damping: 26 }}
              className="flex items-center gap-2 bg-card border border-border shadow-lg
                         rounded-full pl-4 pr-1.5"
            >
              <button
                onClick={abrir}
                className="text-sm font-semibold text-foreground whitespace-nowrap
                           min-h-[44px] flex items-center"
              >
                {tx(c.nudge, lang)}
              </button>
              <button
                onClick={cerrarGlobito}
                className="w-11 h-11 flex items-center justify-center rounded-full
                           text-muted-foreground hover:text-foreground
                           hover:bg-muted transition-colors"
                aria-label="Ocultar el aviso"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        <button
          onClick={() => (abierta ? setAbierta(false) : abrir())}
          aria-expanded={abierta}
          aria-label={abierta ? 'Cerrar la guía' : '¿Primera vez en BLANG? Abrir la guía'}
          className="w-14 h-14 rounded-full bg-primary text-primary-foreground
                     shadow-xl shadow-primary/25 flex items-center justify-center
                     hover:bg-primary-hover hover:scale-105 active:scale-95
                     transition-all focus-visible:outline-none focus-visible:ring-4
                     focus-visible:ring-primary/30"
        >
          {abierta ? (
            <X className="w-6 h-6" />
          ) : (
            <span className="text-2xl font-black leading-none" aria-hidden="true">?</span>
          )}
        </button>
      </div>
    </>
  );
}
