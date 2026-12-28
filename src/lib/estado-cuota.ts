
/**
 * Reglas centralizadas del estado de cuota.
 *
 * RN-13: estados administrativos permitidos.
 * RN-14: detección de morosidad.
 * RN-19: ingreso únicamente con membresía vigente.
 */

export type DatosEstadoCuota = {
  estado_cuota: string | null;
  fecha_vencimiento: string | null;
};

export type EstadoCuotaEfectivo =
  | "al_dia"
  | "vence_hoy"
  | "vencido"
  | "suspendido"
  | "sin_vencimiento";

/**
 * Obtiene la fecha actual en Argentina en formato YYYY-MM-DD.
 */
export function hoyComoTexto(fecha = new Date()): string {
  return fecha.toLocaleDateString("en-CA", {
    timeZone: "America/Argentina/Buenos_Aires",
  });
}

/**
 * Determina el estado efectivo sin modificar la base de datos.
 */
export function obtenerEstadoCuota(
  socio: DatosEstadoCuota,
  hoy = hoyComoTexto(),
): EstadoCuotaEfectivo {
  if (socio.estado_cuota === "suspendido") {
    return "suspendido";
  }

  if (socio.estado_cuota === "vencido") {
    return "vencido";
  }

  if (!socio.fecha_vencimiento) {
    return "sin_vencimiento";
  }

  // Un estado nulo o inválido no representa una membresía vigente.
  if (
    socio.estado_cuota !== "al_dia" ||
    socio.fecha_vencimiento < hoy
  ) {
    return "vencido";
  }

  if (socio.fecha_vencimiento === hoy) {
    return "vence_hoy";
  }

  return "al_dia";
}

/**
 * Determina si un socio es moroso según RN-14.
 */
export function esMoroso(
  socio: DatosEstadoCuota,
  hoy = hoyComoTexto(),
): boolean {
  const estado = obtenerEstadoCuota(socio, hoy);

  return (
    estado === "vencido" ||
    estado === "suspendido" ||
    estado === "sin_vencimiento"
  );
}

/**
 * Etiquetas legibles y accesibles para la interfaz.
 */
export const ETIQUETAS_ESTADO_CUOTA: Record<
  EstadoCuotaEfectivo,
  string
> = {
  al_dia: "Al día",
  vence_hoy: "Vence hoy",
  vencido: "Vencido",
  suspendido: "Suspendido",
  sin_vencimiento: "Sin fecha de vencimiento",
};
