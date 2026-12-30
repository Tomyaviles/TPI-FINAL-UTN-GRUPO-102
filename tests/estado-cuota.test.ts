
import { describe, expect, it } from "vitest";

import {
  obtenerEstadoCuota,
  esMoroso,
  hoyComoTexto,
  ETIQUETAS_ESTADO_CUOTA,
  type DatosEstadoCuota,
} from "@/lib/estado-cuota";

const HOY = "2026-12-22";

const socio: DatosEstadoCuota = {
  estado_cuota: "al_dia",
  fecha_vencimiento: "2027-01-10",
};

describe("Estado efectivo de la cuota (RN-13 y RN-14)", () => {
  it("identifica una cuota vigente", () => {
    expect(obtenerEstadoCuota(socio, HOY)).toBe("al_dia");
    expect(esMoroso(socio, HOY)).toBe(false);
  });

  it("identifica una cuota que vence hoy", () => {
    const datos = {
      ...socio,
      fecha_vencimiento: HOY,
    };

    expect(obtenerEstadoCuota(datos, HOY)).toBe("vence_hoy");
    expect(esMoroso(datos, HOY)).toBe(false);
  });

  it("detecta una cuota vencida aunque figure al_dia", () => {
    const datos = {
      ...socio,
      fecha_vencimiento: "2026-12-21",
    };

    expect(obtenerEstadoCuota(datos, HOY)).toBe("vencido");
    expect(esMoroso(datos, HOY)).toBe(true);
  });

  it("respeta el estado vencido aunque la fecha sea futura", () => {
    const datos = {
      ...socio,
      estado_cuota: "vencido",
    };

    expect(obtenerEstadoCuota(datos, HOY)).toBe("vencido");
    expect(esMoroso(datos, HOY)).toBe(true);
  });
    it.each([null, "invalido"])(
    "considera moroso un estado administrativo no válido: %s",
    (estado) => {
      const datos = {
        ...socio,
        estado_cuota: estado,
      };

      expect(obtenerEstadoCuota(datos, HOY)).toBe("vencido");
      expect(esMoroso(datos, HOY)).toBe(true);
    },
  );
  it("identifica a un socio suspendido", () => {
    const datos = {
      ...socio,
      estado_cuota: "suspendido",
    };

    expect(obtenerEstadoCuota(datos, HOY)).toBe("suspendido");
    expect(esMoroso(datos, HOY)).toBe(true);
  });

  it("identifica la ausencia de fecha de vencimiento", () => {
    const datos = {
      ...socio,
      fecha_vencimiento: null,
    };

    expect(obtenerEstadoCuota(datos, HOY)).toBe("sin_vencimiento");
    expect(esMoroso(datos, HOY)).toBe(true);
  });

  it("prioriza la suspensión sobre el vencimiento", () => {
    const datos = {
      estado_cuota: "suspendido",
      fecha_vencimiento: "2026-10-16",
    };

    expect(obtenerEstadoCuota(datos, HOY)).toBe("suspendido");
    expect(esMoroso(datos, HOY)).toBe(true);
  });

  it("no modifica los datos originales del socio", () => {
    const datos = Object.freeze({
      estado_cuota: "al_dia",
      fecha_vencimiento: "2026-10-16",
    });

    expect(obtenerEstadoCuota(datos, HOY)).toBe("vencido");
    expect(datos.estado_cuota).toBe("al_dia");
  });

  it("proporciona etiquetas legibles para la interfaz", () => {
    expect(ETIQUETAS_ESTADO_CUOTA).toEqual({
      al_dia: "Al día",
      vence_hoy: "Vence hoy",
      vencido: "Vencido",
      suspendido: "Suspendido",
      sin_vencimiento: "Sin fecha de vencimiento",
    });
  });

  it("utiliza la zona horaria de Argentina", () => {
    const fecha = new Date("2026-12-23T01:30:00Z");

    expect(hoyComoTexto(fecha)).toBe("2026-12-22");
  });
});
