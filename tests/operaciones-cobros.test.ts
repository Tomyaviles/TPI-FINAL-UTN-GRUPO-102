
import { beforeEach, describe, expect, it } from "vitest";

import {
  crearOperacionCobro,
  sePuedeDescartar,
  esOperacionCobroValida,
  guardarOperacionPendiente,
  recuperarOperacionPendiente,
  eliminarOperacionPendiente,
  type OperacionCobro,
} from "../src/lib/operaciones-cobros";

const USUARIO = "aaaaaaaa-0000-4000-8000-000000000001";
const OTRO_USUARIO = "aaaaaaaa-0000-4000-8000-000000000002";
const SOCIO = "bbbbbbbb-0000-4000-8000-000000000001";

const OPERACION: OperacionCobro = Object.freeze({
  operacionId: "cccccccc-0000-4000-8000-000000000001",
  socioId: SOCIO,
  monto: 25000,
  metodoPago: "efectivo",
  mes: 12,
  anio: 2026,
});

const CLAVE = `gimnasio:cobros:pendiente:v1:${USUARIO}`;

class AlmacenamientoPrueba implements Storage {
  private datos = new Map<string, string>();

  get length(): number {
    return this.datos.size;
  }

  clear(): void {
    this.datos.clear();
  }

  getItem(key: string): string | null {
    return this.datos.get(key) ?? null;
  }

  key(index: number): string | null {
    return [...this.datos.keys()][index] ?? null;
  }

  removeItem(key: string): void {
    this.datos.delete(key);
  }

  setItem(key: string, value: string): void {
    this.datos.set(key, value);
  }
}

let almacenamiento: Storage;

beforeEach(() => {
  almacenamiento = new AlmacenamientoPrueba();
});

describe("Creación de operaciones de cobro", () => {
  it("genera una operación válida", () => {
    const operacion = crearOperacionCobro(
      SOCIO,
      25000,
      "efectivo",
    );

    expect(esOperacionCobroValida(operacion)).toBe(true);
  });

  it("genera identificadores diferentes", () => {
    const primera = crearOperacionCobro(
      SOCIO, 25000, "efectivo",
    );

    const segunda = crearOperacionCobro(
      SOCIO, 25000, "efectivo",
    );

    expect(primera.operacionId).not.toBe(segunda.operacionId);
  });

  it("crea una operación inmutable", () => {
    const operacion = crearOperacionCobro(
      SOCIO, 25000, "efectivo",
    );

    expect(Object.isFrozen(operacion)).toBe(true);
  });

  it("respeta el período argentino al cambiar de mes", () => {
    const operacion = crearOperacionCobro(
      SOCIO,
      25000,
      "efectivo",
      new Date("2027-01-01T02:30:00Z"),
    );

    expect(operacion.mes).toBe(12);
    expect(operacion.anio).toBe(2026);
  });

  it("rechaza un importe inválido", () => {
    expect(() =>
      crearOperacionCobro(SOCIO, -100, "efectivo"),
    ).toThrow();
  });

  it("rechaza un identificador de socio inválido", () => {
    expect(() =>
      crearOperacionCobro("incorrecto", 25000, "efectivo"),
    ).toThrow();
  });
});

describe("Validación de operaciones", () => {
  it("acepta una operación completa", () => {
    expect(esOperacionCobroValida(OPERACION)).toBe(true);
  });

  it.each([
    ["operación nula", null],
    ["objeto vacío", {}],
    ["UUID inválido", {
      ...OPERACION, operacionId: "incorrecto",
    }],
    ["socio inválido", {
      ...OPERACION, socioId: null,
    }],
    ["monto cero", {
      ...OPERACION, monto: 0,
    }],
    ["monto negativo", {
      ...OPERACION, monto: -100,
    }],
    ["tres decimales", {
      ...OPERACION, monto: 100.123,
    }],
    ["método inválido", {
      ...OPERACION, metodoPago: "otro",
    }],
    ["mes cero", {
      ...OPERACION, mes: 0,
    }],
    ["mes trece", {
      ...OPERACION, mes: 13,
    }],
    ["mes decimal", {
      ...OPERACION, mes: 1.5,
    }],
    ["año inválido", {
      ...OPERACION, anio: 0,
    }],
  ])("rechaza %s", (_, valor) => {
    expect(esOperacionCobroValida(valor)).toBe(false);
  });
});

