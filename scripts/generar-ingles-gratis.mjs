// Genera las páginas estáticas de «Inglés gratis» a partir de content/ingles-gratis.
// Corre después de `vite build`: escribe dist/ingles-gratis/**/index.html y dist/sitemap.xml.
// Sin dependencias. Si un dato está mal, falla el build con el archivo y el campo.
import { readdirSync, readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const CONTENIDO = join(RAIZ, 'content', 'ingles-gratis');
const DIST = join(RAIZ, 'dist');
const SITIO = 'https://www.blangenglish.com'; // siempre www, sin barra final
const CATEGORIAS = ['gramatica', 'vocabulario', 'lectura', 'escritura'];
const EN_PRODUCCION = process.env.VERCEL_ENV === 'production';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const texto = (v) => typeof v === 'string' && v.trim() !== '';

// ── Lectura y validación ─────────────────────────────────────────────────────
const errores = [];
const lecciones = [];

for (const categoria of readdirSync(CONTENIDO, { withFileTypes: true })) {
  if (!categoria.isDirectory()) continue;
  if (!CATEGORIAS.includes(categoria.name)) {
    errores.push(`content/ingles-gratis/${categoria.name}: carpeta desconocida (usa ${CATEGORIAS.join(', ')}).`);
    continue;
  }
  for (const archivo of readdirSync(join(CONTENIDO, categoria.name))) {
    if (!archivo.endsWith('.json')) continue;
    const ruta = `content/ingles-gratis/${categoria.name}/${archivo}`;
    const falta = (campo, motivo = 'falta o está vacío') => errores.push(`${ruta}: «${campo}» ${motivo}.`);
    const slug = basename(archivo, '.json');
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) errores.push(`${ruta}: el nombre del archivo debe ser minúsculas, números y guiones.`);

    let d;
    try { d = JSON.parse(readFileSync(join(CONTENIDO, categoria.name, archivo), 'utf8')); }
    catch (e) { errores.push(`${ruta}: JSON inválido (${e.message}).`); continue; }

    if (typeof d.borrador !== 'boolean') falta('borrador', 'debe ser true o false');
    if (!texto(d.titulo)) falta('titulo');
    if (!texto(d.descripcion)) falta('descripcion');
    if (!Array.isArray(d.secciones) || !d.secciones.length) falta('secciones');
    else d.secciones.forEach((s, i) => {
      if (!texto(s?.titulo)) falta(`secciones[${i}].titulo`);
      if (!Array.isArray(s?.parrafos) || !s.parrafos.length || !s.parrafos.every(texto)) falta(`secciones[${i}].parrafos`);
    });
    if (!Array.isArray(d.ejemplos) || !d.ejemplos.length) falta('ejemplos');
    else d.ejemplos.forEach((e, i) => {
      if (!texto(e?.en)) falta(`ejemplos[${i}].en`);
      if (!texto(e?.es)) falta(`ejemplos[${i}].es`);
    });
    if (!Array.isArray(d.quiz) || !d.quiz.length) falta('quiz');
    else d.quiz.forEach((q, i) => {
      if (!texto(q?.pregunta)) falta(`quiz[${i}].pregunta`);
      const ops = q?.opciones;
      if (!Array.isArray(ops) || ops.length < 2 || !ops.every(texto)) falta(`quiz[${i}].opciones`, 'debe tener al menos 2 textos');
      else if (!Number.isInteger(q.correcta) || q.correcta < 0 || q.correcta >= ops.length) {
        falta(`quiz[${i}].correcta`, `debe ser un número entre 0 y ${ops.length - 1} (la respuesta correcta no existe)`);
      }
      if (!texto(q?.explicacion)) falta(`quiz[${i}].explicacion`);
    });
    lecciones.push({ ...d, categoria: categoria.name, slug });
  }
}

if (errores.length) {
  console.error('\n✖ Inglés gratis: no se pueden generar las páginas.\n  ' + errores.join('\n  ') + '\n');
  process.exit(1);
}
if (!existsSync(join(DIST, 'index.html'))) {
  console.error('✖ Inglés gratis: no existe dist/index.html. Corre primero `vite build`.');
  process.exit(1);
}

