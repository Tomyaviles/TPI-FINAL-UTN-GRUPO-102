import { describe, expect, it } from "vitest";
import {
  calcularMorosos,
  contarActivos,
  esMoroso,
  filtrarPorSede,
  inicioDelMes,
  sumarRecaudacion,
  type SocioResumen,
} from "@/lib/metricas";

// Prueba los cálculos del dashboard (src/lib/metricas.ts)

const HOY = "2026-12-20";

const alDia: SocioResumen = {
  id: "1", sede_id: "central", plan_id: "mensual", estado_cuota: "al_dia", fecha_vencimiento: "2027-01-10",
};
const vencido: SocioResumen = { ...alDia, id: "2", fecha_vencimiento: "2026-12-01" };
const suspendido: SocioResumen = { ...alDia, id: "3", sede_id: "belgrano", estado_cuota: "suspendido" };
const sinPlan: SocioResumen = { ...alDia, id: "4", plan_id: null, fecha_vencimiento: null };

const socios = [alDia, vencido, suspendido, sinPlan];
const planes = [{ id: "mensual", precio: 35000 }];

describe("quién es moroso (RN-14)", () => {
  it("un socio con la cuota vigente no es moroso", () => {
    expect(esMoroso(alDia, HOY)).toBe(false);
  });
  it("el que vence hoy todavía no es moroso", () => {
    expect(esMoroso({ ...alDia, fecha_vencimiento: HOY }, HOY)).toBe(false);
  });
  it("el que venció ayer es moroso aunque figure al_dia", () => {
    expect(esMoroso({ ...alDia, fecha_vencimiento: "2026-12-19" }, HOY)).toBe(true);
  });
  it("sin fecha de vencimiento es moroso", () => {
    expect(esMoroso(sinPlan, HOY)).toBe(true);
  });
  it("un suspendido es moroso aunque la fecha no haya pasado", () => {
    expect(esMoroso(suspendido, HOY)).toBe(true);
  });
});

describe("indicadores del dashboard", () => {
  it("cuenta como activos solo a los que no son morosos (RN-23)", () => {
    expect(contarActivos(socios, HOY)).toBe(1);
  });
  it("la deuda es una cuota por moroso y sin plan suma 0 (RN-25)", () => {
    expect(calcularMorosos(socios, planes, HOY)).toEqual({ cantidad: 3, monto: 70000 });
  });
  it("sin sede elegida devuelve todos los socios", () => {
    expect(filtrarPorSede(socios, null)).toHaveLength(4);
  });
  it("con una sede elegida deja solo los de esa sede", () => {
    expect(filtrarPorSede(socios, "belgrano")).toEqual([suspendido]);
  });
  it("la recaudación suma solo los pagos de los socios filtrados (RN-24)", () => {
    const pagos = [
      { socio_id: "1", monto: 35000 },
      { socio_id: "3", monto: 20000 },
    ];
    expect(sumarRecaudacion(pagos, socios)).toBe(55000);
    expect(sumarRecaudacion(pagos, filtrarPorSede(socios, "central"))).toBe(35000);
  });
  it("el mes empieza el día 1 (RN-24)", () => {
    const inicio = new Date(inicioDelMes(new Date(2026, 11, 20)));
    expect(inicio.getDate()).toBe(1);
    expect(inicio.getMonth()).toBe(11);
  });
});
