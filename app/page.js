"use client";

import { useEffect, useState, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import {
  Search,
  Plus,
  Snowflake,
  Check,
  Bell,
  AlertTriangle,
  Beef,
  Fish,
  Carrot,
  Milk,
  Package,
  LayoutGrid,
  X,
  Calendar,
  Sparkles,
  BellRing,
} from "lucide-react";

const CATEGORIAS = [
  { id: "Todos", label: "Todos", icon: LayoutGrid },
  { id: "Carnes", label: "Carnes", icon: Beef },
  { id: "Pescados", label: "Pescados", icon: Fish },
  { id: "Verduras", label: "Verduras", icon: Carrot },
  { id: "Lácteos", label: "Lácteos", icon: Milk },
  { id: "Otros", label: "Otros", icon: Package },
];

function parseFechaLocal(fechaStr) {
  if (!fechaStr) return null;
  const [y, m, d] = fechaStr.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function calcularDiasRestantes(fechaStr) {
  const fecha = parseFechaLocal(fechaStr);
  if (!fecha) return null;
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const diffMs = fecha.getTime() - hoy.getTime();
  return Math.round(diffMs / (1000 * 60 * 60 * 24));
}

function formatearFechaCorta(fechaStr) {
  if (!fechaStr) return "";
  const [y, m, d] = fechaStr.split("-");
  return `${d}/${m}/${y.slice(2)}`;
}

function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export default function DespensaApp() {
  const [productos, setProductos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [busqueda, setBusqueda] = useState("");
  const [categoriaActiva, setCategoriaActiva] = useState("Todos");
  const [creandoProducto, setCreandoProducto] = useState(false);

  // Modal añadir lote (+1 o congelado)
  const [modalProducto, setModalProducto] = useState(null);
  const [nuevaFecha, setNuevaFecha] = useState("");
  const [esCongelado, setEsCongelado] = useState(false);

  // Paneles de campanas
  const [panelNaranja, setPanelNaranja] = useState(false);
  const [panelNegro, setPanelNegro] = useState(false);

  // Estado notificaciones push
  const [pushActivo, setPushActivo] = useState(false);

  async function cargarDatos() {
    setCargando(true);
    const { data, error } = await supabase
      .from("productos")
      .select("*, lotes(*)")
      .order("nombre", { ascending: true });

    if (!error && data) {
      setProductos(data);
    }
    setCargando(false);
  }

  useEffect(() => {
    cargarDatos();
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    if (typeof Notification !== "undefined" && Notification.permission === "granted") {
      setPushActivo(true);
    }
  }, []);

  async function activarNotificaciones() {
    try {
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
        alert("Tu navegador no soporta notificaciones push.");
        return;
      }
      const permiso = await Notification.requestPermission();
      if (permiso !== "granted") {
        alert("Debes permitir las notificaciones en el navegador.");
        return;
      }

      const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      if (!vapidKey) {
        setPushActivo(true);
        alert("Permiso concedido. Falta configurar NEXT_PUBLIC_VAPID_PUBLIC_KEY en Vercel.");
        return;
      }

      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidKey),
      });

      await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sub),
      });

      setPushActivo(true);
      alert("Notificación única diaria activada en este dispositivo.");
    } catch (err) {
      alert("Error al activar notificaciones: " + err.message);
    }
  }

  async function crearNuevoProducto(nombreNuevo) {
    const limpio = nombreNuevo.trim();
    if (!limpio) return;
    setCreandoProducto(true);

    try {
      const res = await fetch("/api/clasificar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nombre: limpio }),
      });
      const infoIA = await res.json();

      const nombreCapitalizado = limpio.charAt(0).toUpperCase() + limpio.slice(1);
      const { data, error } = await supabase
        .from("productos")
        .insert({
          nombre: nombreCapitalizado,
          categoria: infoIA.categoria || "Otros",
          dias_verde: infoIA.dias_verde ?? 2,
          dias_amarillo: infoIA.dias_amarillo ?? 5,
          consejo_ia: infoIA.consejo_ia || "",
        })
        .select("*, lotes(*)")
        .single();

      if (!error && data) {
        setProductos((prev) => [...prev, { ...data, lotes: [] }].sort((a, b) => a.nombre.localeCompare(b.nombre)));
        setBusqueda("");
        abrirModalLote(data, false);
      }
    } finally {
      setCreandoProducto(false);
    }
  }

  function abrirModalLote(producto, congeladoPorDefecto = false) {
    setModalProducto(producto);
    setEsCongelado(congeladoPorDefecto);
    const hoy = new Date();
    hoy.setDate(hoy.getDate() + 3);
    setNuevaFecha(hoy.toISOString().split("T")[0]);
  }

  async function guardarLote(e) {
    e.preventDefault();
    if (!modalProducto) return;

    const { data, error } = await supabase
      .from("lotes")
      .insert({
        producto_id: modalProducto.id,
        fecha_caducidad: esCongelado ? null : nuevaFecha || null,
        congelado: esCongelado,
      })
      .select()
      .single();

    if (!error && data) {
      setProductos((prev) =>
        prev.map((p) =>
          p.id === modalProducto.id ? { ...p, lotes: [...(p.lotes || []), data] } : p
        )
      );
      setModalProducto(null);
    }
  }

  async function eliminarLote(productoId, loteId) {
    const { error } = await supabase.from("lotes").delete().eq("id", loteId);
    if (!error) {
      setProductos((prev) =>
        prev.map((p) =>
          p.id === productoId
            ? { ...p, lotes: (p.lotes || []).filter((l) => l.id !== loteId) }
            : p
        )
      );
    }
  }

  async function congelarLote(productoId, loteId) {
    const { error } = await supabase
      .from("lotes")
      .update({ congelado: true, fecha_caducidad: null })
      .eq("id", loteId);

    if (!error) {
      setProductos((prev) =>
        prev.map((p) =>
          p.id === productoId
            ? {
                ...p,
                lotes: (p.lotes || []).map((l) =>
                  l.id === loteId ? { ...l, congelado: true, fecha_caducidad: null } : l
                ),
              }
            : p
        )
      );
    }
  }

  // Alertas: Campana Naranja (caduca mañana o hoy) y Campana Negra (ya caducados)
  const { alertasNaranjas, alertasNegras } = useMemo(() => {
    const naranjas = [];
    const negras = [];

    for (const prod of productos) {
      for (const lote of prod.lotes || []) {
        if (lote.congelado || !lote.fecha_caducidad) continue;
        const dias = calcularDiasRestantes(lote.fecha_caducidad);
        if (dias === 1 || dias === 0) {
          naranjas.push({ producto: prod, lote, dias });
        } else if (dias < 0) {
          const diasVencido = Math.abs(dias);
          let nivel = "rojo";
          if (diasVencido <= prod.dias_verde) nivel = "verde";
          else if (diasVencido <= prod.dias_amarillo) nivel = "amarillo";

          negras.push({ producto: prod, lote, diasVencido, nivel });
        }
      }
    }

    return { alertasNaranjas: naranjas, alertasNegras: negras };
  }, [productos]);

  const productosFiltrados = useMemo(() => {
    return productos.filter((p) => {
      const coincideCat = categoriaActiva === "Todos" || p.categoria === categoriaActiva;
      const coincideBusq = p.nombre.toLowerCase().includes(busqueda.trim().toLowerCase());
      return coincideCat && coincideBusq;
    });
  }, [productos, categoriaActiva, busqueda]);

  const existeExacto = productos.some(
    (p) => p.nombre.toLowerCase() === busqueda.trim().toLowerCase()
  );

  return (
    <div className="min-h-screen pb-20">
      {/* Cabecera */}
      <header className="sticky top-0 z-20 bg-white/90 backdrop-blur border-b border-slate-200">
        <div className="max-w-3xl mx-auto px-4 py-3.5 flex items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold tracking-tight text-slate-900">Mi Despensa</h1>
            <p className="text-xs text-slate-500">Control de caducidad y congelador</p>
          </div>

          <div className="flex items-center gap-2">
            {/* Botón activar notificación única diaria */}
            <button
              onClick={activarNotificaciones}
              title="Activar aviso diario en el móvil"
              className={`px-2.5 py-2 rounded-xl text-xs font-medium flex items-center gap-1.5 border transition ${
                pushActivo
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : "bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200"
              }`}
            >
              <BellRing className="w-4 h-4" />
              <span className="hidden sm:inline">{pushActivo ? "Aviso activo" : "Activar aviso"}</span>
            </button>

            {/* Campana Naranja: Caduca mañana */}
            <button
              onClick={() => {
                setPanelNaranja(!panelNaranja);
                setPanelNegro(false);
              }}
              className="relative p-2.5 rounded-xl bg-orange-50 text-orange-600 border border-orange-200 hover:bg-orange-100 transition"
              title="Caducan mañana"
            >
              <Bell className="w-5 h-5" />
              {alertasNaranjas.length > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-orange-500 text-white text-[11px] font-bold flex items-center justify-center">
                  {alertasNaranjas.length}
                </span>
              )}
            </button>

            {/* Campana Negra: Ya caducados con Semáforo IA */}
            <button
              onClick={() => {
                setPanelNegro(!panelNegro);
                setPanelNaranja(false);
              }}
              className="relative p-2.5 rounded-xl bg-slate-900 text-white hover:bg-slate-800 transition"
              title="Productos caducados"
            >
              <AlertTriangle className="w-5 h-5" />
              {alertasNegras.length > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-red-600 text-white text-[11px] font-bold flex items-center justify-center">
                  {alertasNegras.length}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Desplegable Campana Naranja */}
        {panelNaranja && (
          <div className="max-w-3xl mx-auto px-4 pb-4">
            <div className="bg-orange-50 border border-orange-200 rounded-2xl p-4">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-sm font-semibold text-orange-900 flex items-center gap-2">
                  <Bell className="w-4 h-4 text-orange-600" />
                  Próxima caducidad
                </h2>
                <button onClick={() => setPanelNaranja(false)} className="text-orange-700">
                  <X className="w-4 h-4" />
                </button>
              </div>
              {alertasNaranjas.length === 0 ? (
                <p className="text-xs text-orange-800">No hay alimentos que caduquen hoy ni mañana.</p>
              ) : (
                <div className="space-y-2">
                  {alertasNaranjas.map(({ producto, lote, dias }) => (
                    <div
                      key={lote.id}
                      className="bg-white rounded-xl p-2.5 border border-orange-200 flex items-center justify-between gap-2"
                    >
                      <div>
                        <p className="text-sm font-medium text-slate-900">{producto.nombre}</p>
                        <p className="text-xs text-orange-600 font-medium">
                          {dias === 0 ? "Caduca hoy" : "Caduca mañana"} ({formatearFechaCorta(lote.fecha_caducidad)})
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => congelarLote(producto.id, lote.id)}
                          className="px-2.5 py-1.5 rounded-lg bg-sky-50 text-sky-700 border border-sky-200 text-xs font-medium flex items-center gap-1 hover:bg-sky-100"
                        >
                          <Snowflake className="w-3.5 h-3.5" />
                          Congelar
                        </button>
                        <button
                          onClick={() => eliminarLote(producto.id, lote.id)}
                          className="p-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-emerald-100 hover:text-emerald-700"
                          title="Marcar como usado"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Desplegable Campana Negra (Semáforo IA) */}
        {panelNegro && (
          <div className="max-w-3xl mx-auto px-4 pb-4">
            <div className="bg-slate-900 text-white rounded-2xl p-4">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-sm font-semibold flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-400" />
                  Caducados — Análisis IA
                </h2>
                <button onClick={() => setPanelNegro(false)} className="text-slate-400 hover:text-white">
                  <X className="w-4 h-4" />
                </button>
              </div>
              {alertasNegras.length === 0 ? (
                <p className="text-xs text-slate-300">No tienes ningún producto caducado en la despensa.</p>
              ) : (
                <div className="space-y-2.5">
                  {alertasNegras.map(({ producto, lote, diasVencido, nivel }) => {
                    const estilos = {
                      verde: "bg-emerald-500/20 border-emerald-500/40 text-emerald-300",
                      amarillo: "bg-amber-500/20 border-amber-500/40 text-amber-300",
                      rojo: "bg-red-500/20 border-red-500/40 text-red-300",
                    };
                    const etiquetas = {
                      verde: "Apto probable",
                      amarillo: "Revisar antes",
                      rojo: "Riesgo alto",
                    };

                    return (
                      <div
                        key={lote.id}
                        className="bg-slate-800/90 border border-slate-700 rounded-xl p-3 flex items-start justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-semibold">{producto.nombre}</span>
                            <span className={`text-[11px] px-2 py-0.5 rounded-full border font-medium ${estilos[nivel]}`}>
                              {etiquetas[nivel]} · +{diasVencido}d
                            </span>
                          </div>
                          <p className="text-xs text-slate-300 leading-relaxed">
                            {producto.consejo_ia || "Comprobar olor, aspecto y envase antes de consumir."}
                          </p>
                        </div>
                        <button
                          onClick={() => eliminarLote(producto.id, lote.id)}
                          className="shrink-0 px-2.5 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-xs font-medium"
                        >
                          Retirar
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="max-w-3xl mx-auto px-4 pt-5 space-y-5">
        {/* Buscador limpio */}
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar alimento o crear uno nuevo..."
            className="w-full pl-10 pr-10 py-3 bg-white border border-slate-200 rounded-2xl text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
          {busqueda && (
            <button
              onClick={() => setBusqueda("")}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Opción de crear si no existe en el catálogo */}
        {busqueda.trim() !== "" && !existeExacto && (
          <button
            onClick={() => crearNuevoProducto(busqueda)}
            disabled={creandoProducto}
            className="w-full p-3.5 rounded-2xl bg-slate-900 text-white text-sm font-medium flex items-center justify-between hover:bg-slate-800 transition disabled:opacity-60"
          >
            <span className="flex items-center gap-2">
              <Plus className="w-4 h-4" />
              {creandoProducto ? "Clasificando con IA..." : `Crear "${busqueda.trim()}"`}
            </span>
            <span className="text-xs text-slate-300 flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" /> IA
            </span>
          </button>
        )}

        {/* Pestañas de categorías */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          {CATEGORIAS.map((cat) => {
            const Icono = cat.icon;
            const activa = categoriaActiva === cat.id;
            return (
              <button
                key={cat.id}
                onClick={() => setCategoriaActiva(cat.id)}
                className={`shrink-0 px-3.5 py-2 rounded-xl text-xs font-medium flex items-center gap-1.5 border transition ${
                  activa
                    ? "bg-slate-900 text-white border-slate-900"
                    : "bg-white text-slate-600 border-slate-200 hover:bg-slate-100"
                }`}
              >
                <Icono className="w-3.5 h-3.5" />
                {cat.label}
              </button>
            );
          })}
        </div>

        {/* Listado de productos */}
        {cargando ? (
          <p className="text-center text-sm text-slate-500 py-10">Cargando despensa...</p>
        ) : productosFiltrados.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-2xl border border-slate-200">
            <p className="text-sm text-slate-500">No hay productos en esta vista. Escribe arriba para añadir uno.</p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {productosFiltrados.map((producto) => {
              const lotes = producto.lotes || [];
              const CatIcon =
                CATEGORIAS.find((c) => c.id === producto.categoria)?.icon || Package;

              return (
                <div
                  key={producto.id}
                  className="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  {/* Izquierda: Nombre y categoría */}
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
                      <CatIcon className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">{producto.nombre}</h3>
                      <p className="text-[11px] text-slate-400">{producto.categoria}</p>
                    </div>
                  </div>

                  {/* Derecha: Lotes activos + botones +1 / congelar */}
                  <div className="flex flex-wrap items-center gap-2 justify-end">
                    {lotes.length === 0 ? (
                      <span className="text-xs text-slate-400 italic px-2">Sin fecha</span>
                    ) : (
                      lotes.map((lote) => {
                        if (lote.congelado) {
                          return (
                            <div
                              key={lote.id}
                              className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-sky-50 text-sky-700 border border-sky-200 text-xs font-medium"
                            >
                              <Snowflake className="w-3.5 h-3.5" />
                              <span>Congelado</span>
                              <button
                                onClick={() => eliminarLote(producto.id, lote.id)}
                                className="ml-1 p-0.5 rounded hover:bg-sky-200/70"
                                title="Ya usado / borrar"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          );
                        }

                        const dias = calcularDiasRestantes(lote.fecha_caducidad);
                        let badgeColor = "bg-slate-100 text-slate-700 border-slate-200";
                        if (dias !== null && dias < 0) {
                          badgeColor = "bg-red-50 text-red-700 border-red-200";
                        } else if (dias === 0 || dias === 1) {
                          badgeColor = "bg-orange-50 text-orange-700 border-orange-200";
                        }

                        return (
                          <div
                            key={lote.id}
                            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-xs font-medium ${badgeColor}`}
                          >
                            <Calendar className="w-3.5 h-3.5 opacity-75" />
                            <span>{formatearFechaCorta(lote.fecha_caducidad)}</span>
                            <button
                              onClick={() => congelarLote(producto.id, lote.id)}
                              className="ml-0.5 p-0.5 rounded hover:bg-sky-100 text-sky-600"
                              title="Pasar al congelador"
                            >
                              <Snowflake className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => eliminarLote(producto.id, lote.id)}
                              className="p-0.5 rounded hover:bg-black/10"
                              title="Marcar como usado / borrar fecha"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        );
                      })
                    )}

                    {/* Botón +1 */}
                    <button
                      onClick={() => abrirModalLote(producto, false)}
                      className="px-2.5 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-medium flex items-center gap-1 hover:bg-slate-800 transition"
                      title="Añadir fecha o unidad"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>1</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Modal para añadir fecha o congelado */}
      {modalProducto && (
        <div className="fixed inset-0 z-30 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">{modalProducto.nombre}</h3>
              <button
                onClick={() => setModalProducto(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={guardarLote} className="space-y-4">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setEsCongelado(false)}
                  className={`py-2.5 px-3 rounded-xl text-xs font-semibold border flex items-center justify-center gap-1.5 ${
                    !esCongelado
                      ? "bg-slate-900 text-white border-slate-900"
                      : "bg-white text-slate-600 border-slate-200"
                  }`}
                >
                  <Calendar className="w-4 h-4" />
                  Nevera / Despensa
                </button>
                <button
                  type="button"
                  onClick={() => setEsCongelado(true)}
                  className={`py-2.5 px-3 rounded-xl text-xs font-semibold border flex items-center justify-center gap-1.5 ${
                    esCongelado
                      ? "bg-sky-600 text-white border-sky-600"
                      : "bg-white text-slate-600 border-slate-200"
                  }`}
                >
                  <Snowflake className="w-4 h-4" />
                  Congelador
                </button>
              </div>

              {!esCongelado && (
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Fecha de caducidad
                  </label>
                  <input
                    type="date"
                    required
                    value={nuevaFecha}
                    onChange={(e) => setNuevaFecha(e.target.value)}
                    className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>
              )}

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition"
              >
                Guardar
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
