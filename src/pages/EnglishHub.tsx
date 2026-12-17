// @ts-nocheck
import { motion } from 'framer-motion';
import { useNavigate, Link } from 'react-router-dom';
import { Layout } from '@/components/Layout';
import PaginaLibro from '@/components/PaginaLibro';
import { Button } from '@/components/ui/button';
import { ChevronRight, ChevronLeft, GraduationCap, Backpack, Shapes } from 'lucide-react';
import { ROUTE_PATHS } from '@/lib/index';
import type { AuthModal } from '@/lib/index';
import { useLanguage } from '@/lib/language';
import { translations } from '@/lib/translations';

const staggerContainer = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.1, delayChildren: 0.15 } },
};
const staggerItem = {
  hidden: { opacity: 0, y: 24 },
  visible: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 280, damping: 30 } },
};

interface EnglishHubProps {
  onOpenAuth?: (modal: AuthModal) => void;
  isLoggedIn?: boolean;
}

// Los 3 módulos de inglés, en el orden en que se muestran. Cada uno tiene su
// propia página para poder compartir el enlace directo. El icono es un trazo
// de lucide y no un emoji: los emoji cambian de cara según el sistema y en
// Windows se ven distintos a como se diseñaron.
const MODULES_STYLE = [
  { id: 'adults', Icono: GraduationCap, route: ROUTE_PATHS.ENGLISH_ADULTS },
  { id: 'teens', Icono: Backpack, route: ROUTE_PATHS.ENGLISH_TEENS },
  { id: 'kids', Icono: Shapes, route: ROUTE_PATHS.ENGLISH_KIDS },
];

export default function EnglishHub({ onOpenAuth }: EnglishHubProps) {
  const navigate = useNavigate();
  const { lang } = useLanguage();
  const t = translations[lang];
  const h = t.englishHub;
  const MODULES = MODULES_STYLE.map((m) => ({ ...m, ...h.modules[m.id] }));

  return (
    <Layout onOpenAuth={onOpenAuth} navMode="minimal">
      <PaginaLibro>

        {/* ── ENCABEZADO ──
            Plano y en lila, como las hojas del libro: sin degradado ni
            manchas desenfocadas. */}
        <section className="bg-[var(--libro-lila)] py-10 sm:py-16 md:py-20">
          <div className="container mx-auto px-4">
            <motion.div
              className="max-w-3xl mx-auto text-center"
              initial="hidden" animate="visible" variants={staggerContainer}
            >
              <motion.div variants={staggerItem} className="mb-4 sm:mb-6">
                <span className="inline-flex items-center gap-2 bg-[var(--libro-tapa)] text-white text-sm font-bold px-4 sm:px-5 py-2 rounded-full">
                  {h.badge}
                </span>
              </motion.div>
              <motion.h1
                variants={staggerItem}
                className="text-4xl sm:text-6xl md:text-7xl font-semibold text-[var(--libro-tinta)] leading-[1.05]"
              >
                {h.title}
              </motion.h1>
              <motion.p variants={staggerItem} className="text-base sm:text-xl text-[var(--libro-tinta-suave)] max-w-xl mx-auto mt-4 sm:mt-6">
                {h.subtitle}
              </motion.p>
            </motion.div>
          </div>
        </section>

        {/* ── TARJETAS DE MÓDULO ── */}
        <section className="py-8 sm:py-14">
          <div className="container mx-auto px-4">
            <motion.div
              className="max-w-6xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6"
              initial="hidden" animate="visible" variants={staggerContainer}
            >
              {MODULES.map((m) => (
                <motion.div
                  key={m.id}
                  variants={staggerItem}
                  whileHover={{ y: -4, transition: { duration: 0.2 } }}
                  onClick={() => navigate(m.route)}
                  className="cursor-pointer bg-[var(--libro-lila)] rounded-[var(--libro-radio-tarjeta)] p-5 sm:p-7 flex flex-col"
                >
                  <div className="w-14 h-14 rounded-[var(--libro-radio-control)] bg-[var(--libro-tapa)] text-white flex items-center justify-center mb-4">
                    <m.Icono className="w-7 h-7" strokeWidth={1.9} aria-hidden="true" />
                  </div>
                  <h2 className="text-2xl font-semibold text-[var(--libro-tinta)] leading-tight">{m.title}</h2>
                  <p className="text-base font-semibold italic text-[var(--libro-tapa)] mb-3">{m.subtitle}</p>
                  <p className="text-base text-[var(--libro-tinta-suave)] leading-relaxed flex-1 mb-6">{m.desc}</p>
                  <Button
                    className="w-full min-h-11 rounded-full font-bold text-base bg-[var(--libro-tapa)] hover:bg-[var(--libro-canto)] text-white transition-colors gap-2"
                    onClick={(e) => { e.stopPropagation(); navigate(m.route); }}
                  >
                    {h.cta}
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </motion.div>
              ))}
            </motion.div>

            <div className="max-w-6xl mx-auto mt-8 text-center">
              <Link
                to={ROUTE_PATHS.HOME}
                className="inline-flex items-center gap-1 min-h-11 text-base font-semibold text-[var(--libro-tinta-suave)] hover:text-[var(--libro-tapa)] transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
                {lang === 'en' ? 'Back to home' : 'Volver al inicio'}
              </Link>
            </div>
          </div>
        </section>

      </PaginaLibro>
    </Layout>
  );
}
