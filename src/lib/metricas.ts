
import type { Pago, Plan, Socio } from "@/types/database";
import { esMoroso } from "@/lib/estado-cuota";

// Conservamos las exportaciones para mantener la compatibilidad
// con los componentes y las pruebas existentes.
export { esMoroso, hoyComoTexto } from "@/lib/estado-cuota";

// Cálculos del dashboard (RF-14).

export type SocioResumen = Pick<
  Socio,
  "id" | "sede_id" | "plan_id" | "estado_cuota" | "fecha_vencimiento"
>;

export type PagoResumen = Pick<Pago, "socio_id" | "monto">;
export type PlanResumen = Pick<Plan, "id" | "precio">;

// Filtra los socios por sede.
export function filtrarPorSede(
  socios: SocioResumen[],
  sedeId: string | null,
) {
  if (!sedeId) return socios;

  return socios.filter((socio) => socio.sede_id === sedeId);
}

// Socio activo = el que no es moroso.
export function contarActivos(
  socios: SocioResumen[],
  hoy: string,
) {
  return socios.filter((socio) => !esMoroso(socio, hoy)).length;
}

// Suma los pagos correspondientes a los socios filtrados.
export function sumarRecaudacion(
  pagos: PagoResumen[],
  socios: SocioResumen[],
) {
  const ids = new Set(socios.map((socio) => socio.id));

  let total = 0;

  for (const pago of pagos) {
    if (ids.has(pago.socio_id)) {
      total += Number(pago.monto);
    }
  }

  return total;
}

// Calcula la cantidad de morosos y su deuda según RN-14 y RN-25.
export function calcularMorosos(
  socios: SocioResumen[],
  planes: PlanResumen[],
  hoy: string,
) {
  const morosos = socios.filter((socio) => esMoroso(socio, hoy));

  const preciosPorPlan = new Map(
    planes.map((plan) => [plan.id, Number(plan.precio)]),
  );

  let monto = 0;

  for (const socio of morosos) {
    if (socio.plan_id) {
      monto += preciosPorPlan.get(socio.plan_id) ?? 0;
    }
  }

  return {
    cantidad: morosos.length,
    monto,
  };
}

// Fecha del primer día del mes actual.
export function inicioDelMes(hoy = new Date()) {
  return new Date(
    hoy.getFullYear(),
    hoy.getMonth(),
    1,
  ).toISOString();
}

// Formato de moneda argentina.
export function formatearPesos(monto: number) {
  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0,
  }).format(monto);
}
