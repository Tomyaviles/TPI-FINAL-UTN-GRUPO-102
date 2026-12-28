
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";

import {
  crearBase,
  ejecutarComo,
  CENTRAL,
  BELGRANO,
  JUAN,
} from "./base";

let db: PGlite;

const HOY = `
  (CURRENT_TIMESTAMP AT TIME ZONE
  'America/Argentina/Buenos_Aires')::date
`;

const PLAN = "(SELECT id FROM planes ORDER BY id LIMIT 1)";

beforeAll(async () => {
  db = await crearBase();

  // Datos controlados, independientes del seed original.
  await db.exec(`
    INSERT INTO socios (
      nombre,
      apellido,
      dni,
      sede_id,
      plan_id,
      fecha_vencimiento,
      estado_cuota
    )
    VALUES
      ('Prueba', 'Vencido por fecha', '99000001',
       '${CENTRAL}', ${PLAN}, ${HOY} - 10, 'al_dia'),

      ('Prueba', 'Vence hoy', '99000002',
       '${CENTRAL}', ${PLAN}, ${HOY}, 'al_dia'),

      ('Prueba', 'Vigente', '99000003',
       '${CENTRAL}', ${PLAN}, ${HOY} + 10, 'al_dia'),

      ('Prueba', 'Vencido administrativo', '99000004',
       '${CENTRAL}', ${PLAN}, ${HOY} + 10, 'vencido'),

      ('Prueba', 'Suspendido', '99000005',
       '${CENTRAL}', ${PLAN}, ${HOY} + 10, 'suspendido'),

      ('Prueba', 'Sin vencimiento', '99000006',
       '${CENTRAL}', ${PLAN}, NULL, 'al_dia'),

      ('Prueba', 'Sin plan', '99000007',
       '${CENTRAL}', NULL, ${HOY} - 5, 'vencido'),

      ('Prueba', 'Sin sede', '99000008',
       NULL, ${PLAN}, ${HOY} - 5, 'vencido'),

      ('Prueba', 'Otra sede', '99000009',
       '${BELGRANO}', ${PLAN}, ${HOY} - 5, 'vencido'),

             ('Prueba', 'Suspendido sin fecha', '99000010',
        '${CENTRAL}', ${PLAN}, NULL, 'suspendido'),

       ('Prueba', 'Estado nulo', '99000011',
        '${CENTRAL}', ${PLAN}, ${HOY} + 10, NULL);
  `);
}, 30000);

afterAll(async () => {
  if (db) await db.close();
});

async function consultarMoroso(dni: string) {
  const resultado = await ejecutarComo(
    db,
    "admin",
    `SELECT *
     FROM public.v_socios_morosos
     WHERE dni = '${dni}'`,
  );

  return resultado.rows[0];
}

