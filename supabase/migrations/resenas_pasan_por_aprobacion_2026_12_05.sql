-- Las reseñas de los alumnos salían publicadas en el momento de escribirlas:
-- la columna venía con DEFAULT true y la política de inserción solo miraba de
-- quién era la fila. Así es como un «ok» acabó en la página de inicio.
--
-- Ahora nacen sin publicar y las publica un admin desde el panel. Se arregla
-- en la base y no solo en el formulario, porque la política dejaba mandar
-- is_published = true a cualquiera con una sesión de alumno.

alter table public.student_reviews
  alter column is_published set default false;

drop policy if exists reviews_student_insert on public.student_reviews;

create policy reviews_student_insert on public.student_reviews
  for insert to authenticated
  with check (user_id = auth.uid() and is_published is not true);

-- La lectura pública ya filtraba por is_published = true, así que una reseña
-- pendiente no se ve en ningún sitio salvo en el panel, que entra con
-- service_role. No hay política de UPDATE ni de DELETE: nadie puede publicar
-- la suya ni cambiarla después.
