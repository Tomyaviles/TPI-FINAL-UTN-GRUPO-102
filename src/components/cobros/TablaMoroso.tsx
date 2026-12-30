import { useId } from "react";
import type { Moroso } from "./tipos";
import { obtenerEstadoCuota, ETIQUETAS_ESTADO_CUOTA, hoyComoTexto } from "@/lib/estado-cuota";

interface TablaMorososProps {
  morosos: Moroso[];
  onSeleccionarParaCobrar: (m: Moroso) => void;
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

function formatearAtraso(dias: number | null): string {
  if (dias == null) return "Sin fecha";

  if (dias <= 0) return "Sin días de atraso";

  return dias === 1 ? "1 día" : `${dias} días`;
}

export default function TablaMorosos({
  morosos,
  onSeleccionarParaCobrar,
}: TablaMorososProps) {
  const id = useId();
  const hoy = hoyComoTexto();

  return (
    <section
      aria-labelledby={`${id}-titulo`}
      className="rounded-xl border border-ui-border bg-ui-surface p-4 shadow-sm sm:p-6"
    >
      <header className="mb-5">
        <h2
          id={`${id}-titulo`}
          className="text-xl font-bold text-ui-text"
        >
          Socios morosos
        </h2>

        <p className="mt-1 text-sm text-ui-text-secondary">
          Consultá los vencimientos y seleccioná un socio
          para registrar su pago.
        </p>

        <p
          role="status"
          className="mt-3 font-semibold text-ui-text"
        >
          {morosos.length === 1
            ? "1 socio moroso"
            : `${morosos.length} socios morosos`}
        </p>
      </header>

      {morosos.length === 0 ? (
        <div className="rounded-lg border border-ui-success bg-green-50 p-5">
          <p className="font-semibold text-ui-success">
            No hay socios morosos registrados.
          </p>

          <p className="mt-1 text-sm text-ui-text-secondary">
            No se encontraron socios en el listado de morosidad.
          </p>
        </div>
      ) : (
        <>
          <p
            id={`${id}-ayuda`}
            className="mb-3 text-sm text-ui-text-secondary md:hidden"
          >
            Deslizá horizontalmente para consultar todas
            las columnas de la tabla.
          </p>

          <div
            role="region"
            aria-labelledby={`${id}-titulo`}
            aria-describedby={`${id}-ayuda`}
            tabIndex={0}
            className="overflow-x-auto rounded-lg border border-ui-border"
          >
            <table className="w-full min-w-[1000px] border-collapse text-left text-sm">
              <caption className="sr-only">
                Listado de socios morosos, planes,
                vencimientos, estados de cuota y días de atraso.
              </caption>

              <thead className="border-b border-ui-border bg-ui-background text-ui-text-secondary">
                <tr>
                  {[
                    "Socio",
                    "DNI",
                    "Plan",
                    "Vencimiento",
                    "Estado de cuota",
                    "Días de atraso",
                    "Acción",
                  ].map((titulo) => (
                    <th
                      key={titulo}
                      scope="col"
                      className="whitespace-nowrap px-4 py-4 font-semibold"
                    >
                      {titulo}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-200">
                {morosos.map((m) => {
                  const estado = obtenerEstadoCuota(m, hoy);
                  return (
                  <tr
                    key={m.socio_id}
                    className="transition-colors hover:bg-ui-background focus-within:bg-ui-background"
                  >
                    <th
                      scope="row"
                      className="px-4 py-4 font-semibold text-ui-text"
                    >
                      {m.nombre} {m.apellido}
                    </th>

                    <td className="whitespace-nowrap px-4 py-4 tabular-nums text-ui-text">
                      {m.dni}
                    </td>

                    <td className="px-4 py-4">
                      <p className="font-medium text-ui-text">
                        {m.plan_nombre ?? "Sin plan asignado"}
                      </p>

                      <p className="mt-1 whitespace-nowrap text-sm tabular-nums text-ui-text-secondary">
                        {m.plan_precio != null
                          ? formatoMoneda.format(m.plan_precio)
                          : "Precio no disponible"}
                      </p>
                    </td>

                    <td className="whitespace-nowrap px-4 py-4 tabular-nums text-ui-text">
                      {formatearFecha(m.fecha_vencimiento)}
                    </td>

                    <td className="px-4 py-4">
                      <span className={`inline-block rounded-md border px-3 py-1.5 font-semibold ${
                        estado === "vencido" || estado === "suspendido"
                          ? "border-ui-error bg-red-50 text-ui-error"
                          : estado === "al_dia"
                            ? "border-ui-success bg-green-50 text-ui-success"
                            : "border-ui-warning bg-amber-50 text-ui-warning"
                      }`}>
                        {ETIQUETAS_ESTADO_CUOTA[estado]}
                      </span>
                    </td>

                    <td className="px-4 py-4">
                      <span
                        className={
                          m.dias_atraso != null &&
                          m.dias_atraso > 0
                            ? "inline-block whitespace-nowrap rounded-md border border-ui-error bg-red-50 px-3 py-1.5 font-semibold text-ui-error"
                            : "inline-block rounded-md border border-ui-border bg-ui-background px-3 py-1.5 font-medium text-ui-text-secondary"
                        }
                      >
                        {formatearAtraso(m.dias_atraso)}
                      </span>
                    </td>

                    <td className="px-4 py-4">
                      <button
                        type="button"
                        onClick={() => onSeleccionarParaCobrar(m)}
                        aria-label={`Cobrar a ${m.nombre} ${m.apellido}`}
                        className="min-h-12 whitespace-nowrap rounded-lg bg-ui-primary px-5 py-2.5 font-semibold text-white transition-colors hover:bg-ui-primary-hover"
                      >
                        Cobrar
                      </button>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
