
import Link from "next/link";
import { requerirRol } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { crearPlan, actualizarPlan } from "./actions";
import PlanDeleteButton from "@/components/planes/PlanDeleteButton";
import BotonGuardarPlan from "@/components/planes/BotonGuardarPlan";

type Props = {
  searchParams: Promise<{
    mensaje?: string;
    error?: string;
  }>;
};

const formatoMoneda = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
});

const estiloInput =
  "mt-2 min-h-12 w-full rounded-lg border border-ui-border bg-white px-3 py-3 text-base text-ui-text";

export default async function PlanesPage({
  searchParams,
}: Props) {
  await requerirRol(["admin"]);

  const supabase = await createClient();

  const [{ data, error }, params] = await Promise.all([
    supabase
      .from("planes")
      .select("id, nombre, precio, duracion_dias")
      .order("nombre", { ascending: true }),
    searchParams,
  ]);

  const planes = data ?? [];

  const precioMinimo = planes.reduce<number | null>(
    (minimo, plan) =>
      minimo === null
        ? plan.precio
        : Math.min(minimo, plan.precio),
    null
  );

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
      {/* ENCABEZADO */}
      <header>
        <p className="text-sm font-semibold text-ui-primary">
          Administración / Membresías
        </p>

        <h1 className="mt-2 text-2xl font-bold text-ui-text sm:text-3xl">
          Planes y membresías
        </h1>

        <p className="mt-2 text-base text-ui-text-secondary">
          Administrá los planes disponibles, sus precios
          y su duración.
        </p>
      </header>

      {/* MENSAJES DE RESULTADO */}
      {params.mensaje && (
        <div
          role="status"
          className="rounded-xl border border-ui-success bg-green-50 p-4 text-ui-success"
        >
          <p className="font-bold">
            Operación realizada
          </p>

          <p className="mt-1">{params.mensaje}</p>
        </div>
      )}

      {params.error && (
        <div
          role="alert"
          className="rounded-xl border border-ui-error bg-red-50 p-4 text-ui-error"
        >
          <p className="font-bold">
            No se pudo completar la operación
          </p>

          <p className="mt-1">{params.error}</p>
        </div>
      )}

      {/* INDICADORES DE RESUMEN */}
      {!error && (
        <section
          aria-label="Resumen de planes"
          className="grid gap-4 sm:grid-cols-2"
        >
          <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="font-medium text-ui-text-secondary">
              Planes registrados
            </h2>

            <p className="mt-2 text-3xl font-bold text-ui-text">
              {planes.length}
            </p>
          </article>

          <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="font-medium text-ui-text-secondary">
              Precio desde
            </h2>

            <p className="mt-2 text-3xl font-bold text-ui-text">
              {precioMinimo === null
                ? "Sin planes"
                : formatoMoneda.format(precioMinimo)}
            </p>
          </article>
        </section>
      )}

      {/* FORMULARIO DE CREACIÓN */}
      <section
        aria-labelledby="titulo-nuevo-plan"
        className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6"
      >
        <h2
          id="titulo-nuevo-plan"
          className="text-xl font-bold text-ui-text"
        >
          Registrar nuevo plan
        </h2>

        <p className="mt-2 text-ui-text-secondary">
          Completá los datos para crear una nueva membresía.
          Todos los campos son obligatorios.
        </p>

        <form
          action={crearPlan}
          className="mt-5 grid gap-5 md:grid-cols-3"
        >
          <label className="font-medium text-ui-text">
            Nombre del plan

            <input
              name="nombre"
              type="text"
              required
              maxLength={100}
              placeholder="Ej. Plan mensual"
              className={estiloInput}
            />
          </label>

          <label className="font-medium text-ui-text">
            Precio (ARS)

            <input
              name="precio"
              type="number"
              inputMode="decimal"
              required
              min="0.01"
              max="99999999.99"
              step="0.01"
              placeholder="25000"
              className={estiloInput}
            />

            <span className="mt-1 block text-sm font-normal text-ui-text-secondary">
              Hasta dos decimales.
            </span>
          </label>

          <label className="font-medium text-ui-text">
            Duración (días)

            <input
              name="duracion_dias"
              type="number"
              inputMode="numeric"
              required
              min="1"
              max="3650"
              step="1"
              defaultValue={30}
              className={estiloInput}
            />

            <span className="mt-1 block text-sm font-normal text-ui-text-secondary">
              Entre 1 y 3650 días.
            </span>
          </label>

          <div className="md:col-span-3">
            <BotonGuardarPlan
              texto="+ Crear plan"
              textoPendiente="Creando plan..."
              className="w-full sm:w-auto"
            />
          </div>
        </form>
      </section>

      {/* LISTADO DE PLANES */}
      <section
        aria-labelledby="titulo-planes"
        className="space-y-4"
      >
        <header>
          <h2
            id="titulo-planes"
            className="text-xl font-bold text-ui-text"
          >
            Planes registrados
          </h2>

          {!error && (
            <p className="mt-1 text-ui-text-secondary">
              {planes.length === 1
                ? "1 plan disponible"
                : `${planes.length} planes disponibles`}
            </p>
          )}
        </header>

        {error ? (
          <div
            role="alert"
            className="space-y-4 rounded-xl border border-ui-error bg-red-50 p-5"
          >
            <p className="font-semibold text-ui-error">
              No se pudieron consultar los planes.
            </p>

            <Link
              href="/planes"
              className="inline-flex min-h-12 items-center rounded-lg border border-ui-border bg-white px-5 font-semibold text-ui-text"
            >
              Volver a intentar
            </Link>
          </div>
        ) : planes.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
            <p className="font-semibold text-ui-text">
              Todavía no hay planes registrados.
            </p>

            <p className="mt-2 text-ui-text-secondary">
              Utilizá el formulario superior para crear
              tu primer plan.
            </p>
          </div>
        ) : (
          <div className="grid items-start gap-5 lg:grid-cols-2 xl:grid-cols-3">
            {planes.map((plan) => (
              <article
                key={plan.id}
                aria-labelledby={`plan-${plan.id}`}
                className="min-w-0 space-y-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                {/* INFORMACIÓN DEL PLAN */}
                <header>
                  <p className="text-sm font-semibold text-ui-primary">
                    Plan de membresía
                  </p>

                  <h3
                    id={`plan-${plan.id}`}
                    className="mt-2 break-words text-xl font-bold text-ui-text"
                  >
                    {plan.nombre}
                  </h3>
                </header>

                <dl className="space-y-3">
                  <div>
                    <dt className="text-sm text-ui-text-secondary">
                      Precio del plan
                    </dt>

                    <dd className="mt-1 break-words text-2xl font-bold text-ui-text">
                      {formatoMoneda.format(plan.precio)}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-sm text-ui-text-secondary">
                      Duración
                    </dt>

                    <dd className="mt-1 font-semibold text-ui-text">
                      {plan.duracion_dias == null
                        ? "Sin duración definida"
                        : `${plan.duracion_dias} días`}
                    </dd>
                  </div>
                </dl>

                {/* FORMULARIO DE EDICIÓN */}
                <details className="rounded-lg border border-ui-border">
                  <summary className="min-h-12 cursor-pointer rounded-lg px-4 py-3 font-semibold text-ui-primary hover:bg-blue-50">
                    Editar plan

                    <span className="sr-only">
                      {" "}{plan.nombre}
                    </span>
                  </summary>

                  <form
                    action={actualizarPlan}
                    className="space-y-4 border-t border-slate-200 p-4"
                  >
                    <input
                      type="hidden"
                      name="id"
                      value={plan.id}
                    />

                    <label className="block font-medium text-ui-text">
                      Nombre del plan

                      <input
                        name="nombre"
                        type="text"
                        required
                        maxLength={100}
                        defaultValue={plan.nombre}
                        className={estiloInput}
                      />
                    </label>

                    <label className="block font-medium text-ui-text">
                      Precio (ARS)

                      <input
                        name="precio"
                        type="number"
                        inputMode="decimal"
                        required
                        min="0.01"
                        max="99999999.99"
                        step="0.01"
                        defaultValue={plan.precio}
                        className={estiloInput}
                      />
                    </label>

                    <label className="block font-medium text-ui-text">
                      Duración (días)

                      <input
                        name="duracion_dias"
                        type="number"
                        inputMode="numeric"
                        required
                        min="1"
                        max="3650"
                        step="1"
                        defaultValue={plan.duracion_dias ?? ""}
                        className={estiloInput}
                      />
                    </label>

                    <BotonGuardarPlan
                      texto="Guardar cambios"
                      textoPendiente="Guardando cambios..."
                      className="w-full"
                    />
                  </form>
                </details>

                {/* ELIMINACIÓN CON CONFIRMACIÓN */}
                <PlanDeleteButton
                  id={plan.id}
                  nombre={plan.nombre}
                />
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