describe("Vista de morosidad - RN-14 y RN-25", () => {
  it("incluye socios vencidos por fecha aunque figuren al día", async () => {
    const socio = await consultarMoroso("99000001");

    expect(socio).toBeDefined();
    expect(socio?.dias_atraso).toBe(10);
  });

  it("no considera moroso al socio que vence hoy", async () => {
    const socio = await consultarMoroso("99000002");

    expect(socio).toBeUndefined();
  });

  it("excluye socios vigentes", async () => {
    const socio = await consultarMoroso("99000003");

    expect(socio).toBeUndefined();
  });

  it("incluye estados vencidos con fecha futura", async () => {
    const socio = await consultarMoroso("99000004");

    expect(socio).toBeDefined();
    expect(socio?.dias_atraso).toBe(0);
  });

  it("incluye suspendidos con fecha futura", async () => {
    const socio = await consultarMoroso("99000005");

    expect(socio).toBeDefined();
    expect(socio?.estado_cuota).toBe("suspendido");
    expect(socio?.dias_atraso).toBe(0);
  });

  it("incluye socios sin fecha de vencimiento", async () => {
    const socio = await consultarMoroso("99000006");

    expect(socio).toBeDefined();
    expect(socio?.dias_atraso).toBeNull();
  });

  it("incluye morosos sin plan asignado", async () => {
    const socio = await consultarMoroso("99000007");

    expect(socio).toBeDefined();
    expect(socio?.plan_nombre).toBeNull();
    expect(socio?.plan_precio).toBeNull();
    expect(socio?.dias_atraso).toBe(5);
  });

  it("incluye morosos sin sede para el administrador", async () => {
    const socio = await consultarMoroso("99000008");

    expect(socio).toBeDefined();
    expect(socio?.sede_nombre).toBeNull();
  });

  it("incluye suspendidos sin fecha de vencimiento", async () => {
    const socio = await consultarMoroso("99000010");

    expect(socio).toBeDefined();
    expect(socio?.dias_atraso).toBeNull();
  });
    it("incluye socios con estado nulo aunque tengan fecha vigente", async () => {
    const socio = await consultarMoroso("99000011");

    expect(socio).toBeDefined();
    expect(socio?.estado_cuota).toBeNull();
    expect(socio?.dias_atraso).toBe(0);
  });
  it("nunca devuelve días de atraso negativos", async () => {
    const resultado = await ejecutarComo(
      db,
      "admin",
      `SELECT socio_id
       FROM public.v_socios_morosos
       WHERE dias_atraso < 0`,
    );

    expect(resultado.rows).toHaveLength(0);
  });

  it("utiliza la fecha argentina para calcular el atraso", async () => {
    const resultado = await ejecutarComo(
      db,
      "admin",
      `SELECT socio_id
       FROM public.v_socios_morosos
       WHERE fecha_vencimiento IS NOT NULL
         AND dias_atraso IS DISTINCT FROM
             GREATEST(${HOY} - fecha_vencimiento, 0)`,
    );

    expect(resultado.rows).toHaveLength(0);
  });

  it("no modifica el estado administrativo del socio", async () => {
    await consultarMoroso("99000001");

    const resultado = await ejecutarComo(
      db,
      "admin",
      `SELECT estado_cuota
       FROM public.socios
       WHERE dni = '99000001'`,
    );

    expect(resultado.rows[0]?.estado_cuota).toBe("al_dia");
  });
});

describe("Seguridad RLS de la vista de morosos", () => {
  it("permite al administrador consultar todas las sedes", async () => {
    const resultado = await ejecutarComo(
      db,
      "admin",
      `SELECT dni
       FROM public.v_socios_morosos
       WHERE dni IN ('99000001', '99000009')`,
    );

    expect(resultado.rows).toHaveLength(2);
  });

  it("permite a recepción consultar morosos de su sede", async () => {
    const resultado = await ejecutarComo(
      db,
      "recepcion",
      `SELECT dni
       FROM public.v_socios_morosos
       WHERE dni = '99000001'`,
    );

    expect(resultado.rows).toHaveLength(1);
  });

  it("impide a recepción consultar morosos de otra sede", async () => {
    const resultado = await ejecutarComo(
      db,
      "recepcion",
      `SELECT dni
       FROM public.v_socios_morosos
       WHERE dni = '99000009'`,
    );

    expect(resultado.rows).toHaveLength(0);
  });

  it("impide a recepción consultar socios sin sede", async () => {
    const resultado = await ejecutarComo(
      db,
      "recepcion",
      `SELECT dni
       FROM public.v_socios_morosos
       WHERE dni = '99000008'`,
    );

    expect(resultado.rows).toHaveLength(0);
  });

  it("impide al profesor consultar morosos de otra sede", async () => {
    const resultado = await ejecutarComo(
      db,
      "profesor",
      `SELECT dni
       FROM public.v_socios_morosos
       WHERE dni = '99000009'`,
    );

    expect(resultado.rows).toHaveLength(0);
  });

  it("impide al socio consultar datos de otros socios", async () => {
    const resultado = await ejecutarComo(
      db,
      "socio",
      `SELECT socio_id
       FROM public.v_socios_morosos
       WHERE socio_id <> '${JUAN}'`,
    );

    expect(resultado.rows).toHaveLength(0);
  });

  it("impide consultar morosos a usuarios sin perfil", async () => {
    const resultado = await ejecutarComo(
      db,
      "sinPerfil",
      "SELECT socio_id FROM public.v_socios_morosos",
    );

    expect(resultado.rows).toHaveLength(0);
  });

  it("impide consultar morosos a usuarios anónimos", async () => {
    const resultado = await ejecutarComo(
      db,
      "anonimo",
      "SELECT socio_id FROM public.v_socios_morosos",
    );

    expect(resultado.rows).toHaveLength(0);
  });
});
