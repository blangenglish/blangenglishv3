-- ============================================================================
--  Programación por fechas de las secciones editables
--
--  Ya aplicada en el proyecto el 2026-11-30. Se guarda aquí para que el
--  esquema deje de vivir solo en el panel de Supabase.
--
--  Para qué: que una sección se encienda y se apague sola. Lo navideño es el
--  primer uso (1 dic – 6 ene), pero sirve igual para cualquier promoción.
--
--  Por qué timestamptz y no date: el corte tiene que ocurrir a medianoche de
--  Colombia, no a medianoche UTC —que en Bogotá serían las 7 de la tarde del
--  día anterior—. Aquí no hay horario de verano, así que -05:00 es estable.
-- ============================================================================

alter table public.page_sections
  add column if not exists visible_from  timestamptz,
  add column if not exists visible_until timestamptz,
  add column if not exists draft_visible_from  timestamptz,
  add column if not exists draft_visible_until timestamptz;

comment on column public.page_sections.visible_from is
  'Desde cuándo se muestra. NULL = desde siempre.';
comment on column public.page_sections.visible_until is
  'Hasta cuándo se muestra, exclusivo. NULL = para siempre.';

-- Las dos columnas publicadas tienen que ser legibles por el público. Las de
-- borrador NO se conceden: el permiso por columnas es lo que mantiene los
-- cambios sin publicar fuera del alcance de la clave pública.
grant select (visible_from, visible_until) on public.page_sections to anon, authenticated;

-- ── Contenido de temporada ──────────────────────────────────────────────────
-- Las fechas y los textos se editan desde /adminblang/sitio; esto es solo la
-- siembra inicial. `do nothing` para poder ejecutarlo dos veces sin pisar lo
-- que el admin haya cambiado después.

update public.page_sections set sort_order = sort_order + 1, updated_at = now()
 where page_key = 'home' and section_key in ('brand','programs','reviews')
   and sort_order < 3;

insert into public.page_sections
  (page_key, section_key, sort_order, is_visible, content, style, visible_from, visible_until)
values
  -- Franja navideña, debajo del hero.
  ('home','banner',2,true,
   jsonb_build_object(
     'emoji','🎄',
     'title', jsonb_build_object('es','¡Felices fiestas desde BLANG!','en','Happy holidays from BLANG!'),
     'text',  jsonb_build_object(
        'es','Empieza el año hablando otro idioma: 25% de descuento en tu primer mes.',
        'en','Start the year speaking another language: 25% off your first month.'),
     'cta_label', jsonb_build_object('es','Ver precios','en','See pricing'),
     'cta_route','/ingles'),
   '{"bg":"festive","pad":"sm"}'::jsonb,
   '2026-12-01T00:00:00-05:00'::timestamptz,
   '2027-01-07T00:00:00-05:00'::timestamptz),

  -- Capa de nieve sobre la parte alta de la página. No lleva contenido.
  ('home','nieve',6,true,'{}'::jsonb,'{"bg":"none","pad":"sm"}'::jsonb,
   '2026-12-01T00:00:00-05:00'::timestamptz,
   '2027-01-07T00:00:00-05:00'::timestamptz),

  -- Cinta del encabezado: los mensajes de siempre, sin fechas.
  -- Ojo al orden: el primero es el del descuento del primer mes y la página
  -- de español lo oculta por posición.
  ('global','topbar',1,true,
   jsonb_build_object('messages', jsonb_build_object(
     'es', jsonb_build_array(
        'Aprovecha el 25% en tu primer mes',
        'Speak up and Stand out with Blang',
        'Aprende otro idioma hoy',
        'Metodología progresiva'),
     'en', jsonb_build_array(
        'Get 25% off your first month',
        'Speak up and Stand out with Blang',
        'Learn another language today',
        'Progressive methodology'))),
   '{}'::jsonb, null, null),

  -- Misma cinta en versión navideña. Mientras esté dentro de fechas tapa a la
  -- de arriba, porque tiene sort_order mayor.
  ('global','topbar_navidad',2,true,
   jsonb_build_object('messages', jsonb_build_object(
     'es', jsonb_build_array(
        '🎁 Regálate el 25% en tu primer mes',
        '🎄 ¡Felices fiestas desde BLANG!',
        '✨ Empieza el año hablando otro idioma',
        '🔔 Cupos abiertos para enero'),
     'en', jsonb_build_array(
        '🎁 Treat yourself: 25% off your first month',
        '🎄 Happy holidays from BLANG!',
        '✨ Start the year speaking another language',
        '🔔 January spots now open'))),
   '{}'::jsonb,
   '2026-12-01T00:00:00-05:00'::timestamptz,
   '2027-01-07T00:00:00-05:00'::timestamptz)
on conflict (page_key, section_key) do nothing;
