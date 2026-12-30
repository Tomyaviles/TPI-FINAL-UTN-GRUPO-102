
import type { MetodoPago } from "@/types/database";
import { hoyComoTexto } from "./estado-cuota";

// Límite correspondiente a DECIMAL(10,2) en PostgreSQL.
export const MONTO_MAXIMO = 99_999_999.99;

export const METODOS_PAGO = [
  { value: "efectivo", label: "Efectivo" },
  { value: "transferencia", label: "Transferencia bancaria" },
  { value: "mercadopago", label: "Mercado Pago" },
] as const satisfies readonly {
  value: MetodoPago;
  label: string;
}[];

export function esMontoValido(
  monto: unknown,
): monto is number {
  return (
    typeof monto === "number" &&
    Number.isFinite(monto) &&
    monto > 0 &&
    monto <= MONTO_MAXIMO &&
    Number.isSafeInteger(Math.round(monto * 100)) &&
    monto === Math.round(monto * 100) / 100
  );
}

// Validar métodos de pago permitidos.
export function esMetodoPagoValido(
  metodo: string,
): metodo is MetodoPago {
  return METODOS_PAGO.some(
    (opcion) => opcion.value === metodo,
  );
}

// Validar que exista un plan con duración positiva.
export function esPlanValido(
  plan: { duracion_dias: number | null } | null,
): boolean {
  if (!plan) return false;

  const duracion = plan.duracion_dias;

  return (
    typeof duracion === "number" &&
    Number.isInteger(duracion) &&
    duracion > 0
  );
}

// Obtener el período según la fecha argentina.
export function obtenerPeriodoPago(fecha = new Date()) {
  const [anio, mes] = hoyComoTexto(fecha)
    .split("-")
    .map(Number);

  return { mes, anio };
}

// Validar la respuesta de la función registrar_pago.
export function esRespuestaPagoExitosa(
  respuesta: unknown,
): respuesta is {
  success: true;
  nueva_fecha_vencimiento: string;
} {
  if (
    typeof respuesta !== "object" ||
    respuesta === null
  ) {
    return false;
  }

  if (
    !("success" in respuesta) ||
    respuesta.success !== true ||
    !("nueva_fecha_vencimiento" in respuesta)
  ) {
    return false;
  }

  const fecha = respuesta.nueva_fecha_vencimiento;

  if (
    typeof fecha !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(fecha)
  ) {
    return false;
  }

  const fechaConvertida = new Date(
    `${fecha}T00:00:00Z`,
  );

  return (
    Number.isFinite(fechaConvertida.getTime()) &&
    fechaConvertida.toISOString().slice(0, 10) === fecha
  );
}

// Validar identificadores UUID.
export function esUUIDValido(valor: unknown): valor is string {
  return (
    typeof valor === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(valor)
  );
}

// Respuesta exitosa de un cobro idempotente.
export type RespuestaPagoIdempotente = {
  success: true;
  pago_id: string;
  operacion_id: string;
  nueva_fecha_vencimiento: string;
  reutilizado: boolean;
};

// Comprobar que la respuesta sea válida y corresponda
// a la operación que fue enviada al servidor.
export function esRespuestaPagoIdempotente(
  respuesta: unknown,
  operacionEsperada: string,
): respuesta is RespuestaPagoIdempotente {
  if (!esUUIDValido(operacionEsperada)) {
    return false;
  }

  if (!esRespuestaPagoExitosa(respuesta)) {
    return false;
  }

  if (
    !("pago_id" in respuesta) ||
    !("operacion_id" in respuesta) ||
    !("reutilizado" in respuesta)
  ) {
    return false;
  }

  return (
    esUUIDValido(respuesta.pago_id) &&
    esUUIDValido(respuesta.operacion_id) &&
    respuesta.operacion_id.toLowerCase() ===
      operacionEsperada.toLowerCase() &&
    typeof respuesta.reutilizado === "boolean"
  );
}