// ── Páginas ──────────────────────────────────────────────────────────────────
const CSS = `body{font:18px/1.6 Nunito,system-ui,sans-serif;color:#1a1033;margin:0;background:#fff}
main,header{max-width:720px;margin:0 auto;padding:16px 20px}
header a{color:#6d28d9;font-weight:700;text-decoration:none}
h1,h2{font-family:"Baloo 2",system-ui,sans-serif;line-height:1.2}
h1{color:#6d28d9}
.pregunta{border:1px solid #e7dcff;border-radius:16px;padding:12px 16px;margin:12px 0}
.pregunta legend{font-weight:700}
.pregunta label{display:block;padding:6px 0}
.ok{color:#047857;font-weight:700}.mal{color:#b91c1c}
.explicacion{display:none}
.cierre a{display:inline-block;background:#6d28d9;color:#fff;padding:12px 20px;border-radius:999px;font-weight:700;text-decoration:none}`;

const SCRIPT = `document.querySelectorAll('.pregunta').forEach(function(q){q.addEventListener('change',function(e){var ok=+q.dataset.correcta,i=+e.target.value;q.querySelectorAll('label').forEach(function(l,j){l.classList.toggle('ok',j===ok);l.classList.toggle('mal',j===i&&i!==ok)});q.querySelectorAll('input').forEach(function(x){x.disabled=true});q.querySelector('.explicacion').style.display='block'})})`;

function pagina(l) {
  const url = `${SITIO}/ingles-gratis/${l.categoria}/${l.slug}`;
  const titulo = `${l.titulo} | BLANG English Academy`;
  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(titulo)}</title>
<meta name="description" content="${esc(l.descripcion)}">
<link rel="canonical" href="${url}">${l.borrador ? '\n<meta name="robots" content="noindex, nofollow">' : ''}
<meta property="og:type" content="article">
<meta property="og:site_name" content="BLANG English Academy">
<meta property="og:locale" content="es_CO">
<meta property="og:title" content="${esc(titulo)}">
<meta property="og:description" content="${esc(l.descripcion)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITIO}/blang_logo.png">
<meta name="twitter:card" content="summary">
<meta name="twitter:title" content="${esc(titulo)}">
<meta name="twitter:description" content="${esc(l.descripcion)}">
<meta name="twitter:image" content="${SITIO}/blang_logo.png">
<link rel="icon" type="image/png" href="/blang_logo.png">
<style>${CSS}</style>
<noscript><style>.explicacion{display:block}</style></noscript>
</head>
<body>
<header><a href="${SITIO}">BLANG English Academy</a></header>
<main>
<h1>${esc(l.titulo)}</h1>
${l.secciones.map((s) => `<section>\n<h2>${esc(s.titulo)}</h2>\n${s.parrafos.map((p) => `<p>${esc(p)}</p>`).join('\n')}\n</section>`).join('\n')}
<section>
<h2>Ejemplos</h2>
<ul>
${l.ejemplos.map((e) => `<li lang="en">${esc(e.en)} <span lang="es">— ${esc(e.es)}</span></li>`).join('\n')}
</ul>
</section>
<section>
<h2>Practica</h2>
${l.quiz.map((q, i) => `<fieldset class="pregunta" data-correcta="${q.correcta}">
<legend>${i + 1}. ${esc(q.pregunta)}</legend>
${q.opciones.map((o, j) => `<label><input type="radio" name="p${i}" value="${j}"> ${esc(o)}</label>`).join('\n')}
<p class="explicacion">${esc(q.explicacion)}</p>
</fieldset>`).join('\n')}
</section>
<section class="cierre">
<h2>¿Cuál es tu nivel de inglés?</h2>
<p><a href="${SITIO}/#/nivel-ingles">Haz el test de nivel gratis</a></p>
</section>
</main>
<script>${SCRIPT}</script>
</body>
</html>
`;
}

rmSync(join(DIST, 'ingles-gratis'), { recursive: true, force: true });
const generadas = lecciones.filter((l) => !(l.borrador && EN_PRODUCCION));
for (const l of generadas) {
  const carpeta = join(DIST, 'ingles-gratis', l.categoria, l.slug);
  mkdirSync(carpeta, { recursive: true });
  writeFileSync(join(carpeta, 'index.html'), pagina(l));
}

// ── Sitemap: el inicio y las lecciones que no son borrador ───────────────────
const urls = [SITIO, ...lecciones.filter((l) => !l.borrador).map((l) => `${SITIO}/ingles-gratis/${l.categoria}/${l.slug}`)];
writeFileSync(join(DIST, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${u}</loc></url>`).join('\n')}\n</urlset>\n`);

console.log(`Inglés gratis: ${generadas.length} página(s) generada(s), ${urls.length - 1} en el sitemap${EN_PRODUCCION ? ' (producción: sin borradores)' : ''}.`);
