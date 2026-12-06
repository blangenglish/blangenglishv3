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
 * 2. **Cuatro pasos y se acaba.** El texto está escrito para leerse de un
 *    tirón, no para ser exhaustivo. Cada paso tiene su botón para irse ya a
 *    donde toca, que es lo que de verdad resuelve la duda.
 * 3. **Los pasos viven en el código**, no en la base. Describen cómo está
 *    montado el sitio (qué programas hay, que el test no pide registro, que la
 *    prueba es de 7 días); si eso cambia, cambia con el código. Lo que sí se
 *    edita desde el panel son el título, el subtítulo y el encendido/apagado.
 */
import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { X, ChevronRight, MessageCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ROUTE_PATHS } from '@/lib/index';
import { tx, withDefaults } from '@/lib/pageSections';
import { openWhatsApp } from '@/lib/whatsapp';

/** Marca de «ya lo vio» para no repetir el globito en cada visita. */
const CLAVE_VISTA = 'blang_guia_vista';

/** Cuánto espera el globito antes de asomarse, para no competir con el hero. */
const RETRASO_GLOBITO = 2800;

const MENSAJE_WHATSAPP =
  '¡Hola BLANG English! Estoy mirando la página por primera vez y quiero que me '
  + 'cuenten cómo funciona, por favor.';

/**
 * Los cuatro pasos. `accion` es lo que hace el botón:
 *  - `ruta`     → navega dentro de la web
 *  - `registro` → abre el modal de registro
 */
const PASOS = [
  {
    emoji: '🌍',
    titulo: { es: 'Elige tu idioma', en: 'Pick your language' },
    texto: {
      es: 'Inglés para hispanohablantes o español para extranjeros. Son dos programas aparte.',
      en: 'English for Spanish speakers or Spanish for foreigners. Two separate programs.',
    },
    // Sin banderas a propósito: en Windows los emoji de bandera salen como
    // dos letras sueltas («GB», «ES») y quedan feos.
    botones: [
      { etiqueta: { es: 'Quiero inglés', en: 'I want English' }, ruta: ROUTE_PATHS.ENGLISH_HUB },
      { etiqueta: { es: 'Quiero español', en: 'I want Spanish' }, ruta: ROUTE_PATHS.SPANISH },
    ],
  },
  {
    emoji: '🎯',
    titulo: { es: 'Mira en qué nivel estás', en: 'Find out your level' },
    texto: {
      es: 'Test gratis y sin registrarte. Al terminar sabes si vas por A1, A2, B1…',
      en: 'Free test, no sign-up. At the end you know if you are at A1, A2, B1…',
    },
    botones: [
      { etiqueta: { es: 'Hacer el test', en: 'Take the test' }, ruta: ROUTE_PATHS.LEVEL_TEST },
    ],
  },
  {
    emoji: '🎁',
    titulo: { es: 'Pruébalo 7 días gratis', en: 'Try it free for 7 days' },
    texto: {
      es: 'Creas tu cuenta y entras a la plataforma completa antes de pagar nada.',
      en: 'Create your account and get into the full platform before paying anything.',
    },
    botones: [
      { etiqueta: { es: 'Crear mi cuenta', en: 'Create my account' }, accion: 'registro' },
    ],
  },
  {
    emoji: '📚',
    titulo: { es: 'Así se estudia', en: 'How it works' },
    texto: {
      es: 'Una unidad nueva cada semana, práctica con inteligencia artificial a cualquier hora y clases en vivo cuando las necesites.',
      en: 'A new unit every week, AI practice at any hour, and live classes when you need them.',
    },
    botones: [],
  },
];

export const GUIA_DEFAULT_CONTENT = {
  title: { es: '¿Es tu primera vez en BLANG?', en: 'First time at BLANG?' },
  subtitle: {
    es: 'Te ubicas en menos de un minuto.',
    en: 'You will find your way in under a minute.',
  },
  nudge: { es: '¿Primera vez aquí?', en: 'First time here?' },
};

export default function GuiaPrimeraVez({ content, lang = 'es', onOpenAuth }) {
  const c = withDefaults(content, GUIA_DEFAULT_CONTENT);
  const navigate = useNavigate();

  const [abierta, setAbierta] = useState(false);
  const [globito, setGlobito] = useState(false);
  const panelRef = useRef(null);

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
              className="fixed z-40 left-3 right-3 bottom-24 sm:left-auto sm:right-6 sm:w-[25rem]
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

              {/* Pasos */}
              <ol className="px-5 sm:px-6 py-4 space-y-4">
                {PASOS.map((paso, i) => (
                  <li key={i} className="flex gap-3">
                    {/* El emoji dentro del círculo, no debajo de un número:
                        ahorra una línea por paso y el panel entra entero en
                        pantallas normales sin tener que rodarlo. */}
                    <span
                      className="shrink-0 w-9 h-9 rounded-full bg-secondary
                                 flex items-center justify-center text-lg leading-none"
                      aria-hidden="true"
                    >
                      {paso.emoji}
                    </span>

                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-[15px] text-foreground leading-snug pt-1.5">
                        {tx(paso.titulo, lang)}
                      </p>
                      {/* foreground/75 y no muted-foreground: el gris de la
                          marca (#9CA3AF) se queda en 2,5:1 sobre blanco, por
                          debajo del mínimo legible. Esta tarjeta está para
                          leerse, así que aquí el texto va más oscuro. */}
                      <p className="text-sm text-foreground/75 leading-snug mt-1">
                        {tx(paso.texto, lang)}
                      </p>

                      {paso.botones.length > 0 && (
                        <div className="flex flex-wrap gap-2 mt-2.5">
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
      <div className="fixed bottom-5 right-4 sm:bottom-6 sm:right-6 z-40 flex flex-col items-end gap-2.5">
        <AnimatePresence>
          {globito && !abierta && (
            <motion.div
              initial={{ opacity: 0, y: 8, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.9 }}
              transition={{ type: 'spring', stiffness: 400, damping: 26 }}
              className="flex items-center gap-1 bg-card border border-border shadow-lg
                         rounded-full pl-4 pr-1.5 py-1.5"
            >
              <button
                onClick={abrir}
                className="text-sm font-semibold text-foreground whitespace-nowrap"
              >
                {tx(c.nudge, lang)}
              </button>
              <button
                onClick={cerrarGlobito}
                className="p-1 rounded-full text-muted-foreground hover:text-foreground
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