describe("Persistencia de operaciones pendientes", () => {
  it("devuelve null cuando no existe una operación", () => {
    expect(
      recuperarOperacionPendiente(almacenamiento, USUARIO),
    ).toBeNull();
  });

  it("guarda y recupera todos los datos originales", () => {
    guardarOperacionPendiente(
      almacenamiento, USUARIO, OPERACION,
    );

    expect(
      recuperarOperacionPendiente(almacenamiento, USUARIO),
    ).toEqual(OPERACION);
  });

  it("recupera una operación inmutable", () => {
    guardarOperacionPendiente(
      almacenamiento, USUARIO, OPERACION,
    );

    const recuperada = recuperarOperacionPendiente(
      almacenamiento, USUARIO,
    );

    expect(recuperada).not.toBeNull();
    expect(Object.isFrozen(recuperada)).toBe(true);
  });

  it("permite guardar nuevamente la misma operación", () => {
    guardarOperacionPendiente(
      almacenamiento, USUARIO, OPERACION,
    );

    guardarOperacionPendiente(
      almacenamiento, USUARIO, OPERACION,
    );

    expect(almacenamiento.length).toBe(1);
  });

  it("impide sobrescribir una operación pendiente", () => {
    guardarOperacionPendiente(
      almacenamiento, USUARIO, OPERACION,
    );

    const nueva = crearOperacionCobro(
      SOCIO, 35000, "transferencia",
    );

    expect(() =>
      guardarOperacionPendiente(
        almacenamiento, USUARIO, nueva,
      ),
    ).toThrow(/otra operación pendiente/i);

    expect(
      recuperarOperacionPendiente(almacenamiento, USUARIO),
    ).toEqual(OPERACION);
  });

  it("impide modificar el importe de la misma operación", () => {
    guardarOperacionPendiente(
      almacenamiento, USUARIO, OPERACION,
    );

    expect(() =>
      guardarOperacionPendiente(
        almacenamiento,
        USUARIO,
        { ...OPERACION, monto: 35000 },
      ),
    ).toThrow();
  });

  it("impide modificar el período original", () => {
    guardarOperacionPendiente(
      almacenamiento, USUARIO, OPERACION,
    );

    expect(() =>
      guardarOperacionPendiente(
        almacenamiento,
        USUARIO,
        { ...OPERACION, mes: 1, anio: 2027 },
      ),
    ).toThrow();
  });

  it("aísla las operaciones de diferentes usuarios", () => {
    guardarOperacionPendiente(
      almacenamiento, USUARIO, OPERACION,
    );

    expect(
      recuperarOperacionPendiente(
        almacenamiento, OTRO_USUARIO,
      ),
    ).toBeNull();
  });

  it("permite operaciones independientes por usuario", () => {
    guardarOperacionPendiente(
      almacenamiento, USUARIO, OPERACION,
    );

    const otra = crearOperacionCobro(
      SOCIO, 35000, "mercadopago",
    );

    guardarOperacionPendiente(
      almacenamiento, OTRO_USUARIO, otra,
    );

    expect(
      recuperarOperacionPendiente(
        almacenamiento, OTRO_USUARIO,
      ),
    ).toEqual(otra);

    expect(
      recuperarOperacionPendiente(almacenamiento, USUARIO),
    ).toEqual(OPERACION);
  });

  it("rechaza JSON corrupto sin eliminarlo", () => {
    almacenamiento.setItem(CLAVE, "{incorrecto");

    expect(() =>
      recuperarOperacionPendiente(almacenamiento, USUARIO),
    ).toThrow();

    expect(almacenamiento.getItem(CLAVE)).toBe("{incorrecto");
  });

  it("rechaza datos almacenados inválidos", () => {
    almacenamiento.setItem(CLAVE, JSON.stringify({
      ...OPERACION, monto: -100,
    }));

    expect(() =>
      recuperarOperacionPendiente(almacenamiento, USUARIO),
    ).toThrow();
  });

  it("rechaza identificadores de usuario inválidos", () => {
    expect(() =>
      recuperarOperacionPendiente(
        almacenamiento, "incorrecto",
      ),
    ).toThrow();
  });
});

describe("Eliminación de operaciones pendientes", () => {
  it("elimina la operación correspondiente", () => {
    guardarOperacionPendiente(
      almacenamiento, USUARIO, OPERACION,
    );

    eliminarOperacionPendiente(
      almacenamiento, USUARIO, OPERACION.operacionId,
    );

    expect(
      recuperarOperacionPendiente(almacenamiento, USUARIO),
    ).toBeNull();
  });

  it("impide eliminar una operación diferente", () => {
    guardarOperacionPendiente(
      almacenamiento, USUARIO, OPERACION,
    );

    const otra = crearOperacionCobro(
      SOCIO, 25000, "efectivo",
    );

    expect(() =>
      eliminarOperacionPendiente(
        almacenamiento, USUARIO, otra.operacionId,
      ),
    ).toThrow();

    expect(
      recuperarOperacionPendiente(almacenamiento, USUARIO),
    ).toEqual(OPERACION);
  });

  it("permite eliminar cuando no existe una operación", () => {
    expect(() =>
      eliminarOperacionPendiente(
        almacenamiento, USUARIO, OPERACION.operacionId,
      ),
    ).not.toThrow();
  });

  it("rechaza identificadores de operación inválidos", () => {
    expect(() =>
      eliminarOperacionPendiente(
        almacenamiento, USUARIO, "incorrecto",
      ),
    ).toThrow();
  });
});

describe("descartar un pago rechazado", () => {
  it("se descarta si la base lo rechazó en el primer envío", () => {
    expect(sePuedeDescartar("22023", false)).toBe(true);
  });
  it("no se descarta en un reintento: el primero pudo cobrarse", () => {
    expect(sePuedeDescartar("22023", true)).toBe(false);
  });
  it.each(["", undefined, "57014"])("no se descarta con un error dudoso (%s)", (codigo) => {
    expect(sePuedeDescartar(codigo, false)).toBe(false);
  });
});
