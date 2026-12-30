"use client";

import {
  useState,
  useEffect,
  useRef,
  useCallback,
} from "react";

import { createClient } from "@/lib/supabase/client";
import BuscadorSocio from "@/components/cobros/BuscadorSocio";
import FormularioCobro from "@/components/cobros/FormularioCobro";
import TablaMorosos from "@/components/cobros/TablaMoroso";
import type { SocioCobro, Moroso } from "./tipos";
import {
  esMontoValido,
  esMetodoPagoValido,
  esPlanValido,
  esRespuestaPagoIdempotente,
  METODOS_PAGO,
} from "@/lib/validaciones-cobros";

import {
  crearOperacionCobro,
  guardarOperacionPendiente,
  recuperarOperacionPendiente,
  eliminarOperacionPendiente,
  sePuedeDescartar,
  type OperacionCobro,
} from "@/lib/operaciones-cobros";

export default function PantallaCobros({ usuarioId }: { usuarioId: string }) {
  const [supabase] = useState(() => createClient());

  const [pendiente, setPendiente] = useState<OperacionCobro | null>(null);
  const [almacenamientoListo, setAlmacenamientoListo] = useState(false);
  const [errorAlmacenamiento, setErrorAlmacenamiento] = useState(false);

  useEffect(() => {
    try {
      setPendiente(recuperarOperacionPendiente(window.sessionStorage, usuarioId));
      setAlmacenamientoListo(true);
    } catch {
      setErrorAlmacenamiento(true);
    }
  }, [usuarioId]);

  const bloqueado = !almacenamientoListo || errorAlmacenamiento || pendiente !== null;

  const [busqueda, setBusqueda] = useState("");
  const [sociosEncontrados, setSociosEncontrados] =
    useState<SocioCobro[]>([]);

  const [socioSeleccionado, setSocioSeleccionado] =
    useState<SocioCobro | null>(null);

  const [monto, setMonto] = useState<number | "">("");
  const [metodoPago, setMetodoPago] = useState("efectivo");
  const [cargando, setCargando] = useState(false);

  const [buscando, setBuscando] = useState(false);
  const [busquedaRealizada, setBusquedaRealizada] =
    useState(false);

  const [errorBusqueda, setErrorBusqueda] =
    useState<string | null>(null);

  const [mensaje, setMensaje] = useState<{
    tipo: "exito" | "error";
    texto: string;
  } | null>(null);

  const [morosos, setMorosos] = useState<Moroso[]>([]);
  const [errorMorosos, setErrorMorosos] =
    useState<string | null>(null);

  const temporizador =
    useRef<ReturnType<typeof setTimeout> | null>(null);

  const controlador = useRef<AbortController | null>(null);
  const versionBusqueda = useRef(0);
  const registrandoPago = useRef(false);

  // Cancelar búsquedas anteriores.
  const cancelarBusqueda = useCallback(() => {
    versionBusqueda.current += 1;

    if (temporizador.current !== null) {
      clearTimeout(temporizador.current);
      temporizador.current = null;
    }

    controlador.current?.abort();
    controlador.current = null;
  }, []);

  // Cargar socios morosos.
  const cargarMorosos = useCallback(async () => {
    setErrorMorosos(null);

    try {
      const { data, error } = await supabase
        .from("v_socios_morosos")
        .select(
          "socio_id, nombre, apellido, dni, email, telefono, fecha_vencimiento, estado_cuota, sede_id, sede_nombre, plan_nombre, plan_precio, dias_atraso"
        );

      if (error) {
        setErrorMorosos(
          "No se pudo cargar el listado de cuotas pendientes."
        );
        return;
      }

      setMorosos(data ?? []);
    } catch {
      setErrorMorosos(
        "No se pudo conectar con el servidor."
      );
    }
  }, [supabase]);

  useEffect(() => {
    void cargarMorosos();
  }, [cargarMorosos]);

  useEffect(() => {
    return () => cancelarBusqueda();
  }, [cancelarBusqueda]);

  // Buscar socios con debounce y cancelación.
  const buscarSocios = (query: string) => {
    if (registrandoPago.current || bloqueado) return;

    cancelarBusqueda();

    setBusqueda(query);
    setSocioSeleccionado(null);
    setMonto("");
    setMensaje(null);
    setSociosEncontrados([]);
    setErrorBusqueda(null);
    setBusquedaRealizada(false);
    setBuscando(false);

    const termino = query.trim().replace(/\s+/g, " ");

    if (termino.length < 2) return;

    if (termino.length > 120) {
      setErrorBusqueda(
        "La búsqueda no puede superar los 120 caracteres."
      );
      return;
    }

    setBuscando(true);

    const version = versionBusqueda.current;

    temporizador.current = setTimeout(async () => {
      temporizador.current = null;

      const abortController = new AbortController();
      controlador.current = abortController;

      try {
        const { data, error } = await supabase
          .rpc("buscar_socios_cobros", {
            p_busqueda: termino,
          })
          .select(
            "id, nombre, apellido, dni, fecha_vencimiento, estado_cuota, planes(nombre, precio, duracion_dias)"
          )
          .abortSignal(abortController.signal)
          .returns<SocioCobro[]>();

        if (
          abortController.signal.aborted ||
          version !== versionBusqueda.current
        ) {
          return;
        }

        if (error) {
          setErrorBusqueda(
            "No se pudo realizar la búsqueda. Intentá nuevamente."
          );
          return;
        }

        setSociosEncontrados(data ?? []);
        setBusquedaRealizada(true);
      } catch {
        if (
          !abortController.signal.aborted &&
          version === versionBusqueda.current
        ) {
          setErrorBusqueda(
            "Ocurrió un problema de conexión."
          );
        }
      } finally {
        if (version === versionBusqueda.current) {
          setBuscando(false);
          controlador.current = null;
        }
      }
    }, 350);
  };

  // Seleccionar un socio y recuperar el precio del plan.
  const seleccionarSocio = (socio: SocioCobro) => {
    if (registrandoPago.current || bloqueado) return;

    cancelarBusqueda();

    setSocioSeleccionado(socio);
    setSociosEncontrados([]);
    setBuscando(false);
    setBusquedaRealizada(false);
    setErrorBusqueda(null);
    setMensaje(null);

    setBusqueda(
      `${socio.nombre} ${socio.apellido} (${socio.dni})`
    );

    setMonto(socio.planes?.precio ?? "");
  };

  // Consultar los datos actuales del socio seleccionado desde la tabla.
  const seleccionarMoroso = async (moroso: Moroso) => {
    if (registrandoPago.current || bloqueado) return;

    cancelarBusqueda();
    const version = versionBusqueda.current;
    const abortController = new AbortController();
    controlador.current = abortController;

    setSocioSeleccionado(null);
    setSociosEncontrados([]);
    setMonto("");
    setMensaje(null);
    setErrorBusqueda(null);
    setBusquedaRealizada(false);
    setBusqueda(`${moroso.nombre} ${moroso.apellido}`);
    setBuscando(true);

    try {
      const { data, error } = await supabase
        .from("socios")
        .select(
          "id, nombre, apellido, dni, fecha_vencimiento, estado_cuota, planes(nombre, precio, duracion_dias)"
        )
        .eq("id", moroso.socio_id)
        .abortSignal(abortController.signal)
        .single()
        .returns<SocioCobro>();

      if (abortController.signal.aborted || version !== versionBusqueda.current) return;

      if (error || !data) {
        setErrorBusqueda("No se pudieron recuperar los datos del socio.");
        return;
      }

      seleccionarSocio(data);
    } catch {
      if (!abortController.signal.aborted && version === versionBusqueda.current) {
        setErrorBusqueda("No se pudo conectar con el servidor.");
      }
    } finally {
      if (version === versionBusqueda.current) {
        setBuscando(false);
        controlador.current = null;
      }
    }
  };

  // Reutilizar siempre el identificador y los datos originales.
  const enviarOperacion = async (operacion: OperacionCobro) => {
    if (registrandoPago.current || !almacenamientoListo || errorAlmacenamiento) return;
    const esReintento = pendiente !== null;
    registrandoPago.current = true;
    setCargando(true);
    setMensaje(null);

    try {
      guardarOperacionPendiente(window.sessionStorage, usuarioId, operacion);
      setPendiente(operacion);
      cancelarBusqueda();
      const { data, error } = await supabase.rpc("registrar_pago_idempotente", {
        p_operacion_id: operacion.operacionId,
        p_socio_id: operacion.socioId,
        p_monto: operacion.monto,
        p_metodo_pago: operacion.metodoPago,
        p_periodo_mes: operacion.mes,
        p_periodo_anio: operacion.anio,
      });
      if (error && sePuedeDescartar(error.code, esReintento)) {
        eliminarOperacionPendiente(window.sessionStorage, usuarioId, operacion.operacionId);
        setPendiente(null);
        const motivo = error.code === "22023" ? ` Motivo: ${error.message}.` : "";
        setMensaje({ tipo: "error", texto: `El pago fue rechazado y no se cobró.${motivo} Revisá los datos e intentá de nuevo.` });
        return;
      }
      if (error || !esRespuestaPagoIdempotente(data, operacion.operacionId)) {
        throw new Error("Resultado no confirmado");
      }
      eliminarOperacionPendiente(window.sessionStorage, usuarioId, operacion.operacionId);
      setPendiente(null);
      const [anio, mes, dia] = data.nueva_fecha_vencimiento.split("-");
      setMensaje({ tipo: "exito", texto: `${data.reutilizado ? "Pago recuperado correctamente" : "Pago registrado correctamente"}. Nuevo vencimiento: ${dia}/${mes}/${anio}.` });
      setSocioSeleccionado(null);
      setSociosEncontrados([]);
      setBusqueda("");
      setMonto("");
      setBuscando(false);
      setBusquedaRealizada(false);
      setErrorBusqueda(null);
      void cargarMorosos();
    } catch {
      setMensaje({ tipo: "error", texto: "No se pudo completar la confirmación. Si existe una operación pendiente, reintentá esa misma operación. Si el problema persiste, solicitá revisión administrativa antes de iniciar otro pago." });
      try {
        setPendiente(recuperarOperacionPendiente(window.sessionStorage, usuarioId));
      } catch {
        setErrorAlmacenamiento(true);
      }
    } finally {
      registrandoPago.current = false;
      setCargando(false);
    }
  };

  const handleRegistrarPago = async (e: React.FormEvent) => {
    e.preventDefault();
    if (registrandoPago.current || bloqueado || !socioSeleccionado) return;
    if (!esPlanValido(socioSeleccionado.planes) || !esMontoValido(monto) || !esMetodoPagoValido(metodoPago)) {
      setMensaje({ tipo: "error", texto: "Revisá el plan, el importe y el método de pago." });
      return;
    }
    try {
      await enviarOperacion(crearOperacionCobro(socioSeleccionado.id, monto, metodoPago));
    } catch {
      setMensaje({ tipo: "error", texto: "No se pudo preparar la operación de cobro." });
    }
  };

  return (
    <div className="mx-auto w-full max-w-7xl space-y-8">
      <header>
        <h1 className="text-3xl font-bold text-ui-text">
          Gestión de cobros
        </h1>

        <p className="mt-2 text-base text-ui-text-secondary">
          Registrá pagos y consultá las cuotas pendientes
          de los socios.
        </p>
      </header>

      {errorAlmacenamiento ? (
        <p role="alert" className="rounded-lg border border-ui-error p-4 text-ui-error">
          No se puede recuperar el almacenamiento de cobros. Solicitá revisión administrativa antes de registrar otro pago.
        </p>
      ) : !almacenamientoListo ? (
        <p role="status">Comprobando operaciones pendientes...</p>
      ) : pendiente ? (
        <section aria-labelledby="titulo-pendiente" className="space-y-4 rounded-xl border border-ui-border bg-ui-surface p-5">
          <h2 id="titulo-pendiente" className="text-xl font-bold">Pago pendiente de confirmación</h2>
          <p>Reintentá la misma operación únicamente si corresponde al cobro original.</p>
          <p>Socio (ID): {pendiente.socioId}</p>
          <p>Importe: {pendiente.monto.toLocaleString("es-AR", { style: "currency", currency: "ARS" })}</p>
          <p>Método: {METODOS_PAGO.find(m => m.value === pendiente.metodoPago)?.label}</p>
          <p>Período: {pendiente.mes}/{pendiente.anio}</p>
          <p className="break-all">Operación: {pendiente.operacionId}</p>
          {mensaje && <p role="alert" className="text-ui-error">{mensaje.texto}</p>}
          <button type="button" disabled={cargando} onClick={() => void enviarOperacion(pendiente)} className="min-h-12 rounded-lg bg-ui-primary px-5 py-3 font-semibold text-white disabled:opacity-60">
            {cargando ? "Confirmando..." : "Reintentar el mismo pago"}
          </button>
        </section>
      ) : (
      <FormularioCobro
        socioSeleccionado={socioSeleccionado}
        monto={monto}
        setMonto={setMonto}
        metodoPago={metodoPago}
        setMetodoPago={setMetodoPago}
        cargando={cargando}
        mensaje={mensaje}
        onSubmit={handleRegistrarPago}
        busquedaComponent={
          <fieldset disabled={cargando} className="min-w-0">
            <legend className="sr-only">
              Selección del socio
            </legend>

            <BuscadorSocio
              busqueda={busqueda}
              setBusqueda={setBusqueda}
              buscarSocios={buscarSocios}
              sociosEncontrados={sociosEncontrados}
              seleccionarSocio={seleccionarSocio}
            />

            <div
              role="status"
              aria-live="polite"
              className="mt-2 text-sm text-ui-text-secondary"
            >
              {buscando && "Buscando socios..."}

              {!buscando &&
                busquedaRealizada &&
                sociosEncontrados.length === 0 &&
                "No se encontraron socios. Probá con otro nombre, apellido o DNI."}
            </div>

            {errorBusqueda && (
              <p
                role="alert"
                className="mt-3 rounded-lg border
                  border-ui-error bg-red-50 p-3
                  text-ui-error"
              >
                {errorBusqueda}
              </p>
            )}
          </fieldset>
        }
      />

      )}

      {errorMorosos ? (
        <section
          className="rounded-xl border border-ui-error
            bg-red-50 p-5"
        >
          <p role="alert" className="text-ui-error">
            {errorMorosos}
          </p>

          <button
            type="button"
            onClick={() => void cargarMorosos()}
            className="mt-4 min-h-12 rounded-lg
              bg-ui-primary px-5 py-3
              font-semibold text-white"
          >
            Volver a intentar
          </button>
        </section>
      ) : !bloqueado && (
        <TablaMorosos
          morosos={morosos}
          onSeleccionarParaCobrar={(m) => {
            void seleccionarMoroso(m);
          }}
        />
      )}
    </div>
  );
}
