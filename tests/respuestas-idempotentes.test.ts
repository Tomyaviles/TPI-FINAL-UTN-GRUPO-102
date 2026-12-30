
import { describe, expect, it } from "vitest";

import {
  esUUIDValido,
  esRespuestaPagoIdempotente,
} from "../src/lib/validaciones-cobros";

const OPERACION = "aaaaaaaa-0000-4000-8000-000000000001";
const PAGO = "bbbbbbbb-0000-4000-8000-000000000001";
const OTRA_OPERACION = "aaaaaaaa-0000-4000-8000-000000000002";

const RESPUESTA_VALIDA = {
  success: true,
  pago_id: PAGO,
  operacion_id: OPERACION,
  nueva_fecha_vencimiento: "2027-01-23",
  reutilizado: false,
};

describe("Validación de UUID", () => {
  it("acepta un UUID válido", () => {
    expect(esUUIDValido(OPERACION)).toBe(true);
  });

  it("acepta UUID en mayúsculas", () => {
    expect(esUUIDValido(OPERACION.toUpperCase())).toBe(true);
  });

  it.each([
    ["cadena vacía", ""],
    ["texto inválido", "identificador"],
    ["valor nulo", null],
    ["número", 12345],
    ["caracteres inválidos", "zzzzzzzz-0000-4000-8000-000000000001"],
  ])("rechaza %s", (_, valor) => {
    expect(esUUIDValido(valor)).toBe(false);
  });
});

describe("Respuestas de cobros idempotentes", () => {
  it("acepta un pago nuevo", () => {
    expect(
      esRespuestaPagoIdempotente(RESPUESTA_VALIDA, OPERACION),
    ).toBe(true);
  });

  it("acepta una operación recuperada", () => {
    expect(
      esRespuestaPagoIdempotente(
        { ...RESPUESTA_VALIDA, reutilizado: true },
        OPERACION,
      ),
    ).toBe(true);
  });

  it("acepta diferencias de mayúsculas en el UUID", () => {
    expect(
      esRespuestaPagoIdempotente(
        RESPUESTA_VALIDA,
        OPERACION.toUpperCase(),
      ),
    ).toBe(true);
  });

  it.each([
    ["respuesta nula", null],
    ["respuesta vacía", {}],
    ["operación fallida", {
      ...RESPUESTA_VALIDA,
      success: false,
    }],
    ["identificador de pago inválido", {
      ...RESPUESTA_VALIDA,
      pago_id: "incorrecto",
    }],
    ["identificador de operación inválido", {
      ...RESPUESTA_VALIDA,
      operacion_id: "incorrecto",
    }],
    ["operación diferente", {
      ...RESPUESTA_VALIDA,
      operacion_id: OTRA_OPERACION,
    }],
    ["fecha inexistente", {
      ...RESPUESTA_VALIDA,
      nueva_fecha_vencimiento: "2027-02-30",
    }],
    ["fecha nula", {
      ...RESPUESTA_VALIDA,
      nueva_fecha_vencimiento: null,
    }],
    ["indicador de reutilización incorrecto", {
      ...RESPUESTA_VALIDA,
      reutilizado: "true",
    }],
  ])("rechaza %s", (_, respuesta) => {
    expect(
      esRespuestaPagoIdempotente(respuesta, OPERACION),
    ).toBe(false);
  });

  it("rechaza un identificador esperado inválido", () => {
    expect(
      esRespuestaPagoIdempotente(
        RESPUESTA_VALIDA,
        "incorrecto",
      ),
    ).toBe(false);
  });
});
