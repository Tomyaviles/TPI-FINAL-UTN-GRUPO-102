
import Link from "next/link";
import { requerirRol } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import BotonGuardar from "@/components/ui/BotonGuardar";
import { crearSede, actualizarSede } from "./actions";

type Props = {
  searchParams: Promise<{
    mensaje?: string;
    error?: string;
  }>;
};

const estiloInput =
  "mt-2 min-h-12 w-full rounded-lg border border-ui-border bg-white px-3 py-3 text-base text-ui-text";

export default async function SedesPage({
  searchParams,
}: Props) {
  await requerirRol(["admin"]);

  const supabase = await createClient();

  const [{ data, error }, params] = await Promise.all([
    supabase
      .from("sedes")
      .select("id, nombre, direccion")
      .order("nombre", { ascending: true }),
    searchParams,
  ]);

  const sedes = data ?? [];

  const sedesConDireccion = sedes.filter(
    (sede) => Boolean(sede.direccion?.trim())
  ).length;

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
      {/* ENCABEZADO */}
      <header>
        <p className="text-sm font-semibold text-ui-primary">
          Administración / Sucursales
        </p>

        <h1 className="mt-2 text-2xl font-bold text-ui-text sm:text-3xl">
          Gestión de sedes
        </h1>

        <p className="mt-2 text-base text-ui-text-secondary">
          Registrá y administrá las sucursales del gimnasio.
        </p>
      </header>

      {/* MENSAJES DE RESULTADO */}
      {params.mensaje && (
        <div
          role="status"
          className="rounded-xl border border-ui-success bg-green-50 p-4 text-ui-success"
        >
          <p className="font-bold">Operación realizada</p>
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

      {/* INDICADORES */}
      {!error && (
        <section
          aria-label="Resumen de sucursales"
          className="grid gap-4 sm:grid-cols-2"
        >
          <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="font-medium text-ui-text-secondary">
              Sedes registradas
            </h2>

            <p className="mt-2 text-3xl font-bold text-ui-text">
              {sedes.length}
            </p>
          </article>

          <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="font-medium text-ui-text-secondary">
              Con dirección registrada
            </h2>

            <p className="mt-2 text-3xl font-bold text-ui-text">
              {sedesConDireccion} de {sedes.length}
            </p>
          </article>
        </section>
      )}

      {/* FORMULARIO DE CREACIÓN */}
      <section
        aria-labelledby="titulo-nueva-sede"
        className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6"
      >
        <h2
          id="titulo-nueva-sede"
          className="text-xl font-bold text-ui-text"
        >
          Registrar nueva sede
        </h2>

        <p className="mt-2 text-ui-text-secondary">
          Completá los datos de la sucursal.
          El nombre es obligatorio.
        </p>

        <form
          action={crearSede}
          className="mt-5 grid gap-5 md:grid-cols-2"
        >
          <label className="font-medium text-ui-text">
            Nombre de la sede

            <input
              type="text"
              name="nombre"
              required
              minLength={2}
              maxLength={100}
              placeholder="Ej. Sede Centro"
              className={estiloInput}
            />

            <span className="mt-1 block text-sm font-normal text-ui-text-secondary">
              Entre 2 y 100 caracteres.
            </span>
          </label>

          <label className="font-medium text-ui-text">
            Dirección (opcional)

            <input
              type="text"
              name="direccion"
              maxLength={200}
              placeholder="Ej. Av. Rivadavia 1500"
              className={estiloInput}
            />

            <span className="mt-1 block text-sm font-normal text-ui-text-secondary">
              Hasta 200 caracteres.
            </span>
          </label>

          <div className="md:col-span-2">
            <BotonGuardar
              texto="+ Crear sede"
              textoPendiente="Creando sede..."
              className="w-full sm:w-auto"
            />
          </div>
        </form>
      </section>

      {/* LISTADO DE SUCURSALES */}
      <section
        aria-labelledby="titulo-sedes"
        className="space-y-4"
      >
        <header>
          <h2
            id="titulo-sedes"
            className="text-xl font-bold text-ui-text"
          >
            Sedes registradas
          </h2>

          {!error && (
            <p className="mt-1 text-ui-text-secondary">
              {sedes.length === 1
                ? "1 sede disponible"
                : `${sedes.length} sedes disponibles`}
            </p>
          )}
        </header>

        {error ? (
          <div
            role="alert"
            className="space-y-4 rounded-xl border border-ui-error bg-red-50 p-5"
          >
            <p className="font-semibold text-ui-error">
              No se pudieron consultar las sedes.
            </p>

            <Link
              href="/sedes"
              className="inline-flex min-h-12 items-center rounded-lg border border-ui-border bg-white px-5 font-semibold text-ui-text"
            >
              Volver a intentar
            </Link>
          </div>
        ) : sedes.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
            <p className="font-semibold text-ui-text">
              Todavía no hay sedes registradas.
            </p>

            <p className="mt-2 text-ui-text-secondary">
              Utilizá el formulario superior para registrar
              la primera sucursal.
            </p>
          </div>
        ) : (
          <div className="grid items-start gap-5 lg:grid-cols-2">
            {sedes.map((sede) => (
              <article
                key={sede.id}
                aria-labelledby={`sede-${sede.id}`}
                className="min-w-0 space-y-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <header>
                  <p className="text-sm font-semibold text-ui-primary">
                    Sucursal del gimnasio
                  </p>

                  <h3
                    id={`sede-${sede.id}`}
                    className="mt-2 break-words text-xl font-bold text-ui-text"
                  >
                    {sede.nombre}
                  </h3>
                </header>

                <dl>
                  <dt className="text-sm text-ui-text-secondary">
                    Dirección
                  </dt>

                  <dd className="mt-1 break-words font-medium text-ui-text">
                    {sede.direccion?.trim() ||
                      "Sin dirección registrada"}
                  </dd>
                </dl>

                {!sede.direccion?.trim() && (
                  <p className="rounded-lg border border-ui-warning bg-orange-50 p-3 text-sm text-ui-warning">
                    Dirección pendiente de completar.
                  </p>
                )}

                {/* FORMULARIO DE EDICIÓN */}
                <details className="rounded-lg border border-ui-border">
                  <summary className="min-h-12 cursor-pointer rounded-lg px-4 py-3 font-semibold text-ui-primary hover:bg-blue-50">
                    Editar sede

                    <span className="sr-only">
                      {" "}{sede.nombre}
                    </span>
                  </summary>

                  <form
                    action={actualizarSede}
                    className="space-y-4 border-t border-slate-200 p-4"
                  >
                    <input
                      type="hidden"
                      name="id"
                      value={sede.id}
                    />

                    <label className="block font-medium text-ui-text">
                      Nombre de la sede

                      <input
                        type="text"
                        name="nombre"
                        required
                        minLength={2}
                        maxLength={100}
                        defaultValue={sede.nombre}
                        className={estiloInput}
                      />
                    </label>

                    <label className="block font-medium text-ui-text">
                      Dirección (opcional)

                      <input
                        type="text"
                        name="direccion"
                        maxLength={200}
                        defaultValue={sede.direccion ?? ""}
                        className={estiloInput}
                      />
                    </label>

                    <BotonGuardar
                      texto="Guardar cambios"
                      textoPendiente="Guardando cambios..."
                      className="w-full"
                    />
                  </form>
                </details>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
