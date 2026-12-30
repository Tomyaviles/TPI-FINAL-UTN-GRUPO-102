import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { BELGRANO, CAMILA, CENTRAL, crearBase, ejecutarVariasComo, JUAN, MARIA, type Usuario } from "./base";

// Prueba la validación de ingreso por DNI: función validar_ingreso() (RF-11, RF-12)

let db: PGlite;
beforeAll(async () => {
  db = await crearBase();
});

// DNI de socios del seed
const DNI = {
  juan: "30111222", // Central, al día
  maria: "31222333", // Central, al día
  lucas: "32333444", // venció hace 3 días
  valentina: "35666777", // suspendida
  pedro: "44555666", // sin plan ni cuota paga
  camila: "37888999", // Belgrano, al día
};

type Opciones = { sede?: string; antes?: string };

// Valida el DNI como ese usuario y devuelve el resultado junto con las
// asistencias que se registraron en esa misma operación.
// "antes" sirve para preparar un caso (por ejemplo, cambiar una fecha).
async function validar(usuario: Usuario, dni: string, opciones: Opciones = {}) {
  const sede = opciones.sede ? `'${opciones.sede}'` : "NULL";
  const consultas = [
    `SELECT validar_ingreso('${dni}', ${sede}) AS r`,
    // now() es la hora de inicio de la transacción: solo trae lo recién registrado
    "SELECT socio_id, sede_id FROM asistencias WHERE fecha_hora = now()",
  ];
  if (opciones.antes) consultas.unshift(opciones.antes);

  const resultados = await ejecutarVariasComo(db, usuario, consultas);
  const [validacion, asistencias] = resultados.slice(-2);
  return { ...(validacion.rows[0].r as object), asistencias: asistencias.rows } as {
    permitido: boolean;
    motivo: string | null;
    nombre?: string;
    asistencias: unknown[];
  };
}

const hoyEnArgentina = "(now() AT TIME ZONE 'America/Argentina/Buenos_Aires')::date";

describe("quién puede entrar (RN-19)", () => {
  it("un socio al día entra y queda registrada la asistencia en la sede de recepción", async () => {
    const r = await validar("recepcion", DNI.juan);
    expect(r.permitido).toBe(true);
    expect(r.nombre).toBe("Juan Pérez");
    expect(r.asistencias).toEqual([{ socio_id: JUAN, sede_id: CENTRAL }]);
  });

  it("el que vence hoy todavía puede entrar", async () => {
    const antes = `UPDATE socios SET fecha_vencimiento = ${hoyEnArgentina} WHERE id = '${MARIA}'`;
    const r = await validar("recepcion", DNI.maria, { antes });
    expect(r.permitido).toBe(true);
  });

  it("con la cuota vencida no entra y no se registra nada (RN-20)", async () => {
    const r = await validar("recepcion", DNI.lucas);
    expect(r.permitido).toBe(false);
    expect(r.motivo).toBe("La cuota está vencida.");
    expect(r.asistencias).toEqual([]);
  });

  it("un socio suspendido no entra", async () => {
    const r = await validar("recepcion", DNI.valentina);
    expect(r).toMatchObject({ permitido: false, motivo: "El socio está suspendido." });
  });

  it("sin ninguna cuota paga no entra", async () => {
    const r = await validar("recepcion", DNI.pedro);
    expect(r).toMatchObject({ permitido: false, motivo: "El socio no tiene ninguna cuota paga." });
  });

  it("si figura como vencido no entra aunque la fecha no haya pasado", async () => {
    const antes = `UPDATE socios SET estado_cuota = 'vencido' WHERE id = '${MARIA}'`;
    const r = await validar("recepcion", DNI.maria, { antes });
    expect(r).toMatchObject({ permitido: false, motivo: "La cuota figura como vencida." });
  });
    it("un socio con estado nulo no entra aunque tenga fecha vigente", async () => {
    const antes = `
      UPDATE socios
      SET estado_cuota = NULL,
          fecha_vencimiento = ${hoyEnArgentina} + 30
      WHERE id = '${MARIA}'
    `;

    const r = await validar("recepcion", DNI.maria, { antes });

    expect(r.permitido).toBe(false);
    expect(r.motivo).toBe("La cuota figura como vencida.");
    expect(r.asistencias).toEqual([]);
  });
  it("un DNI que no existe no entra", async () => {
    const r = await validar("recepcion", "99999999");
    expect(r).toMatchObject({ permitido: false, motivo: "No hay ningún socio con ese DNI." });
    expect(r.asistencias).toEqual([]);
  });
});

describe("ingreso en otra sede (RN-21)", () => {
  it("un socio de Belgrano entra en Central y la asistencia queda en Central", async () => {
    const r = await validar("recepcion", DNI.camila);
    expect(r.permitido).toBe(true);
    expect(r.asistencias).toEqual([{ socio_id: CAMILA, sede_id: CENTRAL }]);
  });

  it("recepción no puede registrar en otra sede aunque la mande", async () => {
    const r = await validar("recepcion", DNI.juan, { sede: BELGRANO });
    expect(r.asistencias).toEqual([{ socio_id: JUAN, sede_id: CENTRAL }]);
  });

  it("el admin registra en la sede que elige", async () => {
    const r = await validar("admin", DNI.juan, { sede: BELGRANO });
    expect(r.asistencias).toEqual([{ socio_id: JUAN, sede_id: BELGRANO }]);
  });

  it("el admin tiene que elegir una sede", async () => {
    await expect(validar("admin", DNI.juan)).rejects.toThrow(/Falta la sede/);
  });
});

describe("quién puede validar ingresos", () => {
  it.each<Usuario>(["profesor", "socio", "sinPerfil"])("%s no puede", async (usuario) => {
    await expect(validar(usuario, DNI.juan)).rejects.toThrow(/No tenés permiso/);
  });

  it("sin iniciar sesión no se puede llamar", async () => {
    await expect(validar("anonimo", DNI.juan)).rejects.toThrow(/permission denied/);
  });
});
