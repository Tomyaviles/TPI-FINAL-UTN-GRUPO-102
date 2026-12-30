
import type { MetodoPago } from "@/types/database";

import {
  esUUIDValido,
  esMontoValido,
  esMetodoPagoValido,
  obtenerPeriodoPago,
} from "./validaciones-cobros";

export type OperacionCobro = Readonly<{
  operacionId: string;
  socioId: string;
  monto: number;
  metodoPago: MetodoPago;
  mes: number;
  anio: number;
}>;

export function esOperacionCobroValida(
  valor: unknown,
): valor is OperacionCobro {
  if (typeof valor !== "object" || valor === null) {
    return false;
  }

  const datos = valor as Record<string, unknown>;

  return (
    esUUIDValido(datos.operacionId) &&
    esUUIDValido(datos.socioId) &&
    esMontoValido(datos.monto) &&
    typeof datos.metodoPago === "string" &&
    esMetodoPagoValido(datos.metodoPago) &&
    typeof datos.mes === "number" &&
    Number.isInteger(datos.mes) &&
    datos.mes >= 1 &&
    datos.mes <= 12 &&
    typeof datos.anio === "number" &&
    Number.isInteger(datos.anio) &&
    datos.anio >= 1 &&
    datos.anio <= 9999
  );
}

// Errores en los que la base rechazó el pago y no guardó nada:
// datos inválidos, sin permiso, función inexistente o sesión vencida.
const CODIGOS_RECHAZO = ["22023", "42501", "PGRST202", "PGRST301"];

// Solo es seguro descartar el pago en el primer envío. En un reintento,
// el envío anterior pudo haberse cobrado aunque no llegara la respuesta.
export function sePuedeDescartar(
  codigoError: string | undefined,
  esReintento: boolean,
): boolean {
  return !esReintento && CODIGOS_RECHAZO.includes(codigoError ?? "");
}

export function crearOperacionCobro(
  socioId: string,
  monto: number,
  metodoPago: MetodoPago,
  fecha = new Date(),
): OperacionCobro {
  const { mes, anio } = obtenerPeriodoPago(fecha);

  const operacion = {
    operacionId: crypto.randomUUID(),
    socioId,
    monto,
    metodoPago,
    mes,
    anio,
  };

  if (!esOperacionCobroValida(operacion)) {
    throw new Error("Los datos de la operación no son válidos.");
  }

  return Object.freeze(operacion);
}

function obtenerClave(usuarioId: string): string {
  if (!esUUIDValido(usuarioId)) {
    throw new Error("Identificador de usuario inválido.");
  }

  return `gimnasio:cobros:pendiente:v1:${usuarioId.toLowerCase()}`;
}

export function recuperarOperacionPendiente(
  almacenamiento: Storage,
  usuarioId: string,
): OperacionCobro | null {
  const contenido = almacenamiento.getItem(
    obtenerClave(usuarioId),
  );

  if (contenido === null) {
    return null;
  }

  let datos: unknown;

  try {
    datos = JSON.parse(contenido);
  } catch {
    throw new Error("La operación pendiente no se pudo recuperar.");
  }

  if (!esOperacionCobroValida(datos)) {
    throw new Error("La operación pendiente contiene datos inválidos.");
  }

  return Object.freeze(datos);
}

export function guardarOperacionPendiente(
  almacenamiento: Storage,
  usuarioId: string,
  operacion: OperacionCobro,
): void {
  if (!esOperacionCobroValida(operacion)) {
    throw new Error("No se puede guardar una operación inválida.");
  }

  const existente = recuperarOperacionPendiente(
    almacenamiento,
    usuarioId,
  );

  if (existente) {
    const mismaOperacion =
      existente.operacionId === operacion.operacionId &&
      existente.socioId === operacion.socioId &&
      existente.monto === operacion.monto &&
      existente.metodoPago === operacion.metodoPago &&
      existente.mes === operacion.mes &&
      existente.anio === operacion.anio;

    if (!mismaOperacion) {
      throw new Error("Existe otra operación pendiente de resolución.");
    }

    return;
  }

  almacenamiento.setItem(
    obtenerClave(usuarioId),
    JSON.stringify(operacion),
  );
}

export function eliminarOperacionPendiente(
  almacenamiento: Storage,
  usuarioId: string,
  operacionId: string,
): void {
  if (!esUUIDValido(operacionId)) {
    throw new Error("Identificador de operación inválido.");
  }

  const existente = recuperarOperacionPendiente(
    almacenamiento,
    usuarioId,
  );

  if (!existente) return;

  if (existente.operacionId !== operacionId) {
    throw new Error("No se puede eliminar una operación diferente.");
  }

  almacenamiento.removeItem(obtenerClave(usuarioId));
}
