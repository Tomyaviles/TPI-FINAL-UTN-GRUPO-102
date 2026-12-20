import { beforeEach, describe, expect, it, vi } from "vitest";
import { actualizarSocio, crearSocio } from "@/app/socios/actions";
import { BELGRANO, CENTRAL } from "./base";

// Prueba las validaciones del formulario de socios (src/app/socios/actions.ts).
// Supabase y Next se reemplazan por versiones falsas: acá interesa saber
// qué datos llegan a guardarse y qué mensaje ve el usuario.

const falso = vi.hoisted(() => ({
  rol: "admin",
  errorAlGuardar: null as { code: string; message: string } | null,
  guardar: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({ requerirRol: async () => ({ rol: falso.rol }) }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
// El redirect real también corta la función tirando un error
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(decodeURIComponent(url));
  },
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    from: () => ({
      insert: async (datos: unknown) => {
        falso.guardar(datos);
        return { error: falso.errorAlGuardar };
      },
      update: (datos: unknown) => ({
        eq: () => ({
          select: async () => {
            falso.guardar(datos);
            return { data: [{ id: "1" }], error: null };
          },
        }),
      }),
    }),
  }),
}));

// Formulario válido; cada test cambia solo el campo que le interesa
function formulario(cambios: Record<string, string> = {}) {
  const datos = { nombre: "Ana", apellido: "Prueba", dni: "40123456", estado_cuota: "al_dia", ...cambios };
  const form = new FormData();
  for (const [campo, valor] of Object.entries(datos)) form.set(campo, valor);
  return form;
}

const DATOS_INVALIDOS = "Los datos del socio no son válidos.";
const SOCIO_ID = "c0000000-0000-4000-8000-000000000001";

beforeEach(() => {
  falso.rol = "admin";
  falso.errorAlGuardar = null;
  falso.guardar.mockClear();
});

describe("alta de socios", () => {
  it("guarda un socio con datos válidos", async () => {
    await expect(crearSocio(formulario())).rejects.toThrow("registrado correctamente");
    expect(falso.guardar).toHaveBeenCalledOnce();
    expect(falso.guardar.mock.calls[0][0]).toMatchObject({ dni: "40123456", email: null });
  });

  it.each([
    ["DNI con letras (RN-08)", { dni: "40ABC456" }],
    ["DNI corto (RN-08)", { dni: "123456" }],
    ["nombre de una letra (RN-09)", { nombre: "A" }],
    ["email sin arroba (RN-09)", { email: "ana.mail.com" }],
    ["fecha que no existe", { fecha_vencimiento: "2026-02-30" }],
    ["estado desconocido (RN-13)", { estado_cuota: "becado" }],
  ])("rechaza %s", async (_caso, cambios) => {
    await expect(crearSocio(formulario(cambios))).rejects.toThrow(DATOS_INVALIDOS);
    expect(falso.guardar).not.toHaveBeenCalled();
  });

  it("avisa si el DNI ya existe (RN-08)", async () => {
    falso.errorAlGuardar = { code: "23505", message: "duplicate key" };
    await expect(crearSocio(formulario())).rejects.toThrow("Ya existe un socio registrado con ese DNI.");
  });
});

// it.fails = el test describe lo que DEBERÍA pasar y hoy no pasa.
// Cuando se corrija el código va a avisar, y ahí se cambia por un it común.
describe("fallas conocidas, sin corregir", () => {
  it.fails.each([CENTRAL, BELGRANO])("se puede elegir la sede del seed %s", async (sede) => {
    await expect(crearSocio(formulario({ sede_id: sede }))).rejects.toThrow("registrado correctamente");
  });

  it.fails("recepción no puede suspender desde el formulario de edición (RN-12)", async () => {
    falso.rol = "recepcion";
    const form = formulario({ id: SOCIO_ID, estado_cuota: "suspendido" });
    await actualizarSocio(form).catch(() => {});
    expect(falso.guardar).not.toHaveBeenCalledWith(expect.objectContaining({ estado_cuota: "suspendido" }));
  });
});
