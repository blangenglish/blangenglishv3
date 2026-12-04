// @ts-nocheck
/**
 * Campañas de correo.
 *
 * Tres pasos en una pantalla: a quién, qué dice, y enviar.
 *
 * La idea que gobierna el diseño es que **lo que ves en la lista es
 * exactamente lo que se envía**. El filtro solo sirve para armar la lista;
 * después quitas o añades a mano a quien quieras, y lo que se guarda en la
 * campaña son esas personas concretas. Nada se resuelve «otra vez» en el
 * momento del envío, que es como se mandan correos a quien no tocaba.
 *
 * Quien esté dado de baja aparece marcado y no se puede marcar: esa casilla
 * no la decide el panel.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Mail, Plus, Send, Eye, Loader2, Trash2, Users, ArrowLeft, Copy,
  CheckCircle2, XCircle, MinusCircle, RefreshCw, FlaskConical,
} from 'lucide-react';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { Button } from '@/components/ui/button';
import {
  listarCampanas, obtenerCampana, guardarCampana, borrarCampana, duplicarCampana,
  renombrarCampana,
  buscarCandidatos, previsualizar, enviarPrueba, enviarCampana, ESTADOS,
} from '@/lib/campanas';

const FILTRO_INICIAL = {
  // El corte que más se usa: gente registrada que todavía no arranca.
  estados: ['pending', 'disabled'],
  ha_pagado: 'cualquiera',
  nivel: 'cualquiera',
  pais: 'cualquiera',
};

const CAMPANA_NUEVA = () => ({
  // Con la fecha dentro, una campaña que nadie renombró sigue siendo
  // reconocible en la lista meses después.
  nombre: `Campaña del ${new Date().toLocaleDateString('es-CO', { day: 'numeric', month: 'long' })}`,
  asunto: '',
  preencabezado: '',
  contenido: {
    titulo: '',
    parrafos: [''],
    boton_texto: 'Ver precios',
    boton_url: '/ingles',
    imagen_url: '',
    despedida: 'Un abrazo,\nEl equipo de BLANG',
  },
  audiencia: { ...FILTRO_INICIAL },
  destinatarios: [],
});

const ETIQUETA_ESTADO = {
  pending: 'Pendiente',
  disabled: 'Deshabilitado',
  active: 'Activo',
};

export default function AdminEmails() {
  const [vista, setVista] = useState('lista'); // lista | editor
  const [campanas, setCampanas] = useState([]);
  const [campana, setCampana] = useState(null);
  const [envios, setEnvios] = useState([]);
  const [candidatos, setCandidatos] = useState([]);
  const [elegidos, setElegidos] = useState(new Set());
  const [cargando, setCargando] = useState(true);
  const [ocupado, setOcupado] = useState(false);
  const [msg, setMsg] = useState(null);
  const [htmlPrevia, setHtmlPrevia] = useState(null);
  const [confirmando, setConfirmando] = useState(false);
  // Último nombre que de verdad está en la base. Sirve para no mandar una
  // petición por cada vez que el cursor sale del campo sin haber tocado nada,
  // y para poder deshacer si lo dejan vacío.
  const nombreGuardado = useRef('');

  const aviso = (tipo, texto) => setMsg({ tipo, texto });

  const cargarLista = useCallback(async () => {
    setCargando(true);
    try {
      setCampanas(await listarCampanas());
    } catch (e) {
      aviso('error', e.message);
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => { void cargarLista(); }, [cargarLista]);

  /* ── Abrir / crear ──────────────────────────────────────────────── */

  const abrir = async (id) => {
    setOcupado(true); setMsg(null);
    try {
      const { campana: bruta, envios: e } = await obtenerCampana(id);
      // Una fila guardada por una versión anterior puede venir sin algún
      // campo. Se completa aquí para que los inputs nunca pasen de
      // «sin control» a «con control», que es un aviso de React y un salto
      // de cursor para quien escribe.
      const base = CAMPANA_NUEVA();
      const c = {
        ...bruta,
        nombre: bruta.nombre ?? base.nombre,
        asunto: bruta.asunto ?? '',
        preencabezado: bruta.preencabezado ?? '',
        contenido: { ...base.contenido, ...(bruta.contenido ?? {}) },
        audiencia: { ...FILTRO_INICIAL, ...(bruta.audiencia ?? {}) },
        destinatarios: bruta.destinatarios ?? [],
      };
      setCampana(c);
      nombreGuardado.current = c.nombre;
      setEnvios(e);
      setElegidos(new Set(c.destinatarios.map((d) => d.student_id)));
      await refrescarCandidatos(c.audiencia, c.destinatarios);
      setVista('editor');
    } catch (e) {
      aviso('error', e.message);
    } finally { setOcupado(false); }
  };

  const nueva = async () => {
    const c = CAMPANA_NUEVA();
    setCampana(c);
    nombreGuardado.current = c.nombre;
    setEnvios([]);
    setElegidos(new Set());
    setVista('editor');
    await refrescarCandidatos(c.audiencia, []);
  };

  /* ── Audiencia ──────────────────────────────────────────────────── */

  const refrescarCandidatos = async (filtro, yaElegidos) => {
    setOcupado(true);
    try {
      const lista = await buscarCandidatos(filtro);
      setCandidatos(lista);
      // Al cambiar el filtro se marca a todo el que pueda recibir, salvo que
      // la campaña ya traiga una selección hecha a mano.
      if (!yaElegidos?.length) {
        setElegidos(new Set(
          lista.filter((c) => !c.sin_correo && !c.dado_de_baja).map((c) => c.student_id),
        ));
      }
    } catch (e) {
      aviso('error', e.message);
    } finally { setOcupado(false); }
  };

  const cambiarFiltro = async (cambios) => {
    const audiencia = { ...campana.audiencia, ...cambios };
    setCampana((c) => ({ ...c, audiencia }));
    await refrescarCandidatos(audiencia, []);
  };

  const alternarEstado = (id) => {
    const actuales = campana.audiencia.estados ?? [];
    const estados = actuales.includes(id)
      ? actuales.filter((e) => e !== id)
      : [...actuales, id];
    void cambiarFiltro({ estados });
  };

  const seleccionables = useMemo(
    () => candidatos.filter((c) => !c.sin_correo && !c.dado_de_baja),
    [candidatos],
  );

  const alternarPersona = (c) => {
    if (c.sin_correo || c.dado_de_baja) return;
    setElegidos((prev) => {
      const s = new Set(prev);
      if (s.has(c.student_id)) s.delete(c.student_id); else s.add(c.student_id);
      return s;
    });
  };

  const destinatarios = useMemo(
    () => seleccionables
      .filter((c) => elegidos.has(c.student_id))
      .map((c) => ({ student_id: c.student_id, nombre: c.nombre, email: c.email })),
    [seleccionables, elegidos],
  );

  /* ── Contenido ──────────────────────────────────────────────────── */

  const editar = (cambios) => setCampana((c) => ({ ...c, ...cambios }));
  const editarContenido = (cambios) =>
    setCampana((c) => ({ ...c, contenido: { ...c.contenido, ...cambios } }));

  const editarParrafo = (i, texto) =>
    editarContenido({
      parrafos: (campana.contenido.parrafos ?? []).map((p, j) => (j === i ? texto : p)),
    });

  /* ── Acciones ───────────────────────────────────────────────────── */

  const guardar = async () => {
    setOcupado(true); setMsg(null);
    try {
      const guardada = await guardarCampana({ ...campana, destinatarios });
      setCampana(guardada);
      nombreGuardado.current = guardada.nombre;
      aviso('ok', 'Borrador guardado.');
      await cargarLista();
      return guardada;
    } catch (e) {
      aviso('error', e.message);
      return null;
    } finally { setOcupado(false); }
  };

  const verPrevia = async () => {
    setOcupado(true); setMsg(null);
    try {
      setHtmlPrevia(await previsualizar({
        contenido: campana.contenido,
        preencabezado: campana.preencabezado,
      }));
    } catch (e) {
      aviso('error', e.message);
    } finally { setOcupado(false); }
  };

  const prueba = async () => {
    setOcupado(true); setMsg(null);
    try {
      // Sin dirección: va al correo del admin que tiene la sesión abierta.
      const r = await enviarPrueba({
        contenido: campana.contenido,
        asunto: campana.asunto,
        preencabezado: campana.preencabezado,
      });
      aviso('ok', `Prueba enviada a ${r.destino}. Revisa tu bandeja.`);
    } catch (e) {
      aviso('error', e.message);
    } finally { setOcupado(false); }
  };

  const enviarDeVerdad = async () => {
    setConfirmando(false);
    const guardada = await guardar();
    if (!guardada?.id) return;

    setOcupado(true); setMsg(null);
    try {
      const r = await enviarCampana(guardada.id);
      const partes = [`${r.enviados} enviados`];
      if (r.fallidos) partes.push(`${r.fallidos} fallidos`);
      if (r.omitidos) partes.push(`${r.omitidos} omitidos por estar de baja`);
      if (r.restantes) partes.push(`${r.restantes} pendientes — pulsa Enviar otra vez para seguir`);
      aviso(r.fallidos || r.restantes ? 'aviso' : 'ok', partes.join(' · '));
      await abrir(guardada.id);
      await cargarLista();
    } catch (e) {
      aviso('error', e.message);
    } finally { setOcupado(false); }
  };

  const eliminar = async (id) => {
    if (!window.confirm('¿Borrar esta campaña y su historial de envíos? No se puede deshacer.')) return;
    setOcupado(true);
    try {
      await borrarCampana(id);
      await cargarLista();
      aviso('ok', 'Campaña borrada.');
    } catch (e) {
      aviso('error', e.message);
    } finally { setOcupado(false); }
  };

  /**
   * Guarda el nombre al salir del campo. Va por su cuenta y no con el resto
   * del borrador porque el nombre es interno —no sale en el correo— y por eso
   * se puede cambiar también en una campaña ya enviada, que es justo cuando
   * hace falta: para reconocerla dentro de seis meses.
   */
  const renombrar = async () => {
    const nombre = String(campana?.nombre ?? '').trim();
    if (!campana?.id) return;           // aún no existe: se guarda con el resto
    if (!nombre) {                      // vacío no es un nombre: se deshace
      setCampana((c) => ({ ...c, nombre: nombreGuardado.current }));
      return;
    }
    if (nombre === nombreGuardado.current) return;
    try {
      await renombrarCampana(campana.id, nombre);
      nombreGuardado.current = nombre;
      setCampana((c) => ({ ...c, nombre }));
      await cargarLista();
      aviso('ok', 'Nombre cambiado.');
    } catch (e) {
      aviso('error', e.message);
    }
  };

  /** Copia una campaña en un borrador nuevo y lo abre para editarlo. */
  const duplicar = async (id) => {
    setOcupado(true);
    try {
      const copia = await duplicarCampana(id);
      await abrir(copia.id);
      aviso('ok', 'Copiada. Este es un borrador nuevo: nadie ha recibido nada.');
    } catch (e) {
      aviso('error', e.message);
    } finally { setOcupado(false); }
  };

  const yaEnviada = campana?.estado === 'enviado';
  // Si una tanda quedó a medias, parte de la lista ya recibió el correo. El
  // texto se congela para que nadie reciba una versión distinta; la lista de
  // personas sí se puede seguir tocando, porque reciben lo mismo.
  const aMedias = campana?.estado === 'enviando';
  const textoFijo = yaEnviada || aMedias;

  /* ── Pintado ────────────────────────────────────────────────────── */

  const Aviso = () => msg && (
    <div className={`mb-5 rounded-xl px-4 py-3 text-sm font-medium border ${
      msg.tipo === 'ok' ? 'bg-green-50 text-green-800 border-green-200'
        : msg.tipo === 'aviso' ? 'bg-amber-50 text-amber-900 border-amber-200'
          : 'bg-red-50 text-red-800 border-red-200'}`}>
      {msg.texto}
    </div>
  );

  if (vista === 'lista') {
    return (
      <AdminLayout>
        <div className="max-w-5xl mx-auto">
          <header className="flex items-start justify-between gap-4 mb-6">
            <div>
              <h1 className="text-2xl font-black flex items-center gap-2">
                <Mail className="w-6 h-6 text-primary" /> Campañas de correo
              </h1>
              <p className="text-sm text-muted-foreground mt-1">
                Escribe una oferta, elige a quién se la mandas y envíala. Cada
                correo lleva su enlace para darse de baja, como manda la ley.
              </p>
            </div>
            <Button onClick={nueva} disabled={ocupado}>
              <Plus className="w-4 h-4 mr-1" /> Nueva campaña
            </Button>
          </header>

          <Aviso />

          {cargando ? (
            <div className="flex justify-center py-20">
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
            </div>
          ) : campanas.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border p-12 text-center">
              <Mail className="w-10 h-10 mx-auto text-muted-foreground/40" />
              <p className="mt-3 font-semibold">Todavía no hay campañas</p>
              <p className="text-sm text-muted-foreground mt-1">
                Empieza por una: puedes guardarla como borrador y enviártela a ti
                mismo antes de mandarla a nadie.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {campanas.map((c) => (
                <div key={c.id}
                     className="rounded-2xl border border-border bg-card p-4 flex items-center gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-bold truncate">{c.nombre}</h3>
                      <EstadoCampana estado={c.estado} />
                    </div>
                    <p className="text-sm text-muted-foreground truncate mt-0.5">
                      {c.asunto || <em>sin asunto</em>}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {c.enviado_en
                        ? `Enviada el ${new Date(c.enviado_en).toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' })}`
                        : `Creada el ${new Date(c.creado_en).toLocaleDateString('es-CO', { day: 'numeric', month: 'long' })}`}
                      {c.total_enviados > 0 && ` · ${c.total_enviados} enviados`}
                      {c.total_fallidos > 0 && ` · ${c.total_fallidos} fallidos`}
                    </p>
                  </div>
                  <Button size="sm" variant="secondary" onClick={() => abrir(c.id)} disabled={ocupado}>
                    {c.estado === 'enviado' ? 'Ver' : 'Editar'}
                  </Button>
                  {/* La salida de una ya enviada: una enviada no se reescribe,
                      así que repetir una oferta que funcionó es copiarla. */}
                  <Button size="sm" variant="ghost" onClick={() => duplicar(c.id)} disabled={ocupado}
                          title="Hacer una copia para editarla">
                    <Copy className="w-4 h-4" />
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => eliminar(c.id)} disabled={ocupado}
                          title="Borrar campaña">
                    <Trash2 className="w-4 h-4 text-red-600" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      </AdminLayout>
    );
  }

  /* ── Editor ─────────────────────────────────────────────────────── */

  return (
    <AdminLayout>
      <div className="max-w-5xl mx-auto pb-28">
        <button onClick={() => { setVista('lista'); setMsg(null); }}
                className="text-sm text-muted-foreground hover:text-foreground flex items-center gap-1 mb-4">
          <ArrowLeft className="w-4 h-4" /> Volver a las campañas
        </button>

        <header className="mb-6">
          {/* El nombre se puede cambiar siempre, también en una ya enviada:
              es interno y no sale en el correo. Se guarda al salir del campo,
              porque en una enviada no hay botón de guardar que pulsar. */}
          <label className="text-xs font-semibold text-muted-foreground">
            Nombre de la campaña
          </label>
          <input
            className="block text-2xl font-black bg-transparent border-b-2 border-dashed border-border hover:border-muted-foreground focus:border-primary focus:border-solid outline-none w-full py-1"
            value={campana.nombre}
            onChange={(e) => editar({ nombre: e.target.value })}
            onBlur={renombrar}
            onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
            placeholder="Por ejemplo: Navidad 25% — diciembre"
          />
          <p className="text-sm text-muted-foreground mt-1">
            {yaEnviada
              ? 'Ya se envió: el texto y la lista quedan como salieron. El nombre sí puedes cambiarlo.'
              : 'Solo para ti. No sale en el correo.'}
          </p>
          {yaEnviada && (
            <Button size="sm" variant="secondary" className="mt-3"
                    onClick={() => duplicar(campana.id)} disabled={ocupado}>
              <Copy className="w-3 h-3 mr-1" /> Hacer una copia para editarla
            </Button>
          )}
        </header>

        <Aviso />

        {/* ── 1. A quién ───────────────────────────────────────── */}
        <section className="rounded-2xl border border-border bg-card p-5 mb-5">
          <h2 className="font-bold flex items-center gap-2">
            <Users className="w-4 h-4 text-primary" /> 1 · A quién le llega
          </h2>
          <p className="text-sm text-muted-foreground mt-1 mb-4">
            El filtro arma la lista; después quita o añade a quien quieras. Se
            envía exactamente a los que queden marcados.
          </p>

          <div className="grid sm:grid-cols-2 gap-4 mb-4">
            <div>
              <span className="text-xs font-semibold text-muted-foreground">Estado de la cuenta</span>
              <div className="flex flex-wrap gap-2 mt-2">
                {ESTADOS.map((e) => {
                  const activo = (campana.audiencia.estados ?? []).includes(e.id);
                  return (
                    <button
                      key={e.id}
                      disabled={yaEnviada || ocupado}
                      onClick={() => alternarEstado(e.id)}
                      title={e.ayuda}
                      className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-colors ${
                        activo ? 'bg-primary text-primary-foreground border-primary'
                               : 'bg-background text-muted-foreground border-border hover:border-primary/40'}`}
                    >
                      {e.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="block">
              <span className="text-xs font-semibold text-muted-foreground">¿Ha pagado alguna vez?</span>
              <select
                className="mt-2 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                value={campana.audiencia.ha_pagado}
                disabled={yaEnviada || ocupado}
                onChange={(e) => cambiarFiltro({ ha_pagado: e.target.value })}
              >
                <option value="cualquiera">Da igual</option>
                <option value="no">Nunca ha pagado</option>
                <option value="si">Ya ha pagado</option>
              </select>
            </label>
          </div>

          <div className="flex items-center justify-between mb-2">
            <p className="text-sm font-semibold">
              {elegidos.size} de {seleccionables.length} marcados
              {candidatos.length !== seleccionables.length && (
                <span className="font-normal text-muted-foreground">
                  {' '}· {candidatos.length - seleccionables.length} no pueden recibir
                </span>
              )}
            </p>
            {!yaEnviada && (
              <div className="flex gap-2">
                <Button size="sm" variant="ghost"
                        onClick={() => setElegidos(new Set(seleccionables.map((c) => c.student_id)))}>
                  Marcar todos
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setElegidos(new Set())}>
                  Ninguno
                </Button>
                <Button size="sm" variant="ghost" disabled={ocupado}
                        onClick={() => refrescarCandidatos(campana.audiencia, [])}
                        title="Volver a consultar la base">
                  <RefreshCw className="w-4 h-4" />
                </Button>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-border divide-y divide-border max-h-80 overflow-y-auto">
            {candidatos.length === 0 && (
              <p className="p-4 text-sm text-muted-foreground">
                Nadie cumple ese filtro. Prueba a marcar otro estado de cuenta.
              </p>
            )}
            {candidatos.map((c) => {
              const bloqueado = c.sin_correo || c.dado_de_baja;
              return (
                <label key={c.student_id}
                       className={`flex items-center gap-3 px-4 py-2.5 text-sm ${
                         bloqueado ? 'opacity-50' : 'cursor-pointer hover:bg-muted/40'}`}>
                  <input
                    type="checkbox"
                    className="w-4 h-4 accent-[var(--primary)]"
                    checked={elegidos.has(c.student_id)}
                    disabled={bloqueado || yaEnviada}
                    onChange={() => alternarPersona(c)}
                  />
                  <span className="flex-1 min-w-0">
                    <span className="font-semibold">{c.nombre || 'Sin nombre'}</span>
                    <span className="text-muted-foreground"> · {c.email || 'sin correo'}</span>
                  </span>
                  <span className="text-xs text-muted-foreground shrink-0">
                    {ETIQUETA_ESTADO[c.account_status] ?? c.account_status}
                  </span>
                  {c.dado_de_baja && (
                    <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full shrink-0">
                      se dio de baja
                    </span>
                  )}
                  {c.sin_correo && (
                    <span className="text-[10px] font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-full shrink-0">
                      sin correo
                    </span>
                  )}
                </label>
              );
            })}
          </div>
        </section>

        {/* ── 2. Qué dice ──────────────────────────────────────── */}
        <section className="rounded-2xl border border-border bg-card p-5 mb-5 space-y-4">
          <div>
            <h2 className="font-bold">2 · Qué dice el correo</h2>
            <p className="text-sm text-muted-foreground mt-1">
              Escribe <code className="bg-muted px-1 rounded">{'{nombre}'}</code> donde
              quieras que aparezca el nombre de cada persona.
            </p>
            {aMedias && (
              <p className="text-sm text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 mt-3">
                Parte de la lista ya recibió este correo, así que el texto queda
                fijo: si cambiara ahora, unos tendrían una oferta y otros otra.
                Puedes seguir enviando a quien falta, o duplicarla para escribir
                algo distinto.
              </p>
            )}
          </div>

          <Campo label="Asunto" ayuda="Lo primero que se lee en la bandeja."
                 valor={campana.asunto} disabled={textoFijo}
                 onChange={(v) => editar({ asunto: v })} />

          <Campo label="Línea de adelanto"
                 ayuda="El texto gris que Gmail enseña junto al asunto. Opcional."
                 valor={campana.preencabezado} disabled={textoFijo}
                 onChange={(v) => editar({ preencabezado: v })} />

          <Campo label="Título dentro del correo" valor={campana.contenido.titulo}
                 disabled={textoFijo} onChange={(v) => editarContenido({ titulo: v })} />

          <div>
            <span className="text-xs font-semibold text-muted-foreground">Texto</span>
            {/* Lo natural es pegar el correo entero aquí, no ir trozo a trozo,
                así que la caja es grande y los saltos de línea se respetan. */}
            <p className="text-xs text-muted-foreground mt-0.5">
              Escríbelo o pégalo entero. Se respeta como lo escribas: deja una
              línea en blanco para separar párrafos.
            </p>
            <div className="space-y-2 mt-2">
              {(campana.contenido.parrafos ?? []).map((p, i) => (
                <div key={i} className="flex gap-2">
                  <textarea
                    rows={12}
                    className="flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm leading-relaxed resize-y"
                    value={p}
                    disabled={textoFijo}
                    onChange={(e) => editarParrafo(i, e.target.value)}
                    placeholder={'El texto del correo.\n\nUna línea en blanco empieza un párrafo nuevo.'}
                  />
                  {!textoFijo && (campana.contenido.parrafos ?? []).length > 1 && (
                    <Button size="sm" variant="ghost" title="Quitar párrafo"
                            onClick={() => editarContenido({
                              parrafos: campana.contenido.parrafos.filter((_, j) => j !== i),
                            })}>
                      <Trash2 className="w-4 h-4 text-red-600" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
            {/* Ya no hay botón de «añadir párrafo»: para eso está dar dos
                veces a Enter. Las cajas de más solo salen en campañas
                guardadas antes, y se pueden quitar una a una. */}
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <Campo label="Texto del botón" valor={campana.contenido.boton_texto}
                   disabled={textoFijo} onChange={(v) => editarContenido({ boton_texto: v })} />
            <Campo label="Adónde lleva el botón"
                   ayuda="Una ruta del sitio (/ingles) o un enlace completo."
                   valor={campana.contenido.boton_url}
                   disabled={textoFijo} onChange={(v) => editarContenido({ boton_url: v })} />
          </div>

          <Campo label="Imagen de cabecera (opcional)"
                 ayuda="Enlace a una imagen. Se ve a lo ancho, debajo del logo."
                 valor={campana.contenido.imagen_url}
                 disabled={textoFijo} onChange={(v) => editarContenido({ imagen_url: v })} />

          <div>
            <span className="text-xs font-semibold text-muted-foreground">Despedida</span>
            <textarea
              rows={3}
              className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm resize-y"
              value={campana.contenido.despedida ?? ''}
              disabled={textoFijo}
              onChange={(e) => editarContenido({ despedida: e.target.value })}
            />
          </div>
        </section>

        {/* ── 3. Historial, si ya se envió ─────────────────────── */}
        {envios.length > 0 && (
          <section className="rounded-2xl border border-border bg-card p-5 mb-5">
            <h2 className="font-bold mb-3">3 · Qué pasó con cada uno</h2>
            <div className="rounded-xl border border-border divide-y divide-border max-h-72 overflow-y-auto">
              {envios.map((e, i) => (
                <div key={i} className="flex items-center gap-3 px-4 py-2 text-sm">
                  {e.estado === 'enviado' && <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0" />}
                  {e.estado === 'fallido' && <XCircle className="w-4 h-4 text-red-600 shrink-0" />}
                  {e.estado === 'omitido' && <MinusCircle className="w-4 h-4 text-amber-600 shrink-0" />}
                  <span className="flex-1 min-w-0 truncate">
                    <span className="font-semibold">{e.nombre || 'Sin nombre'}</span>
                    <span className="text-muted-foreground"> · {e.email}</span>
                  </span>
                  {e.motivo && (
                    <span className="text-xs text-red-700 truncate max-w-[40%]" title={e.motivo}>
                      {e.motivo}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ── Vista previa ─────────────────────────────────────── */}
        {htmlPrevia && (
          <section className="rounded-2xl border border-border bg-card p-5 mb-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-bold">Así se va a ver</h2>
              <Button size="sm" variant="ghost" onClick={() => setHtmlPrevia(null)}>Cerrar</Button>
            </div>
            <iframe
              title="Vista previa del correo"
              srcDoc={htmlPrevia}
              sandbox=""
              className="w-full h-[600px] rounded-xl border border-border bg-white"
            />
          </section>
        )}

        {/* ── Barra de acciones ────────────────────────────────── */}
        {!yaEnviada && (
          <div className="fixed bottom-0 left-0 right-0 bg-background/95 backdrop-blur border-t border-border px-4 py-3 z-50">
            <div className="max-w-5xl mx-auto flex flex-wrap items-center gap-2 justify-end">
              <span className="mr-auto text-sm font-semibold">
                {destinatarios.length} {destinatarios.length === 1 ? 'destinatario' : 'destinatarios'}
              </span>
              <Button variant="ghost" onClick={verPrevia} disabled={ocupado}>
                <Eye className="w-4 h-4 mr-1" /> Vista previa
              </Button>
              <Button variant="ghost" onClick={prueba} disabled={ocupado || !campana.asunto.trim()}>
                <FlaskConical className="w-4 h-4 mr-1" /> Enviarme una prueba
              </Button>
              <Button variant="secondary" onClick={guardar} disabled={ocupado}>
                {ocupado ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : null}
                Guardar borrador
              </Button>
              <Button
                onClick={() => setConfirmando(true)}
                disabled={ocupado || destinatarios.length === 0 || !campana.asunto.trim()}
              >
                <Send className="w-4 h-4 mr-1" /> Enviar
              </Button>
            </div>
          </div>
        )}

        {/* ── Confirmación ─────────────────────────────────────── */}
        {confirmando && (
          <div className="fixed inset-0 z-[60] bg-black/50 flex items-center justify-center p-4">
            <div className="bg-background rounded-2xl p-6 max-w-md w-full shadow-2xl">
              <h3 className="text-lg font-black">¿Enviar ahora?</h3>
              <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
                Se va a enviar «<strong className="text-foreground">{campana.asunto}</strong>» a{' '}
                <strong className="text-foreground">{destinatarios.length} personas</strong>.
                Una vez enviado no se puede retirar.
              </p>
              <p className="text-sm text-muted-foreground mt-2">
                ¿Te enviaste antes una prueba a ti mismo? Es la forma de ver el
                correo tal como les va a llegar.
              </p>
              <div className="flex justify-end gap-2 mt-5">
                <Button variant="ghost" onClick={() => setConfirmando(false)}>Cancelar</Button>
                <Button onClick={enviarDeVerdad}>
                  <Send className="w-4 h-4 mr-1" /> Sí, enviar
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}

/* ── Piezas ──────────────────────────────────────────────────────── */

function Campo({ label, ayuda, valor, onChange, disabled }) {
  return (
    <label className="block">
      <span className="text-xs font-semibold text-muted-foreground">{label}</span>
      {ayuda && <span className="block text-xs text-muted-foreground/80">{ayuda}</span>}
      <input
        className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
        value={valor ?? ''}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}

function EstadoCampana({ estado }) {
  const estilos = {
    borrador: 'text-slate-700 bg-slate-100',
    enviando: 'text-amber-800 bg-amber-100',
    enviado: 'text-green-800 bg-green-100',
  };
  const texto = { borrador: 'Borrador', enviando: 'A medio enviar', enviado: 'Enviada' };
  return (
    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${estilos[estado] ?? estilos.borrador}`}>
      {texto[estado] ?? estado}
    </span>
  );
}
