# Plan del inicio — BLANG English

**Línea 1 · El tipo: software.** BLANG vende acceso a una plataforma de cursos, no horas de un
profesional. El plan mensual da entrada a cinco cursos, no a una persona. Eso lo coloca en
«software» y no en «servicio», y tiene una consecuencia práctica: la página enseña la plataforma
de verdad, que existe y se puede fotografiar en HTML, en vez de fotos de desconocidos estudiando.
Se intentó el camino de servicio primero; el buscador de fotografías de la skill solo encuentra
material de Wikimedia Commons —una escuela histórica, una biblioteca universitaria— y nada que
sirva para el escaparate de una academia en línea de 2026.

**Línea 2 · El reparto.**
Paleta: la propia de BLANG por la vía `start.mjs brand`, no una repartida. El morado `#6D28D9`
está en el logo y es por lo que os reconocen los alumnos; la skill prohíbe el violeta salvo
cuando es el color del cliente, que es este caso. Fondo blanco, tinta `#111111`, superficie
`#F5F3FF`, inverso `#111111`.
Tipografía: pareado `instrument` — Instrument Sans + DM Mono.
Héroe: `centred`, un titular centrado sobre una ventana del producto.
Efecto: `grain-gradient`, uno solo, detrás del marco del héroe. Fondo: `topglow`.
Momentos: `iris-opens` y `counter-rolls`.
Plantillas: nav `nav-centre`, pie `footer-dark`, cierre `close-type`, ritmo `dark-band`, botones
`tonal`, marca `stack`.
**Cambio sobre el reparto:** salió `nav-cards`, que pide tarjetas con fotografía. Sin fotografías
no encaja, y la regla manda volver a repartir de la misma lista: queda `nav-centre`.

**Lo que se vende:** cursos de inglés y de español en línea.
**Quién compra:** hispanohablantes que aprenden inglés, y extranjeros que aprenden español.
**La acción principal:** crear la cuenta.

---

## Las secciones, pantalla a pantalla

| id | La idea | Imagen | Pantallas | Momento |
|---|---|---|---|---|
| `nav` | Barra fija, palabras al centro | — | — | — |
| `hero` | Qué se aprende y para quién, con una unidad real debajo | la plataforma, HTML vivo | 1 | el bucle de la ventana |
| `app-frame` | El producto grande: la lista de cursos junto a la unidad abierta | la plataforma, HTML vivo | 2 | — |
| `programas` | Dos idiomas, y el inglés en tres módulos por edad | tarjetas de tipo | 1 | — |
| `unidad` | Los cinco pasos por los que pasa cada unidad | diagrama con pulsos | 2 | **iris-opens** |
| `prueba` | Cuatro cifras ciertas del temario | tipografía | 1 | **counter-rolls** |
| `precios` | El plan mensual y las clases en vivo, aparte | tarjetas | 2 | — |
| `faq` | Cinco preguntas de las que ya están respondidas en la web | — | 1 | — |
| `cierre` | Crear la cuenta, en tipografía grande sobre fondo oscuro | tipografía | 1 | — |

`iris-opens` va en `unidad` porque es la sección que cambia de fondo —el `dark-band` del ritmo—,
y ese momento existe justamente para una sección que entra sobre un fondo nuevo.
`counter-rolls` va en `prueba` porque es la única fila de cifras de la página.

---

## Los hechos de la página, todos comprobados en el código

Ninguno es inventado. Salen de `src/lib/precios.ts`, de `translations.ts`, de `OnboardingFlow.tsx`
y del temario.

- Cinco cursos, del A1 al C1.
- Una unidad por semana.
- Cinco pasos por unidad: gramática, vocabulario, lectura, escucha y práctica con IA.
- En A1 y A2 las explicaciones van en español; desde B1, todo en inglés.
- Tres módulos por edad: niños de 8 a 13, jóvenes de 14 a 17, adultos.
- Test de nivel: 30 preguntas, unos 10 minutos, gratis y sin registrarse.
- Plan mensual: 60.000 COP, unos 16 USD, con 25% de descuento el primer mes.
- Clases 1 a 1 con profesor: aparte del plan, desde 190.000 COP al mes.
- Activación en máximo 48 horas hábiles.
- 132 temas en Inglés para el Mundo Real.

## Lo que hará falta pedirte

- **Fotografías propias.** La página se sostiene sin ellas porque enseña la plataforma, pero
  profesores y alumnos reales mejorarían las secciones de programas y precios.
- **El teléfono.** La skill prohíbe teléfonos en formato real. El vuestro es público y está en
  la web, así que se queda y el fallo se anota como excepción justificada.
