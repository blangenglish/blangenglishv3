// Genera las páginas estáticas de «Inglés gratis» a partir de content/ingles-gratis.
// Corre después de `vite build`: escribe dist/ingles-gratis/**/index.html y dist/sitemap.xml.
// Sin dependencias. Si un dato está mal, falla el build con el archivo y el campo.
//
// Cada categoría tiene su plantilla (validar + pagina). Hoy solo existe «gramatica»;
// para sumar otra, agrega su entrada en PLANTILLAS.
import { readdirSync, readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const CONTENIDO = join(RAIZ, 'content', 'ingles-gratis');
const DIST = join(RAIZ, 'dist');
const SITIO = 'https://www.blangenglish.com'; // siempre www, sin barra final
const TEST_NIVEL = `${SITIO}/#/nivel-ingles`; // el test abre sin cuenta ni login
const GA_ID = 'G-RTTY906M6D'; // el mismo de index.html
const CATEGORIAS = { gramatica: 'Gramática', vocabulario: 'Vocabulario', lectura: 'Lectura', escritura: 'Escritura' };
// Texto de la página de cada sección (solo se genera si tiene lecciones).
const SECCIONES = {
  gramatica: { h1: 'Gramática en inglés', intro: 'Repasa un tema de gramática cuando lo necesites. Cada lección explica la regla en español, con ejemplos y quizzes.', desc: 'Lecciones de gramática en inglés con explicación en español, ejemplos y quizzes gratis, del A1 al C1.' },
  vocabulario: { h1: 'Vocabulario en inglés', intro: 'Aprende palabras y expresiones por tema, con su traducción, ejemplos y quizzes para practicar.', desc: 'Lecciones de vocabulario en inglés con traducción, ejemplos y quizzes gratis, del A1 al C1.' },
  lectura: { h1: 'Lectura en inglés', intro: 'Lee textos de tu nivel y comprueba con preguntas que entendiste.', desc: 'Lecturas en inglés por nivel, con explicación en español y preguntas para practicar, del A1 al C1.' },
  escritura: { h1: 'Escritura en inglés', intro: 'Aprende a escribir mejor en inglés, con modelos, explicación en español y práctica.', desc: 'Lecciones de escritura en inglés con modelos, explicación en español y práctica gratis, del A1 al C1.' },
};
const NIVELES = ['A1', 'A2', 'B1', 'B2', 'C1'];
const EN_PRODUCCION = process.env.VERCEL_ENV === 'production';
const INGLES_GRATIS = '/ingles-gratis'; // ruta pública de la portada; sin barra final, como el canónico
const H1_PORTADA = 'Inglés gratis: gramática, vocabulario, lectura y escritura';
const FRASE_PORTADA = 'Repasa un tema cuando lo necesites, con explicación en español y quizzes.';
const RECIENTES = 6; // cuántas lecciones salen en «Lecciones recientes»

// Texto seguro; **así** se resalta (se escapa primero, así que no entra HTML ajeno).
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const rico = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
const ing = (s) => `<span lang="en">${rico(s)}</span>`;
const texto = (v) => typeof v === 'string' && v.trim() !== '';
const lista = (v, min = 1) => Array.isArray(v) && v.length >= min;

// ── Validación (gramática) ───────────────────────────────────────────────────
function validarGramatica(d, falta) {
  const ejemplo = (e, ruta) => {
    if (!texto(e?.en)) falta(`${ruta}.en`);
    if (!texto(e?.es)) falta(`${ruta}.es`);
  };
  if (!NIVELES.includes(d.nivel)) falta('nivel', `debe ser ${NIVELES.join(', ')}`);
  if (!texto(d.resumen?.regla)) falta('resumen.regla');
  ejemplo(d.resumen?.ejemplo, 'resumen.ejemplo');

  if (d.formacion?.intro !== undefined && !texto(d.formacion.intro)) falta('formacion.intro');
  if (!lista(d.formacion?.formas)) falta('formacion.formas');
  else d.formacion.formas.forEach((f, i) => {
    if (!texto(f?.nombre)) falta(`formacion.formas[${i}].nombre`);
    if (!texto(f?.formula)) falta(`formacion.formas[${i}].formula`);
    if (f?.nota !== undefined && !texto(f.nota)) falta(`formacion.formas[${i}].nota`);
    if (!lista(f?.ejemplos)) falta(`formacion.formas[${i}].ejemplos`);
    else f.ejemplos.forEach((e, j) => ejemplo(e, `formacion.formas[${i}].ejemplos[${j}]`));
  });

  if (!lista(d.usos)) falta('usos');
  else d.usos.forEach((u, i) => {
    if (!texto(u?.titulo)) falta(`usos[${i}].titulo`);
    if (!texto(u?.texto)) falta(`usos[${i}].texto`);
    if (!lista(u?.ejemplos)) falta(`usos[${i}].ejemplos`);
    else u.ejemplos.forEach((e, j) => ejemplo(e, `usos[${i}].ejemplos[${j}]`));
  });

  if (!lista(d.errores)) falta('errores');
  else d.errores.forEach((e, i) => ['incorrecto', 'correcto', 'porque'].forEach((c) => { if (!texto(e?.[c])) falta(`errores[${i}].${c}`); }));

  if (!lista(d.palabras)) falta('palabras');
  else d.palabras.forEach((p, i) => {
    if (!texto(p?.palabra)) falta(`palabras[${i}].palabra`);
    if (!texto(p?.uso)) falta(`palabras[${i}].uso`);
    // Un ejemplo (`ejemplo`) o varios (`ejemplos`).
    if (p?.ejemplos !== undefined) {
      if (!lista(p.ejemplos)) falta(`palabras[${i}].ejemplos`);
      else p.ejemplos.forEach((e, j) => ejemplo(e, `palabras[${i}].ejemplos[${j}]`));
    } else ejemplo(p?.ejemplo, `palabras[${i}].ejemplo`);
  });

  if (!lista(d.quizzes)) falta('quizzes');
  else d.quizzes.forEach((q, i) => {
    if (!texto(q?.titulo)) falta(`quizzes[${i}].titulo`);
    if (!texto(q?.instruccion)) falta(`quizzes[${i}].instruccion`);
    if (!lista(q?.preguntas)) return falta(`quizzes[${i}].preguntas`);
    q.preguntas.forEach((p, j) => {
      const r = `quizzes[${i}].preguntas[${j}]`;
      if (!texto(p?.enunciado)) falta(`${r}.enunciado`);
      if (!texto(p?.explicacion)) falta(`${r}.explicacion`);
      const ops = p?.opciones;
      if (!lista(ops, 2) || ops.length > 6 || !ops.every(texto)) return falta(`${r}.opciones`, 'debe tener entre 2 y 6 textos');
      if (new Set(ops.map((o) => o.trim().toLowerCase())).size !== ops.length) falta(`${r}.opciones`, 'tiene opciones repetidas (solo puede haber una correcta)');
      if (!Number.isInteger(p.correcta) || p.correcta < 0 || p.correcta >= ops.length) {
        falta(`${r}.correcta`, `debe ser un número entre 0 y ${ops.length - 1} (la respuesta correcta no existe)`);
      }
    });
  });
}

// ── Plantilla (gramática) ────────────────────────────────────────────────────
const ejemplos = (lista_) => `<ul class="ej">\n${lista_.map((e) => `<li><p class="en">${ing(e.en)}</p><p class="es">${rico(e.es)}</p></li>`).join('\n')}\n</ul>`;

function quiz(q, n, base) {
  const total = q.preguntas.length;
  const id = `${base}-${n}`;
  // Las preguntas van todas en el HTML (sin JavaScript se leen con su respuesta).
  // Con JavaScript se muestra una a la vez, apiladas en la misma celda para que la altura no cambie.
  return `<section class="quiz" id="${id}" aria-labelledby="${id}-t" data-quiz>
<h2 id="${id}-t">${esc(q.titulo)}</h2>
<p>${rico(q.instruccion)}</p>
<noscript><p class="aviso">Para practicar necesitas JavaScript. Aun así, debajo de cada pregunta puedes leer la respuesta correcta y su explicación.</p></noscript>
<p class="sr" role="status" aria-live="polite" data-estado></p>
<div class="preguntas">
${q.preguntas.map((p, j) => {
  const pid = `${id}-p${j + 1}`;
  return `<div class="preg${j === 0 ? ' act' : ''}" role="group" aria-labelledby="${pid}" tabindex="-1" data-correcta="${p.correcta}">
<p class="num">Pregunta ${j + 1} de ${total}</p>
<p class="enun" id="${pid}">${ing(p.enunciado)}</p>
<ul class="ops" aria-labelledby="${pid}">
${p.opciones.map((o, k) => `<li><span class="letra">${'ABCDEF'[k]}</span><span class="txt">${ing(o)}<span class="marca"></span></span></li>`).join('\n')}
</ul>
<div class="resp">
<p class="ver"></p>
<p><strong>Respuesta correcta:</strong> ${'ABCDEF'[p.correcta]}. ${ing(p.opciones[p.correcta])}</p>
<p>${rico(p.explicacion)}</p>
</div>
</div>`;
}).join('\n')}
</div>
<div class="puntaje" tabindex="-1" hidden data-puntaje>
<h3>Tu puntaje</h3>
<p class="cifra" data-cifra></p>
<p data-pmsg></p>
<button type="button" class="btn" data-repetir>Repetir este quiz</button>
</div>
</section>`;
}

const CSS = `:root{--tapa:#6d28d9;--canto:#5b21b6;--lila:#f3edff;--lila2:#e7dcff;--tinta:#1a1033;--suave:#3f3357;--ok:#047857;--mal:#b91c1c}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:#fff;color:var(--tinta);font:400 18px/1.65 Nunito,system-ui,sans-serif;overflow-wrap:break-word}
[hidden]{display:none!important}
img{max-width:100%;height:auto}
.in,main{max-width:44rem;margin:0 auto;padding-left:20px;padding-right:20px}
.cab{border-bottom:1px solid var(--lila2)}
.cab .in{display:flex;align-items:center;justify-content:space-between;gap:12px;padding-top:10px;padding-bottom:10px}
.logo{display:block;width:88px;height:auto}
.ir{display:inline-flex;align-items:center;min-height:44px;padding:0 18px;border:2px solid var(--tapa);border-radius:999px;color:var(--tapa);font:700 16px "Baloo 2",system-ui,sans-serif;text-decoration:none}
.ir:hover{background:var(--lila)}
a:focus-visible,button:focus-visible{outline:3px solid var(--tapa);outline-offset:2px}
.ruta{margin:24px 0 0;font-size:15px;font-weight:700;color:var(--suave)}
.ruta a{color:var(--tapa)}
.intro{margin:0 0 4px;max-width:44rem;color:var(--suave)}
.h1-portada{margin-top:32px}
.lecs,.accesos{list-style:none;margin:0;padding:0;display:grid;gap:12px}
.lec,.acceso{display:block;height:100%;padding:16px 18px;border:2px solid var(--lila2);border-radius:18px;color:inherit;text-decoration:none;background:#fff}
.lec:hover,.acceso:hover{border-color:var(--tapa);background:var(--lila)}
.lec__m{display:block;font-size:14px;font-weight:800;color:var(--tapa)}
.lec__t{display:block;font:700 20px/1.25 "Baloo 2",system-ui,sans-serif}
.lec__d{display:block;margin-top:4px;font-size:16px;line-height:1.5;color:var(--suave)}
.bor{color:var(--mal)}
h1,h2,h3{font-family:"Baloo 2",system-ui,sans-serif;line-height:1.15;margin:0}
h1{font-size:clamp(32px,9vw,46px);font-weight:800;margin:10px 0 8px}
section{padding:36px 0;border-top:1px solid var(--lila2)}
h2{font-size:clamp(25px,6.5vw,31px);font-weight:700;margin-bottom:14px}
h2::after{content:"";display:block;width:44px;height:4px;border-radius:2px;background:var(--tapa);margin-top:8px}
h3{font-size:21px;font-weight:700;color:var(--tapa);margin-bottom:8px}
p{margin:0 0 12px}
strong{font-weight:800}
.en{font-weight:700;margin:0}
.en strong{color:var(--tapa)}
.es{margin:0;font-size:16px;color:var(--suave)}
.ej{list-style:none;margin:14px 0 0;padding:0;display:grid;gap:10px}
.ej li{padding:4px 0 4px 14px;border-left:4px solid var(--lila2)}
.veinte{background:var(--tapa);color:#fff;border:0;border-radius:22px;padding:26px 20px;margin-top:20px}
.veinte h2::after{background:#fff}
.veinte .en strong{color:var(--canto)}
.caja{background:#fff;color:var(--tinta);border-radius:14px;padding:14px 16px}
.caja .es{color:var(--suave)}
.tarjeta{border:2px solid var(--lila2);border-radius:18px;padding:18px 16px;margin:14px 0}
.formula{background:var(--lila);border-radius:12px;padding:10px 14px;margin:0 0 4px;font:600 19px/1.4 "Baloo 2",system-ui,sans-serif}
.formula strong{color:var(--tapa)}
.nota{margin:12px 0 0;font-size:15.5px;color:var(--suave)}
.linea{margin:0 0 8px}
.etq{display:block;width:fit-content;margin-bottom:4px;padding:1px 10px;border-radius:999px;font-size:14px;font-weight:800;border:2px solid}
.l-mal .etq{color:var(--mal);border-style:dashed}
.l-bien .etq{color:var(--ok);border-style:solid}
.l-mal .en{text-decoration:line-through;text-decoration-thickness:2px}
.porque{margin:10px 0 0;font-size:16.5px}
.avatar{display:block;width:190px;height:190px;margin:4px auto 0}
.kw{display:grid;gap:10px;margin:0}
.kw>div{border:2px solid var(--lila2);border-radius:16px;padding:10px 14px}
.kw dt{font:800 24px/1.1 "Baloo 2",system-ui,sans-serif;color:var(--tapa);margin-bottom:2px}
.kw dd{margin:0 0 6px}
.kw dd:last-child{margin:0}
.kw .es+.en{margin-top:6px}
.atajos{display:flex;flex-wrap:wrap;gap:0 22px;margin:8px 0 0}
.atajos a{display:inline-flex;align-items:center;min-height:44px;color:var(--tapa);font-size:16px;font-weight:700;text-underline-offset:3px}
.cols{display:grid;gap:14px;margin-top:14px}
.cols .tarjeta{margin:0}
.par{display:grid}
.preguntas{margin:16px 0 0}
.preg{border:2px solid var(--lila2);border-radius:18px;padding:16px;margin:0 0 16px}
.preg:focus{outline:none}
.preg:focus-visible{outline:3px solid var(--tapa);outline-offset:3px}
.js .preguntas{display:grid}
.js .preg{grid-area:1/1;margin:0;visibility:hidden}
.js .preg.act{visibility:visible}
.num{margin:0 0 6px;font-size:14px;font-weight:800;color:var(--suave);text-transform:uppercase;letter-spacing:.04em}
.enun{margin:0 0 12px;font-size:19px;font-weight:700}
.ops{list-style:none;margin:0;padding:0;display:grid;gap:10px}
.ops li{display:flex;gap:12px;align-items:flex-start;min-height:52px;padding:12px 14px;border:2px solid var(--lila2);border-radius:14px;background:#fff}
.letra{flex:none;width:28px;height:28px;border-radius:50%;background:var(--lila);color:var(--tapa);font-weight:800;font-size:15px;display:grid;place-items:center}
.txt{flex:1;min-width:0}
.marca{display:block;font-size:14px;font-weight:800}
.marca:empty{display:none}
.ops button{all:unset;box-sizing:border-box;display:flex;gap:12px;align-items:flex-start;width:100%;cursor:pointer}
.ops button:focus-visible{outline:3px solid var(--tapa);outline-offset:6px;border-radius:8px}
.js .ops li{padding:0}
.js .ops button{padding:12px 14px;min-height:52px}
.js .ops li:hover{background:var(--lila)}
.hecha .ops li{cursor:default}
.hecha .ops button{cursor:default}
.hecha .ops li:hover{background:#fff}
.ops li.ok{border-color:var(--ok);background:#ecfdf5}
.ops li.ok .marca{color:var(--ok)}
.ops li.mal{border-color:var(--mal);border-style:dashed;background:#fef2f2}
.ops li.mal .marca{color:var(--mal)}
.resp{margin-top:12px;padding:12px 14px;background:var(--lila);border-radius:12px;font-size:16.5px}
.resp p:last-child{margin:0}
.ver{font-weight:800;font-size:18px}
.ver:empty{display:none}
.bien-q .ver{color:var(--ok)}
.error-q .ver{color:var(--mal)}
.resp .sig{margin-top:12px}
.js .resp{visibility:hidden;position:relative}
.js .act.hecha .resp{visibility:visible}
.js .act:not(.hecha) .resp::before{content:"Elige una respuesta para ver la explicación.";position:absolute;left:2px;top:12px;visibility:visible;font-size:15.5px;color:var(--suave)}
.aviso{padding:10px 14px;border-radius:12px;background:var(--lila)}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.puntaje{margin:18px 0 0;padding:22px 18px;border:2px solid var(--tapa);border-radius:18px;background:var(--lila);text-align:center}
.puntaje:focus{outline:3px solid var(--tapa);outline-offset:3px}
.puntaje h3{color:var(--tinta)}
.cifra{font:800 42px/1.1 "Baloo 2",system-ui,sans-serif;color:var(--tapa);margin:0 0 8px}
.btn{display:inline-flex;align-items:center;justify-content:center;min-height:52px;padding:0 30px;border:0;border-radius:999px;background:var(--tapa);color:#fff;font:700 18px "Baloo 2",system-ui,sans-serif;text-decoration:none;cursor:pointer}
.btn:hover{background:var(--canto)}
.cierre{text-align:center;background:var(--lila);border:0;border-radius:22px;padding:30px 20px;margin:12px 0 40px}
.cierre h2::after{margin-left:auto;margin-right:auto}
section>p,.veinte,.quiz>*{max-width:44rem}
@media (min-width:700px){body{font-size:19px}.logo{width:104px}.veinte{padding:32px 30px}.avatar{width:210px;height:210px}.kw{grid-template-columns:1fr 1fr}.kw>div:last-child:nth-child(odd){grid-column:1/-1}.par{grid-template-columns:1fr 1fr;gap:14px}}
@media (min-width:600px){.lecs,.accesos{grid-template-columns:1fr 1fr}}
@media (min-width:900px){.in,main{max-width:60rem}.quiz{padding-left:calc((100% - 44rem)/2);padding-right:calc((100% - 44rem)/2)}.cols{grid-template-columns:repeat(auto-fit,minmax(15rem,1fr))}}
@media (prefers-reduced-motion:reduce){*{transition:none!important;scroll-behavior:auto!important}}`;

// Sin JavaScript la página es solo lectura: las respuestas se ven siempre.
const JS = `(function(){
var n=0;
document.querySelectorAll('[data-quiz]').forEach(function(qz){
var ps=[].slice.call(qz.querySelectorAll('.preg')),lista=qz.querySelector('.preguntas'),est=qz.querySelector('[data-estado]'),pun=qz.querySelector('[data-puntaje]'),ac=0,k=0;
function ve(el){el.focus({preventScroll:true});el.scrollIntoView({block:'nearest'})}
function mide(){if(lista.hidden)return;
var c=lista.cloneNode(true);c.style.minHeight='0';lista.parentNode.insertBefore(c,lista.nextSibling);
[].forEach.call(c.querySelectorAll('.preg'),function(p){p.querySelector('.ver').textContent='✗ Incorrecto';var m=p.querySelectorAll('.marca');m[0].textContent=m[1].textContent='✗ Incorrecta · tu respuesta'});
var h=c.offsetHeight;c.remove();lista.style.minHeight=h+'px'}
function muestra(i){k=i;ps.forEach(function(p,j){p.classList.toggle('act',j===i)});ve(ps[i])}
function fin(){
var r=ac/ps.length;
qz.querySelector('[data-cifra]').textContent=ac+' de '+ps.length;
qz.querySelector('[data-pmsg]').textContent=ac===ps.length?'¡Perfecto! Dominas este tema.':r>=.75?'Muy bien. Repasa las explicaciones de las que fallaste.':r>=.5?'Vas bien. Lee otra vez la lección y repite el quiz.':'Lee la lección con calma y vuelve a intentarlo.';
lista.hidden=true;pun.hidden=false;ve(pun);
est.textContent='Terminaste el quiz. Tu puntaje: '+ac+' de '+ps.length+'.'}
function responde(p,lis,i){
if(p.classList.contains('hecha'))return;
var c=+p.getAttribute('data-correcta'),ok=i===c;
p.classList.add('hecha',ok?'bien-q':'error-q');if(ok)ac++;
lis.forEach(function(li,j){var b=li.querySelector('button'),m=li.querySelector('.marca');b.setAttribute('aria-disabled','true');b.tabIndex=-1;
if(j===c){li.classList.add('ok');m.textContent=j===i?'✓ Correcta · tu respuesta':'✓ Respuesta correcta'}
else if(j===i){li.classList.add('mal');m.textContent='✗ Incorrecta · tu respuesta'}});
p.querySelector('.ver').textContent=ok?'✓ ¡Correcto!':'✗ Incorrecto';
est.textContent=(ok?'Correcto. ':'Incorrecto. ')+[].map.call(p.querySelectorAll('.resp p:not(.ver)'),function(x){return x.textContent}).join(' ').replace(/\\s+/g,' ').trim()}
ps.forEach(function(p,n){var lis=[].slice.call(p.querySelectorAll('.ops li')),s=document.createElement('button');
lis.forEach(function(li,i){var b=document.createElement('button');b.type='button';
while(li.childNodes.length)b.appendChild(li.childNodes[0]);li.appendChild(b);
b.addEventListener('click',function(){responde(p,lis,i)})});
s.type='button';s.className='btn sig';s.textContent=n<ps.length-1?'Siguiente':'Ver mi puntaje';
s.addEventListener('click',function(){n<ps.length-1?muestra(n+1):fin()});
p.querySelector('.resp').appendChild(s)});
qz.querySelector('[data-repetir]').addEventListener('click',function(){
ps.forEach(function(p){p.classList.remove('hecha','bien-q','error-q');p.querySelector('.ver').textContent='';
p.querySelectorAll('.ops li').forEach(function(li){li.classList.remove('ok','mal');li.querySelector('.marca').textContent='';var b=li.querySelector('button');b.removeAttribute('aria-disabled');b.removeAttribute('tabindex')})});
ac=0;pun.hidden=true;lista.hidden=false;est.textContent='Quiz reiniciado.';mide();muestra(0)});
mide();window.addEventListener('resize',mide);if(document.fonts)document.fonts.ready.then(mide);
});})();`;

// ── Piezas comunes: documento, ruta con enlaces, invitación al test ──────────
// Todas las páginas (portada, secciones y lecciones) salen de aquí.
function documento({ titulo, descripcion, url, tipo = 'article', noindex = false, cuerpo, js = '' }) {
  const t = `${titulo} | BLANG English Academy`;
  const ga = EN_PRODUCCION
    ? `\n<script async src="https://www.googletagmanager.com/gtag/js?id=${GA_ID}"></script>\n<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${GA_ID}');</script>`
    : '';
  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(t)}</title>
<meta name="description" content="${esc(descripcion)}">
<link rel="canonical" href="${url}">${noindex ? '\n<meta name="robots" content="noindex, nofollow">' : ''}
<meta property="og:type" content="${tipo}">
<meta property="og:site_name" content="BLANG English Academy">
<meta property="og:locale" content="es_CO">
<meta property="og:title" content="${esc(t)}">
<meta property="og:description" content="${esc(descripcion)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITIO}/blang_logo.png">
<meta name="twitter:card" content="summary">
<meta name="twitter:title" content="${esc(t)}">
<meta name="twitter:description" content="${esc(descripcion)}">
<meta name="twitter:image" content="${SITIO}/blang_logo.png">
<link rel="icon" type="image/png" href="/blang_logo.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Baloo+2:wght@600;700;800&family=Nunito:wght@400;700;800&display=swap">
<script>document.documentElement.className='js'</script>${ga}
<style>${CSS}</style>
</head>
<body>
<header class="cab"><div class="in">
<img class="logo" src="/marca/blang.webp" width="329" height="160" alt="BLANG English Academy">
<a class="ir" href="${SITIO}">Ir a BLANG</a>
</div></header>
<main>
${cuerpo}
</main>${js ? `\n<script>${js}</script>` : ''}
</body>
</html>
`;
}

// Ruta de migas: todo es enlace menos el último tramo (la página donde estás).
const migas = (tramos) => `<nav class="ruta" aria-label="Ruta de la página">${tramos.map((t, i) => (t.href && i < tramos.length - 1
  ? `<a href="${t.href}">${esc(t.texto)}</a>`
  : `<span${i === tramos.length - 1 ? ' aria-current="page"' : ''}>${esc(t.texto)}</span>`)).join(' <span aria-hidden="true">›</span> ')}</nav>`;

const invitacion = () => `<section class="cierre" aria-labelledby="s-nivel">
<h2 id="s-nivel">¿No sabes si este es tu nivel?</h2>
<a class="btn" href="${TEST_NIVEL}">Hacer el test gratis</a>
</section>`;

const rutaLeccion = (l) => `${INGLES_GRATIS}/${l.categoria}/${l.slug}`;

// Tarjeta-enlace de una lección en una lista (secciones y portada).
const itemLeccion = (l, conCategoria) => `<li><a class="lec" href="${rutaLeccion(l)}/">
<span class="lec__m">${esc(conCategoria ? `${CATEGORIAS[l.categoria]} · ${l.nivel}` : l.nivel)}${l.borrador ? ' · <span class="bor">Borrador</span>' : ''}</span>
<span class="lec__t">${esc(l.titulo)}</span>
<span class="lec__d">${esc(l.descripcion)}</span>
</a></li>`;

// Portada y secciones reciben solo las lecciones que se muestran (en producción, sin borradores).
const sinPublicar = (ls) => !ls.some((l) => !l.borrador); // todas son borradores → la página no se indexa

function paginaPortada(ls) {
  const secciones = Object.keys(CATEGORIAS).filter((c) => ls.some((l) => l.categoria === c));
  const recientes = [...ls].sort((a, b) => b.fecha.localeCompare(a.fecha) || a.titulo.localeCompare(b.titulo, 'es')).slice(0, RECIENTES);
  return documento({
    titulo: H1_PORTADA,
    descripcion: 'Repasa inglés cuando lo necesites: lecciones de gramática, vocabulario, lectura y escritura con explicación en español y quizzes gratis.',
    url: `${SITIO}${INGLES_GRATIS}`,
    tipo: 'website',
    noindex: sinPublicar(ls),
    cuerpo: `<h1 class="h1-portada">${esc(H1_PORTADA)}</h1>
<p class="intro">${esc(FRASE_PORTADA)}</p>

<section aria-labelledby="s-sec">
<h2 id="s-sec">Elige una sección</h2>
<ul class="accesos">
${secciones.map((c) => { const n = ls.filter((l) => l.categoria === c).length; return `<li><a class="acceso" href="${INGLES_GRATIS}/${c}/"><span class="lec__t">${esc(CATEGORIAS[c])}</span><span class="lec__m">${n} ${n === 1 ? 'lección' : 'lecciones'}</span></a></li>`; }).join('\n')}
</ul>
</section>

<section aria-labelledby="s-rec">
<h2 id="s-rec">Lecciones recientes</h2>
<ul class="lecs">
${recientes.map((l) => itemLeccion(l, true)).join('\n')}
</ul>
</section>

${invitacion()}`,
  });
}

function paginaSeccion(categoria, ls) {
  const s = SECCIONES[categoria];
  return documento({
    titulo: s.h1,
    descripcion: s.desc,
    url: `${SITIO}${INGLES_GRATIS}/${categoria}`,
    tipo: 'website',
    noindex: sinPublicar(ls),
    cuerpo: `${migas([{ texto: 'Inglés gratis', href: `${INGLES_GRATIS}/` }, { texto: CATEGORIAS[categoria] }])}
<h1>${esc(s.h1)}</h1>
<p class="intro">${esc(s.intro)}</p>
${NIVELES.filter((n) => ls.some((l) => l.nivel === n)).map((n) => `
<section aria-labelledby="n-${n}">
<h2 id="n-${n}">Nivel ${n}</h2>
<ul class="lecs">
${ls.filter((l) => l.nivel === n).sort((a, b) => a.titulo.localeCompare(b.titulo, 'es')).map((l) => itemLeccion(l, false)).join('\n')}
</ul>
</section>`).join('\n')}`,
  });
}

function paginaGramatica(l) {
  const cuerpo = `${migas([{ texto: 'Inglés gratis', href: `${INGLES_GRATIS}/` }, { texto: CATEGORIAS[l.categoria], href: `${INGLES_GRATIS}/${l.categoria}/` }, { texto: l.nivel }])}
<h1>${esc(l.titulo)}</h1>

<section class="veinte" aria-labelledby="s-20">
<h2 id="s-20">En 20 segundos</h2>
<p>${rico(l.resumen.regla)}</p>
<div class="caja"><p class="en">${ing(l.resumen.ejemplo.en)}</p><p class="es">${rico(l.resumen.ejemplo.es)}</p></div>
</section>
<nav class="atajos" aria-label="Atajos de la lección"><a href="#s-errores">Ver los errores típicos</a><a href="#quiz-1">Ir al quiz</a></nav>

<section aria-labelledby="s-forma">
<h2 id="s-forma">Cómo se forma</h2>${l.formacion.intro ? `\n<p>${rico(l.formacion.intro)}</p>` : ''}
<div class="cols">
${l.formacion.formas.map((f) => `<div class="tarjeta">
<h3>${esc(f.nombre)}</h3>
<p class="formula">${rico(f.formula)}</p>
${ejemplos(f.ejemplos)}${f.nota ? `\n<p class="nota">${rico(f.nota)}</p>` : ''}
</div>`).join('\n')}
</div>
</section>

<section aria-labelledby="s-usos">
<h2 id="s-usos">Cuándo se usa</h2>
<div class="cols">
${l.usos.map((u) => `<div class="tarjeta">
<h3>${esc(u.titulo)}</h3>
<p>${rico(u.texto)}</p>
${ejemplos(u.ejemplos)}
</div>`).join('\n')}
</div>
</section>

<section aria-labelledby="s-errores">
<h2 id="s-errores">${l.errores.length > 1 ? 'Los errores que cometemos en español' : 'El error que cometemos en español'}</h2>
<img class="avatar" src="/ilustraciones/dudas.webp" width="820" height="820" loading="lazy" alt="Personaje de BLANG con gafas de sol, sonriente, que mira un mensaje en su celular.">
${l.errores.map((e, i) => `<div class="tarjeta">
<h3>Error ${i + 1}</h3>
<div class="par">
<p class="linea l-mal"><span class="etq"><span aria-hidden="true">✗ </span>Incorrecto</span><span class="en">${ing(e.incorrecto)}</span></p>
<p class="linea l-bien"><span class="etq"><span aria-hidden="true">✓ </span>Correcto</span><span class="en">${ing(e.correcto)}</span></p>
</div>
<p class="porque"><strong>Por qué:</strong> ${rico(e.porque)}</p>
</div>`).join('\n')}
</section>

<section aria-labelledby="s-palabras">
<h2 id="s-palabras">Palabras clave</h2>
<dl class="kw">
${l.palabras.map((p) => `<div>
<dt lang="en">${esc(p.palabra)}</dt>
<dd>${rico(p.uso)}</dd>
<dd>${(p.ejemplos ?? [p.ejemplo]).map((e) => `<p class="en">${ing(e.en)}</p><p class="es">${rico(e.es)}</p>`).join('')}</dd>
</div>`).join('\n')}
</dl>
</section>

${l.quizzes.map((q, i) => quiz(q, i + 1, 'quiz')).join('\n\n')}

${invitacion()}`;
  return documento({ titulo: l.titulo, descripcion: l.descripcion, url: `${SITIO}${rutaLeccion(l)}`, noindex: l.borrador, cuerpo, js: JS });
}

const PLANTILLAS = { gramatica: { validar: validarGramatica, pagina: paginaGramatica } };

// ── Lectura y validación ─────────────────────────────────────────────────────
const errores = [];
const lecciones = [];

for (const categoria of readdirSync(CONTENIDO, { withFileTypes: true })) {
  if (!categoria.isDirectory()) continue;
  if (!(categoria.name in CATEGORIAS)) {
    errores.push(`content/ingles-gratis/${categoria.name}: carpeta desconocida (usa ${Object.keys(CATEGORIAS).join(', ')}).`);
    continue;
  }
  for (const archivo of readdirSync(join(CONTENIDO, categoria.name))) {
    if (!archivo.endsWith('.json')) continue;
    const ruta = `content/ingles-gratis/${categoria.name}/${archivo}`;
    const falta = (campo, motivo = 'falta o está vacío') => errores.push(`${ruta}: «${campo}» ${motivo}.`);
    const slug = basename(archivo, '.json');
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) errores.push(`${ruta}: el nombre del archivo debe ser minúsculas, números y guiones.`);
    if (!PLANTILLAS[categoria.name]) { errores.push(`${ruta}: todavía no hay plantilla para la categoría «${categoria.name}».`); continue; }

    let d;
    try { d = JSON.parse(readFileSync(join(CONTENIDO, categoria.name, archivo), 'utf8')); }
    catch (e) { errores.push(`${ruta}: JSON inválido (${e.message}).`); continue; }

    if (typeof d.borrador !== 'boolean') falta('borrador', 'debe ser true o false');
    if (!texto(d.titulo)) falta('titulo');
    if (!texto(d.descripcion)) falta('descripcion');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.fecha ?? '')) falta('fecha', 'debe ser AAAA-MM-DD (ordena «Lecciones recientes»)');
    PLANTILLAS[categoria.name].validar(d, falta);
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

// ── Escritura ────────────────────────────────────────────────────────────────
rmSync(join(DIST, 'ingles-gratis'), { recursive: true, force: true });
const generadas = lecciones.filter((l) => !(l.borrador && EN_PRODUCCION));
for (const l of generadas) {
  const carpeta = join(DIST, 'ingles-gratis', l.categoria, l.slug);
  mkdirSync(carpeta, { recursive: true });
  writeFileSync(join(carpeta, 'index.html'), PLANTILLAS[l.categoria].pagina(l));
}

// Portada y secciones: salen de las mismas lecciones que se muestran (en producción, sin borradores).
// Una sección sin lecciones no se genera; sin ninguna lección tampoco hay portada.
const seccionesConLecciones = Object.keys(CATEGORIAS).filter((c) => generadas.some((l) => l.categoria === c));
if (generadas.length) {
  mkdirSync(join(DIST, 'ingles-gratis'), { recursive: true });
  writeFileSync(join(DIST, 'ingles-gratis', 'index.html'), paginaPortada(generadas));
  for (const c of seccionesConLecciones) {
    writeFileSync(join(DIST, 'ingles-gratis', c, 'index.html'), paginaSeccion(c, generadas.filter((l) => l.categoria === c)));
  }
}

// Sitemap: el inicio, las lecciones que no son borrador y las páginas que las listan.
const publicadas = lecciones.filter((l) => !l.borrador);
const urls = [
  SITIO,
  ...(publicadas.length ? [`${SITIO}${INGLES_GRATIS}`] : []),
  ...Object.keys(CATEGORIAS).filter((c) => publicadas.some((l) => l.categoria === c)).map((c) => `${SITIO}${INGLES_GRATIS}/${c}`),
  ...publicadas.map((l) => `${SITIO}${rutaLeccion(l)}`),
];
writeFileSync(join(DIST, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${u}</loc></url>`).join('\n')}\n</urlset>\n`);

console.log(`Inglés gratis: ${generadas.length} lección(es) + ${generadas.length ? 1 + seccionesConLecciones.length : 0} página(s) de portada/sección, ${urls.length - 1} URL(s) en el sitemap${EN_PRODUCCION ? ' (producción: sin borradores)' : ''}.`);
