
import { describe, expect, it } from "vitest";

import {
  MONTO_MAXIMO,
  esMontoValido,
  esMetodoPagoValido,
  esPlanValido,
  obtenerPeriodoPago,
  esRespuestaPagoExitosa,
} from "../src/lib/validaciones-cobros";

describe("Validación de importes", () => {
  it.each([
    0.01,
    100,
    25000.50,
    MONTO_MAXIMO,
  ])("acepta el importe válido %s", (monto) => {
    expect(esMontoValido(monto)).toBe(true);
  });

  it.each([
    "",
    0,
    -100,
    0.001,
    25000.123,
    100_000_000,
    NaN,
    Infinity,
    -Infinity,
  ])("rechaza el importe inválido %s", (monto) => {
    expect(esMontoValido(monto)).toBe(false);
  });
});

describe("Métodos de pago", () => {
  it.each([
    "efectivo",
    "transferencia",
    "mercadopago",
  ])("acepta el método %s", (metodo) => {
    expect(esMetodoPagoValido(metodo)).toBe(true);
  });

  it.each([
    "",
    "otro",
    "tarjeta",
    "EFECTIVO",
  ])("rechaza el método %s", (metodo) => {
    expect(esMetodoPagoValido(metodo)).toBe(false);
  });
});

describe("Validación del plan", () => {
  it.each([
    1,
    30,
    90,
    365,
  ])("acepta un plan de %s días", (duracion) => {
    expect(
      esPlanValido({ duracion_dias: duracion }),
    ).toBe(true);
  });

  it.each([
    null,
    0,
    -30,
    1.5,
    NaN,
    Infinity,
  ])("rechaza la duración inválida %s", (duracion) => {
    expect(
      esPlanValido({ duracion_dias: duracion }),
    ).toBe(false);
  });

  it("rechaza un socio sin plan", () => {
    expect(esPlanValido(null)).toBe(false);
  });
});

describe("Período del pago en Argentina", () => {
  it("obtiene el mes y año correspondientes", () => {
    const fecha = new Date("2026-12-15T15:00:00Z");

    expect(obtenerPeriodoPago(fecha)).toEqual({
      mes: 12,
      anio: 2026,
    });
  });

  it("conserva el mes argentino antes de medianoche", () => {
    const fecha = new Date("2026-12-01T02:59:59Z");

    expect(obtenerPeriodoPago(fecha)).toEqual({
      mes: 11,
      anio: 2026,
    });
  });

  it("cambia de mes a medianoche argentina", () => {
    const fecha = new Date("2026-12-01T03:00:00Z");

    expect(obtenerPeriodoPago(fecha)).toEqual({
      mes: 12,
      anio: 2026,
    });
  });

  it("conserva el año argentino antes de Año Nuevo", () => {
    const fecha = new Date("2027-01-01T02:59:59Z");

    expect(obtenerPeriodoPago(fecha)).toEqual({
      mes: 12,
      anio: 2026,
    });
  });

  it("cambia de año a medianoche argentina", () => {
    const fecha = new Date("2027-01-01T03:00:00Z");

    expect(obtenerPeriodoPago(fecha)).toEqual({
      mes: 1,
      anio: 2027,
    });
  });
});

describe("Respuesta del registro de pagos", () => {
  it("acepta una respuesta exitosa válida", () => {
    expect(
      esRespuestaPagoExitosa({
        success: true,
        nueva_fecha_vencimiento: "2027-01-22",
      }),
    ).toBe(true);
  });

  it("acepta una fecha válida de año bisiesto", () => {
    expect(
      esRespuestaPagoExitosa({
        success: true,
        nueva_fecha_vencimiento: "2028-02-29",
      }),
    ).toBe(true);
  });

  it.each([
    null,
    undefined,
    false,
    "success",
    {},
    { success: false },
    { success: true },
    {
      success: "true",
      nueva_fecha_vencimiento: "2027-01-22",
    },
    {
      success: true,
      nueva_fecha_vencimiento: null,
    },
    {
      success: true,
      nueva_fecha_vencimiento: "22/01/2027",
    },
    {
      success: true,
      nueva_fecha_vencimiento: "2027-02-30",
    },
    {
      success: true,
      nueva_fecha_vencimiento: "2027-02-29",
    },
    {
      success: true,
      nueva_fecha_vencimiento: "2027-13-01",
    },
  ])("rechaza la respuesta inválida %#", (respuesta) => {
    expect(
      esRespuestaPagoExitosa(respuesta),
    ).toBe(false);
  });
});
