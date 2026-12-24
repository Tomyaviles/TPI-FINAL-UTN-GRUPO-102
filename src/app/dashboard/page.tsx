
import Link from "next/link";
import { requerirRol } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

import {
  calcularMorosos,
  contarActivos,
  filtrarPorSede,
  formatearPesos,
  hoyComoTexto,
  inicioDelMes,
  inicioDelMesSiguiente,
  sumarRecaudacion,
} from "@/lib/metricas";

export const dynamic = "force-dynamic";

type Props = {
  searchParams: Promise<{
    sede?: string;
  }>;
};

const accesosRapidos = [
  {
    titulo: "Gestionar socios",
    descripcion: "Consultá y administrá los socios.",
    href: "/socios",
  },
  {
    titulo: "Registrar cobro",
    descripcion: "Gestioná pagos y cuotas pendientes.",
    href: "/cobros",
  },
  {
    titulo: "Administrar planes",
    descripcion: "Consultá precios y membresías.",
    href: "/planes",
  },
  {
    titulo: "Control de ingreso",
    descripcion: "Accedé al control de asistencias.",
    href: "/ingreso",
  },
];

export default async function DashboardPage({
  searchParams,
}: Props) {
  await requerirRol(["admin"]);

  const { sede } = await searchParams;

  const supabase = await createClient();

  const ahora = new Date();
  const hoy = hoyComoTexto(ahora);

  const periodo = new Intl.DateTimeFormat("es-AR", {
    month: "long",
    year: "numeric",
    timeZone: "America/Argentina/Buenos_Aires",
  }).format(ahora);

  // Consultas independientes ejecutadas en paralelo.
  const [
    sedesRes,
    sociosRes,
    planesRes,
    pagosRes,
  ] = await Promise.all([
    supabase
      .from("sedes")
      .select("id, nombre")
      .order("nombre"),

    supabase
      .from("socios")
      .select(
        "id, sede_id, plan_id, estado_cuota, fecha_vencimiento"
      ),

    supabase
      .from("planes")
      .select("id, precio"),

    supabase
      .from("pagos")
      .select("socio_id, monto")
      .gte("fecha_pago", inicioDelMes(ahora))
      .lt(
        "fecha_pago",
        inicioDelMesSiguiente(ahora)
      ),
  ]);

  const error =
    sedesRes.error ??
    sociosRes.error ??
    planesRes.error ??
    pagosRes.error;

  if (error) {
    console.error(
      "Error al cargar el dashboard:",
      error.message
    );

    return (
      <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
        <h1 className="text-3xl font-bold text-ui-text">
          Panel principal
        </h1>

        <div
          role="alert"
          className="space-y-4 rounded-xl border border-ui-error bg-red-50 p-5"
        >
          <p className="font-bold text-ui-error">
            No se pudieron cargar los indicadores.
          </p>

          <p className="text-ui-text-secondary">
            Intentá nuevamente en unos instantes.
          </p>

          <Link
            href="/dashboard"
            className="inline-flex min-h-12 items-center rounded-lg border border-ui-border bg-white px-5 font-semibold text-ui-text"
          >
            Volver a intentar
          </Link>
        </div>
      </div>
    );
  }

  const sedes = sedesRes.data ?? [];

  // Validación del filtro recibido por URL.
  const sedeSeleccionada = sedes.find(
    (item) => item.id === sede
  );

  const sedeId = sedeSeleccionada?.id ?? null;

  const filtroInvalido =
    Boolean(sede) && !sedeSeleccionada;

  const socios = filtrarPorSede(
    sociosRes.data ?? [],
    sedeId
  );

  const totalSocios = socios.length;

  const activos = contarActivos(
    socios,
    hoy
  );

  const recaudacion = sumarRecaudacion(
    pagosRes.data ?? [],
    socios
  );

  const morosos = calcularMorosos(
    socios,
    planesRes.data ?? [],
    hoy
  );

  const porcentajeActivos =
    totalSocios > 0
      ? (activos / totalSocios) * 100
      : 0;

  const porcentajeMorosos =
    totalSocios > 0
      ? (morosos.cantidad / totalSocios) * 100
      : 0;

  const formatoPorcentaje =
    new Intl.NumberFormat("es-AR", {
      maximumFractionDigits: 1,
    });

  const tarjetas = [
    {
      titulo: "Socios activos",
      valor: String(activos),
      detalle: `De ${totalSocios} socios registrados`,
      color: "text-ui-success",
      borde: "border-t-ui-success",
    },
    {
      titulo: "Recaudación mensual",
      valor: formatearPesos(recaudacion),
      detalle: "Pagos correspondientes al mes",
      color: "text-ui-primary",
      borde: "border-t-ui-primary",
    },
    {
      titulo: "Socios morosos",
      valor: String(morosos.cantidad),
      detalle: "Requieren regularización",
      color: "text-ui-warning",
      borde: "border-t-ui-warning",
    },
    {
      titulo: "Deuda estimada",
      valor: formatearPesos(morosos.monto),
      detalle: "Una cuota por socio moroso",
      color: "text-ui-error",
      borde: "border-t-ui-error",
    },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">

      {/* ENCABEZADO */}
      <header>
        <p className="text-sm font-semibold text-ui-primary">
          Administración / Resumen general
        </p>

        <h1 className="mt-2 text-2xl font-bold text-ui-text sm:text-3xl">
          Panel principal
        </h1>

        <p className="mt-2 text-ui-text-secondary">
          Consultá el estado operativo y económico
          del gimnasio.
        </p>
      </header>

      {/* PERÍODO Y FILTROS */}
      <section
        aria-label="Filtros del panel"
        className="flex flex-wrap items-end justify-between gap-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <div>
          <p className="text-sm font-medium text-ui-text-secondary">
            Período actual
          </p>

          <p className="mt-1 text-lg font-bold capitalize text-ui-text">
            {periodo}
          </p>

          <p className="mt-1 text-sm text-ui-text-secondary">
            {sedeSeleccionada?.nombre ??
              "Todas las sedes"}
          </p>
        </div>

        <form
          method="get"
          action="/dashboard"
          className="flex w-full flex-wrap items-end gap-3 sm:w-auto"
        >
          <label className="min-w-0 flex-1 font-medium text-ui-text">
            Sucursal

            <select
              name="sede"
              defaultValue={sedeId ?? ""}
              className="mt-2 block min-h-12 w-full rounded-lg border border-ui-border bg-white px-3 py-3 text-base text-ui-text"
            >
              <option value="">
                Todas las sedes
              </option>

              {sedes.map((item) => (
                <option
                  key={item.id}
                  value={item.id}
                >
                  {item.nombre}
                </option>
              ))}
            </select>
          </label>

          <button
            type="submit"
            className="min-h-12 rounded-lg bg-ui-primary px-5 py-3 font-semibold text-white hover:bg-ui-primary-hover"
          >
            Filtrar
          </button>

          {sedeId && (
            <Link
              href="/dashboard"
              className="inline-flex min-h-12 items-center rounded-lg border border-ui-border px-4 font-medium text-ui-text"
            >
              Limpiar filtro
            </Link>
          )}
        </form>
      </section>

      {filtroInvalido && (
        <p
          role="status"
          className="rounded-lg border border-ui-warning bg-orange-50 p-4 text-ui-warning"
        >
          La sede seleccionada no existe.
          Se muestran los datos de todas las sedes.
        </p>
      )}

      {/* INDICADORES PRINCIPALES */}
      <section
        aria-labelledby="titulo-indicadores"
        className="space-y-4"
      >
        <h2
          id="titulo-indicadores"
          className="text-xl font-bold text-ui-text"
        >
          Indicadores principales
        </h2>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {tarjetas.map((tarjeta) => (
            <article
              key={tarjeta.titulo}
              className={`min-w-0 rounded-xl border border-slate-200 border-t-4 bg-white p-5 shadow-sm ${tarjeta.borde}`}
            >
              <h3 className="font-medium text-ui-text-secondary">
                {tarjeta.titulo}
              </h3>

              <p
                className={`mt-3 break-words text-2xl font-bold sm:text-3xl ${tarjeta.color}`}
              >
                {tarjeta.valor}
              </p>

              <p className="mt-2 text-sm text-ui-text-secondary">
                {tarjeta.detalle}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* DISTRIBUCIÓN DE MEMBRESÍAS */}
      <section
        aria-labelledby="titulo-membresias"
        className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
      >
        <h2
          id="titulo-membresias"
          className="text-xl font-bold text-ui-text"
        >
          Estado de las membresías
        </h2>

        <p className="mt-2 text-ui-text-secondary">
          Distribución de socios según el estado
          de sus cuotas.
        </p>

        {totalSocios === 0 ? (
          <p className="mt-6 rounded-lg bg-slate-50 p-5 text-ui-text-secondary">
            No hay socios registrados para
            la selección actual.
          </p>
        ) : (
          <div className="mt-6 grid items-center gap-8 md:grid-cols-2">

            {/* GRÁFICO VISUAL */}
            <div className="flex flex-col items-center gap-4">

              <div
                aria-hidden="true"
                className="relative flex aspect-square w-full max-w-56 items-center justify-center rounded-full"
                style={{
                  background: `conic-gradient(
                    #166534 0% ${porcentajeActivos}%,
                    #b91c1c ${porcentajeActivos}% 100%
                  )`,
                }}
              >
                <div className="absolute inset-[15%] flex flex-col items-center justify-center rounded-full bg-white">
                  <span className="text-3xl font-bold text-ui-text">
                    {formatoPorcentaje.format(
                      porcentajeMorosos
                    )}%
                  </span>

                  <span className="text-sm font-medium text-ui-text-secondary">
                    Morosidad
                  </span>
                </div>
              </div>

              <p className="text-center font-semibold text-ui-text">
                {formatoPorcentaje.format(
                  porcentajeMorosos
                )}% de socios morosos
              </p>
            </div>

            {/* DATOS ACCESIBLES DEL GRÁFICO */}
            <dl className="space-y-5">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <dt className="font-semibold text-ui-text">
                    Socios activos
                  </dt>

                  <dd className="font-bold text-ui-success">
                    {activos} (
                    {formatoPorcentaje.format(
                      porcentajeActivos
                    )}%)
                  </dd>
                </div>

                <div
                  aria-hidden="true"
                  className="mt-2 h-3 overflow-hidden rounded-full bg-slate-200"
                >
                  <div
                    className="h-full rounded-full bg-ui-success"
                    style={{
                      width: `${porcentajeActivos}%`,
                    }}
                  />
                </div>
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <dt className="font-semibold text-ui-text">
                    Socios morosos
                  </dt>

                  <dd className="font-bold text-ui-error">
                    {morosos.cantidad} (
                    {formatoPorcentaje.format(
                      porcentajeMorosos
                    )}%)
                  </dd>
                </div>

                <div
                  aria-hidden="true"
                  className="mt-2 h-3 overflow-hidden rounded-full bg-slate-200"
                >
                  <div
                    className="h-full rounded-full bg-ui-error"
                    style={{
                      width: `${porcentajeMorosos}%`,
                    }}
                  />
                </div>
              </div>

              <div className="flex justify-between gap-3 border-t border-slate-200 pt-4">
                <dt className="font-semibold text-ui-text">
                  Total de socios
                </dt>

                <dd className="text-xl font-bold text-ui-text">
                  {totalSocios}
                </dd>
              </div>
            </dl>
          </div>
        )}

        <div className="mt-6 rounded-lg bg-slate-50 p-4">
          <p className="text-sm text-ui-text-secondary">
            Se consideran morosos los socios con cuota
            vencida, suspendida o sin fecha de vencimiento.
            La deuda estimada corresponde al precio de
            una cuota del plan de cada socio moroso.
          </p>
        </div>
      </section>

      {/* ACCESOS RÁPIDOS */}
      <section
        aria-labelledby="titulo-accesos"
        className="space-y-4"
      >
        <h2
          id="titulo-accesos"
          className="text-xl font-bold text-ui-text"
        >
          Accesos rápidos
        </h2>

        <div className="grid gap-4 sm:grid-cols-2">
          {accesosRapidos.map((acceso) => (
            <Link
              key={acceso.href}
              href={acceso.href}
              className="group flex min-h-24 items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm hover:border-ui-primary hover:bg-blue-50"
            >
              <div>
                <h3 className="font-bold text-ui-primary">
                  {acceso.titulo}
                </h3>

                <p className="mt-1 text-sm text-ui-text-secondary">
                  {acceso.descripcion}
                </p>
              </div>

              <span
                aria-hidden="true"
                className="text-2xl text-ui-primary"
              >
                →
              </span>
            </Link>
          ))}
        </div>
      </section>

    </div>
  );
}
