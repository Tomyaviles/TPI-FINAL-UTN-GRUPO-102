"use client";

import { useId, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { obtenerEstadoCuota, ETIQUETAS_ESTADO_CUOTA } from "@/lib/estado-cuota";
import { MONTO_MAXIMO, METODOS_PAGO, esMontoValido, esMetodoPagoValido, esPlanValido } from "@/lib/validaciones-cobros";
import type { SocioCobro } from "./tipos";

interface FormularioCobroProps {
  socioSeleccionado: SocioCobro | null;
  monto: number | "";
  setMonto: (monto: number | "") => void;
  metodoPago: string;
  setMetodoPago: (metodo: string) => void;
  cargando: boolean;
  mensaje: {
    tipo: "exito" | "error";
    texto: string;
  } | null;
  onSubmit: (e: FormEvent) => void;
  busquedaComponent: ReactNode;
}

const formatoMoneda = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
  minimumFractionDigits: 2,
});

function formatearFecha(fecha: string | null): string {
  if (!fecha) return "Sin fecha registrada";

  const partes = fecha.split("-");

  if (partes.length !== 3) return fecha;

  const [anio, mes, dia] = partes;

  return `${dia}/${mes}/${anio}`;
}

export default function FormularioCobro({
  socioSeleccionado,
  monto,
  setMonto,
  metodoPago,
  setMetodoPago,
  cargando,
  mensaje,
  onSubmit,
  busquedaComponent,
}: FormularioCobroProps) {
  const id = useId();

  const [confirmacion, setConfirmacion] = useState<{
    socioId: string;
    monto: number;
    metodo: string;
  } | null>(null);

  const socioId = socioSeleccionado?.id ?? null;
  const [socioAnterior, setSocioAnterior] = useState(socioId);

  if (socioAnterior !== socioId) {
    setSocioAnterior(socioId);
    setConfirmacion(null);
  }

  const estadoEfectivo = socioSeleccionado
    ? obtenerEstadoCuota(socioSeleccionado)
    : null;

  const montoValido = esMontoValido(monto);
  const metodoValido = esMetodoPagoValido(metodoPago);
  const planValido = esPlanValido(socioSeleccionado?.planes ?? null);

  const nombreMetodo =
    METODOS_PAGO.find(
      (metodo) => metodo.value === metodoPago
    )?.label ?? "No seleccionado";

  const confirmando =
    confirmacion !== null &&
    confirmacion.socioId === socioSeleccionado?.id &&
    confirmacion.monto === monto &&
    confirmacion.metodo === metodoPago;

  const puedeCobrar =
    socioSeleccionado !== null &&
    planValido &&
    montoValido &&
    metodoValido &&
    !cargando;

  function revisarPago() {
    if (!puedeCobrar || !socioSeleccionado || confirmando) return;

    setConfirmacion({
      socioId: socioSeleccionado.id,
      monto: Number(monto),
      metodo: metodoPago,
    });
  }

  function confirmarPago(e: FormEvent) {
    e.preventDefault();
    if (!puedeCobrar || !confirmando) return;

    setConfirmacion(null);
    onSubmit(e);
  }

  function cambiarMonto(valor: string) {
    setConfirmacion(null);

    if (valor === "") {
      setMonto("");
      return;
    }

    const numero = Number(valor);

    setMonto(Number.isFinite(numero) ? numero : "");
  }

  return (
    <section
      aria-labelledby={`${id}-titulo`}
      className="mb-8 rounded-xl border border-ui-border bg-ui-surface p-4 shadow-sm sm:p-6"
    >
      <header className="mb-6">
        <h2
          id={`${id}-titulo`}
          className="text-xl font-bold text-ui-text"
        >
          Registrar nuevo pago
        </h2>

        <p className="mt-1 text-sm text-ui-text-secondary">
          Seleccioná un socio y verificá los datos
          antes de registrar el cobro.
        </p>
      </header>

      <div role="status" aria-live="polite">
        {mensaje?.tipo === "exito" && (
          <div className="mb-5 rounded-lg border border-ui-success bg-green-50 p-4 text-ui-success">
            <p className="font-bold">
              Operación exitosa
            </p>

            <p className="mt-1 text-sm">
              {mensaje.texto}
            </p>
          </div>
        )}
      </div>

      {mensaje?.tipo === "error" && (
        <div
          role="alert"
          className="mb-5 rounded-lg border border-ui-error bg-red-50 p-4 text-ui-error"
        >
          <p className="font-bold">
            No se pudo completar la operación
          </p>

          <p className="mt-1 text-sm">
            {mensaje.texto}
          </p>
        </div>
      )}

      <form
        onSubmit={(e) => e.preventDefault()}
        aria-busy={cargando}
        className="space-y-6"
      >
        <div
          onChangeCapture={() => setConfirmacion(null)}
          onClickCapture={() => setConfirmacion(null)}
        >
          {busquedaComponent}
        </div>

        {!socioSeleccionado && (
          <div className="rounded-lg border border-ui-border bg-ui-background p-4">
            <p className="font-semibold text-ui-text">
              Seleccioná un socio para continuar
            </p>

            <p className="mt-1 text-sm text-ui-text-secondary">
              Podés buscarlo por nombre, apellido o DNI.
            </p>
          </div>
        )}

        {socioSeleccionado && (
          <>
            <section
              aria-labelledby={`${id}-socio`}
              className="rounded-xl border border-ui-border bg-ui-background p-4"
            >
              <div className="mb-4">
                <h3
                  id={`${id}-socio`}
                  className="text-sm font-semibold text-ui-success"
                >
                  Socio seleccionado
                </h3>

                <p className="mt-1 text-lg font-bold text-ui-text">
                  {socioSeleccionado.nombre}{" "}
                  {socioSeleccionado.apellido}
                </p>

                <p className="mt-1 text-sm text-ui-text-secondary">
                  DNI: {socioSeleccionado.dni}
                </p>
              </div>

              <dl className="grid grid-cols-1 gap-4 border-t border-ui-border pt-4 sm:grid-cols-2">
                <div>
                  <dt className="text-sm text-ui-text-secondary">
                    Plan actual
                  </dt>

                  <dd className="mt-1 font-semibold text-ui-text">
                    {socioSeleccionado.planes?.nombre ??
                      "Sin plan asignado"}
                  </dd>
                </div>

                <div>
                  <dt className="text-sm text-ui-text-secondary">
                    Vencimiento actual
                  </dt>

                  <dd className="mt-1 font-semibold text-ui-text">
                    {formatearFecha(
                      socioSeleccionado.fecha_vencimiento
                    )}
                  </dd>
                </div>

                <div>
                  <dt className="text-sm text-ui-text-secondary">
                    Estado de la cuota
                  </dt>

                  <dd className={`mt-1 font-semibold ${
                    estadoEfectivo === "al_dia"
                      ? "text-ui-success"
                      : estadoEfectivo === "vencido" || estadoEfectivo === "suspendido"
                        ? "text-ui-error"
                        : "text-ui-warning"
                  }`}>
                    {estadoEfectivo
                      ? ETIQUETAS_ESTADO_CUOTA[estadoEfectivo]
                      : "Sin información"}
                  </dd>
                </div>

                <div>
                  <dt className="text-sm text-ui-text-secondary">
                    Precio del plan
                  </dt>

                  <dd className="mt-1 font-semibold text-ui-text">
                    {socioSeleccionado.planes?.precio != null
                      ? formatoMoneda.format(
                          socioSeleccionado.planes.precio
                        )
                      : "No disponible"}
                  </dd>
                </div>
              </dl>
            </section>

            {!planValido && (
              <p role="alert" className="rounded-lg border border-ui-error bg-red-50 p-4 text-ui-error">
                No se puede registrar el pago: el socio debe tener un plan con duración válida.
                Revisá su membresía antes de continuar.
              </p>
            )}

            <fieldset
              disabled={cargando || !planValido}
              className="min-w-0 space-y-4"
            >
              <legend className="mb-4 text-lg font-semibold text-ui-text">
                Datos del pago
              </legend>

              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <div>
                  <label
                    htmlFor={`${id}-monto`}
                    className="mb-2 block text-sm font-semibold text-ui-text"
                  >
                    Importe del pago ($)
                  </label>

                  <input
                    id={`${id}-monto`}
                    name="monto"
                    type="number"
                    inputMode="decimal"
                    min="0.01"
                    max={MONTO_MAXIMO}
                    step="0.01"
                    value={monto}
                    onChange={(e) =>
                      cambiarMonto(e.target.value)
                    }
                    required
                    aria-invalid={
                      monto !== "" && !montoValido
                    }
                    aria-describedby={`${id}-monto-ayuda`}
                    className="min-h-12 w-full rounded-lg border border-ui-border bg-ui-surface px-3 py-3 text-base text-ui-text disabled:cursor-not-allowed disabled:opacity-60"
                  />

                  <p
                    id={`${id}-monto-ayuda`}
                    className="mt-2 text-sm text-ui-text-secondary"
                  >
                    Ingresá un importe entre $0,01 y {formatoMoneda.format(MONTO_MAXIMO)}, con hasta dos decimales.
                  </p>

                  {monto !== "" && !montoValido && (
                    <p
                      role="alert"
                      className="mt-2 text-sm font-medium text-ui-error"
                    >
                      Ingresá un importe válido entre $0,01 y {formatoMoneda.format(MONTO_MAXIMO)}, con hasta dos decimales.
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor={`${id}-metodo`}
                    className="mb-2 block text-sm font-semibold text-ui-text"
                  >
                    Método de pago
                  </label>

                  <select
                    id={`${id}-metodo`}
                    name="metodoPago"
                    value={metodoPago}
                    required
                    onChange={(e) => {
                      setConfirmacion(null);
                      setMetodoPago(e.target.value);
                    }}
                    className="min-h-12 w-full rounded-lg border border-ui-border bg-ui-surface px-3 py-3 text-base text-ui-text disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {METODOS_PAGO.map((metodo) => (
                      <option
                        key={metodo.value}
                        value={metodo.value}
                      >
                        {metodo.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </fieldset>

            <section
              aria-labelledby={`${id}-resumen`}
              className="rounded-xl border border-ui-border bg-ui-background p-5"
            >
              <h3
                id={`${id}-resumen`}
                className="text-sm font-semibold text-ui-text-secondary"
              >
                Total a cobrar
              </h3>

              <p className="mt-2 text-3xl font-bold tabular-nums text-ui-text">
                {montoValido
                  ? formatoMoneda.format(Number(monto))
                  : "Importe pendiente"}
              </p>

              <p className="mt-2 text-sm text-ui-text-secondary">
                Método de pago: {nombreMetodo}
              </p>
            </section>

            <div className="flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={revisarPago}
                disabled={!puedeCobrar}
                aria-disabled={confirmando || undefined}
                aria-expanded={confirmando}
                className="min-h-12 rounded-lg bg-ui-primary px-6 py-3 font-semibold text-white transition-colors hover:bg-ui-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
              >
                {cargando ? "Registrando pago..." : "Revisar pago"}
              </button>
            </div>

            {confirmando && !cargando && (
              <section
                aria-labelledby={`${id}-confirmacion`}
                className="rounded-lg border border-ui-warning bg-amber-50 p-4 text-ui-warning"
              >
                <h3 id={`${id}-confirmacion`} className="font-bold">
                  Confirmación del pago
                </h3>
                <p role="status" className="mt-2 text-sm">
                  Estás por registrar un pago de{" "}
                  <strong>{formatoMoneda.format(Number(monto))}</strong>{" "}
                  para <strong>{socioSeleccionado.nombre}{" "}{socioSeleccionado.apellido}</strong>,
                  mediante {nombreMetodo}. Verificá los datos antes de confirmar.
                </p>
                <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => setConfirmacion(null)}
                    className="min-h-12 rounded-lg border border-ui-border bg-ui-surface px-6 py-3 font-semibold text-ui-text hover:bg-ui-background"
                  >
                    Cancelar confirmación
                  </button>
                  <button
                    type="button"
                    onClick={confirmarPago}
                    disabled={!puedeCobrar}
                    className="min-h-12 rounded-lg bg-ui-primary px-6 py-3 font-semibold text-white hover:bg-ui-primary-hover disabled:opacity-50"
                  >
                    Confirmar y registrar pago
                  </button>
                </div>
              </section>
            )}

            <p
              role="status"
              className="text-sm text-ui-text-secondary"
            >
              {cargando
                ? "Procesando el pago. No cierres esta pantalla."
                : "Verificá el socio, el importe y el método de pago antes de continuar."}
            </p>
          </>
        )}
      </form>
    </section>
  );
}
