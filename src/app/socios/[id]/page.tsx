
import { notFound } from "next/navigation";

import { requerirRol } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

import {
  obtenerEstadoCuota,
  ETIQUETAS_ESTADO_CUOTA,
  type EstadoCuotaEfectivo,
} from "@/lib/estado-cuota";

import SocioForm from "@/components/socios/SocioForm";
import SuspenderSocioButton from "@/components/socios/SuspenderSocioButton";
import HistorialPagos from "@/components/cobros/HistorialPagos";
import HistorialAsistencias from "@/components/socios/HistorialAsistencias";

import type { Socio, Sede, Plan } from "@/types/database";

type Props = {
  params: Promise<{ id: string }>;
};

const ESTILOS_ESTADO: Record<EstadoCuotaEfectivo, string> = {
  al_dia: "bg-green-100 text-green-800",
  vence_hoy: "bg-amber-100 text-amber-800",
  vencido: "bg-amber-100 text-amber-800",
  suspendido: "bg-red-100 text-red-800",
  sin_vencimiento: "bg-amber-100 text-amber-800",
};

function formatearFecha(fecha: string | null): string {
  if (!fecha) return "No registrada";

  const partes = fecha.split("-");

  if (partes.length !== 3) return fecha;

  const [anio, mes, dia] = partes;

  return `${dia}/${mes}/${anio}`;
}

