import { describe, expect, it } from "vitest";
import { paginaInicio, seccionesDelRol } from "@/lib/permisos";
import type { Rol } from "@/types/database";

// Prueba qué secciones ve cada rol (src/lib/permisos.ts, RF-02)

function links(rol: Rol | null) {
  return seccionesDelRol(rol).map((s) => s.href);
}

describe("menú según el rol", () => {
  it("el admin ve todas las secciones", () => {
    expect(links("admin")).toEqual([
      "/dashboard", "/socios", "/sedes", "/planes", "/cobros", "/ingreso", "/usuarios",
    ]);
  });
  it("recepción ve solo socios, cobros e ingreso", () => {
    expect(links("recepcion")).toEqual(["/socios", "/cobros", "/ingreso"]);
  });
  it("el socio ve solo ingreso", () => {
    expect(links("socio")).toEqual(["/ingreso"]);
  });
  it("sin rol no ve nada", () => {
    expect(links(null)).toEqual([]);
  });
  it("después del login cada rol va a su página", () => {
    expect(paginaInicio("admin")).toBe("/dashboard");
    expect(paginaInicio("recepcion")).toBe("/socios");
    expect(paginaInicio("profesor")).toBe("/inicio");
    expect(paginaInicio(null)).toBe("/inicio");
  });
});