export default async function DetalleSocioPage({
  params,
}: Props) {
  // Admin y recepción pueden consultar la ficha.
  // Recepción queda limitada a su sede mediante RLS.
  const perfil = await requerirRol(["admin", "recepcion"]);
  const esAdmin = perfil.rol === "admin";

  const { id } = await params;
  const supabase = await createClient();

  const [socioResult, sedesResult, planesResult] =
    await Promise.all([
      supabase.from("socios").select("*").eq("id", id).maybeSingle(),
      supabase.from("sedes").select("*").order("nombre"),
      supabase.from("planes").select("*").order("nombre"),
    ]);

  if (socioResult.error) {
    throw new Error(
      `No se pudo consultar el socio: ${socioResult.error.message}`,
    );
  }

  if (!socioResult.data) {
    notFound();
  }

  if (sedesResult.error || planesResult.error) {
    throw new Error(
      "No se pudieron cargar las sedes o los planes.",
    );
  }

  const socio = socioResult.data as Socio;
  const sedes = (sedesResult.data ?? []) as Sede[];
  const planes = (planesResult.data ?? []) as Plan[];

  const nombreCompleto = `${socio.nombre} ${socio.apellido}`;

  // Estado efectivo calculado según RN-14.
  // No modifica el estado administrativo de Supabase.
  const estadoEfectivo = obtenerEstadoCuota(socio);
  const estadoCuota = ETIQUETAS_ESTADO_CUOTA[estadoEfectivo];

  const sedeAsignada = sedes.find(
    (sede) => sede.id === socio.sede_id,
  );

  const planAsignado = planes.find(
    (plan) => plan.id === socio.plan_id,
  );

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
      {/* Encabezado */}
      <header>
        {/* INC-002: navegación nativa como alternativa al fallo de retorno. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a
          href="/socios"
          className="inline-flex min-h-11 items-center text-sm font-medium text-ui-primary hover:underline"
        >
          <span aria-hidden="true" className="mr-2">
            &larr;
          </span>
          Volver a socios
        </a>

        <h1 className="mt-4 text-3xl font-bold text-slate-900">
          {nombreCompleto}
        </h1>

        <p className="mt-2 text-slate-600">
          Consultá, editá y administrá los datos del socio.
        </p>
      </header>

      {/* Información general */}
      <section
        aria-labelledby="informacion-socio"
        className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        <h2
          id="informacion-socio"
          className="mb-5 text-xl font-semibold text-slate-900"
        >
          Información del socio
        </h2>

        <dl className="grid gap-5 sm:grid-cols-2">
          <div>
            <dt className="text-sm text-slate-600">
              Nombre completo
            </dt>
            <dd className="mt-1 font-medium text-slate-900">
              {nombreCompleto}
            </dd>
          </div>

          <div>
            <dt className="text-sm text-slate-600">
              DNI
            </dt>
            <dd className="mt-1 font-medium text-slate-900">
              {socio.dni}
            </dd>
          </div>

          <div>
            <dt className="text-sm text-slate-600">
              Correo electrónico
            </dt>
            <dd className="mt-1 break-words font-medium text-slate-900">
              {socio.email || "No informado"}
            </dd>
          </div>

          <div>
            <dt className="text-sm text-slate-600">
              Teléfono
            </dt>
            <dd className="mt-1 font-medium text-slate-900">
              {socio.telefono || "No informado"}
            </dd>
          </div>

          <div>
            <dt className="text-sm text-slate-600">
              Sede
            </dt>
            <dd className="mt-1 font-medium text-slate-900">
              {sedeAsignada?.nombre ?? "Sin sede asignada"}
            </dd>
          </div>

          <div>
            <dt className="text-sm text-slate-600">
              Plan
            </dt>
            <dd className="mt-1 font-medium text-slate-900">
              {planAsignado?.nombre ?? "Sin plan asignado"}
            </dd>
          </div>

          <div>
            <dt className="text-sm text-slate-600">
              Fecha de vencimiento
            </dt>
            <dd className="mt-1 font-medium tabular-nums text-slate-900">
              {socio.fecha_vencimiento ? (
                <time dateTime={socio.fecha_vencimiento}>
                  {formatearFecha(socio.fecha_vencimiento)}
                </time>
              ) : (
                "No registrada"
              )}
            </dd>
          </div>

          <div>
            <dt className="text-sm text-slate-600">
              Estado de cuota
            </dt>

            <dd className="mt-2">
              <span
                className={`inline-flex rounded-full px-3 py-1 text-sm font-medium ${ESTILOS_ESTADO[estadoEfectivo]}`}
              >
                {estadoCuota}
              </span>

              <p className="mt-2 text-xs text-slate-600">
                Estado actual según el vencimiento y la situación
                administrativa del socio.
              </p>
            </dd>
          </div>
        </dl>
      </section>

      {/* Historial de pagos */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="mb-2 text-xl font-semibold text-slate-900">
          Historial de pagos
        </h2>

        <p className="mb-5 text-sm text-slate-600">
          Consultá los pagos registrados y los períodos abonados
          por el socio.
        </p>

        <HistorialPagos socioId={socio.id} />
      </section>

      {/* Historial de asistencias */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="mb-2 text-xl font-semibold text-slate-900">
          Historial de asistencias
        </h2>

        <p className="mb-5 text-sm text-slate-600">
          Consultá las fechas, los horarios y las sedes de los
          ingresos registrados.
        </p>

        <HistorialAsistencias socioId={socio.id} />
      </section>

      {/* Formulario de edición */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="mb-2 text-xl font-semibold text-slate-900">
          Editar socio
        </h2>

        <p className="mb-5 text-sm text-slate-600">
          Modificá los datos necesarios y guardá los cambios.
        </p>

        <p className="mb-5 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600">
          El formulario conserva el estado administrativo registrado.
          El estado efectivo de la cuota también depende de la fecha
          de vencimiento.
        </p>

        <SocioForm
          socio={socio}
          sedes={sedes}
          planes={planes}
          esAdmin={esAdmin}
        />
      </section>

      {/* Suspensión: solo el administrador */}
      {esAdmin && (
        <section className="rounded-xl border border-red-200 bg-white p-6 shadow-sm">
          <h2 className="mb-2 text-xl font-semibold text-slate-900">
            Suspensión del socio
          </h2>

          <p className="mb-5 text-sm text-slate-600">
            Esta acción cambiará el estado de cuota a suspendido.
            El socio permanecerá registrado en la base de datos
            y no se eliminará su historial.
          </p>

          <SuspenderSocioButton
            socioId={socio.id}
            nombreCompleto={nombreCompleto}
            suspendido={socio.estado_cuota === "suspendido"}
          />
        </section>
      )}
    </div>
  );
}
