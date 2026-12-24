
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";

import {
  crearBase,
  ejecutarComo,
  CENTRAL,
  BELGRANO,
  type Usuario,
} from "./base";

let db: PGlite;

const HOY = `
  (CURRENT_TIMESTAMP AT TIME ZONE
  'America/Argentina/Buenos_Aires')::date
`;

const PLAN = "eeeeeeee-0000-4000-8000-000000000001";
const PLAN_INVALIDO = "eeeeeeee-0000-4000-8000-000000000002";

const SOCIOS = {
  vigente: "dddddddd-0000-4000-8000-000000000001",
  vencido: "dddddddd-0000-4000-8000-000000000002",
  venceHoy: "dddddddd-0000-4000-8000-000000000003",
  sinFecha: "dddddddd-0000-4000-8000-000000000004",
  sinPlan: "dddddddd-0000-4000-8000-000000000005",
  planInvalido: "dddddddd-0000-4000-8000-000000000006",
  otraSede: "dddddddd-0000-4000-8000-000000000007",
  suspendido: "dddddddd-0000-4000-8000-000000000008",
};

beforeAll(async () => {
  db = await crearBase();

  await db.exec(`
    INSERT INTO planes (id, nombre, precio, duracion_dias)
    VALUES
      ('${PLAN}', 'Plan de prueba', 25000, 30),
      ('${PLAN_INVALIDO}', 'Plan inválido de prueba', 25000, 0);

    INSERT INTO socios (
      id, nombre, apellido, dni, sede_id,
      plan_id, fecha_vencimiento, estado_cuota
    )
    VALUES
      ('${SOCIOS.vigente}', 'Prueba', 'Vigente',
       '99100001', '${CENTRAL}', '${PLAN}',
       ${HOY} + 10, 'al_dia'),

      ('${SOCIOS.vencido}', 'Prueba', 'Vencido',
       '99100002', '${CENTRAL}', '${PLAN}',
       ${HOY} - 10, 'vencido'),

      ('${SOCIOS.venceHoy}', 'Prueba', 'Vence hoy',
       '99100003', '${CENTRAL}', '${PLAN}',
       ${HOY}, 'al_dia'),

      ('${SOCIOS.sinFecha}', 'Prueba', 'Sin fecha',
       '99100004', '${CENTRAL}', '${PLAN}',
       NULL, 'al_dia'),

      ('${SOCIOS.sinPlan}', 'Prueba', 'Sin plan',
       '99100005', '${CENTRAL}', NULL,
       ${HOY} - 10, 'vencido'),

      ('${SOCIOS.planInvalido}', 'Prueba', 'Plan inválido',
       '99100006', '${CENTRAL}', '${PLAN_INVALIDO}',
       ${HOY} - 10, 'vencido'),

      ('${SOCIOS.otraSede}', 'Prueba', 'Otra sede',
       '99100007', '${BELGRANO}', '${PLAN}',
       ${HOY} - 10, 'vencido'),

      ('${SOCIOS.suspendido}', 'Prueba', 'Suspendido',
       '99100008', '${CENTRAL}', '${PLAN}',
       ${HOY} - 10, 'suspendido');
  `);
}, 30000);

afterAll(async () => {
  if (db) await db.close();
});

async function verificarVencimiento(
  socioId: string,
  diasEsperados: number,
) {
  const resultado = await ejecutarComo(
    db,
    "admin",
    `SELECT
       public.calcular_nuevo_vencimiento('${socioId}')
       = (${HOY} + ${diasEsperados}) AS correcto`,
  );

  expect(resultado.rows[0]?.correcto).toBe(true);
}

function sqlPago(
  socioId: string,
  monto = "25000",
  metodo = "'efectivo'",
  mes = "12",
  anio = "2026",
) {
  return `
    SELECT public.registrar_pago(
      '${socioId}'::uuid,
      ${monto}::numeric,
      ${metodo}::varchar,
      ${mes}::int,
      ${anio}::int
    ) AS resultado
  `;
}

async function cobrar(
  usuario: Usuario,
  socioId: string,
) {
  return ejecutarComo(db, usuario, sqlPago(socioId));
}

describe("Cálculo del vencimiento", () => {
  it("conserva los días disponibles de una cuota vigente", async () => {
    await verificarVencimiento(SOCIOS.vigente, 40);
  });

  it("renueva una cuota vencida desde hoy", async () => {
    await verificarVencimiento(SOCIOS.vencido, 30);
  });

  it("renueva correctamente una cuota que vence hoy", async () => {
    await verificarVencimiento(SOCIOS.venceHoy, 30);
  });

  it("calcula desde hoy cuando no existe fecha previa", async () => {
    await verificarVencimiento(SOCIOS.sinFecha, 30);
  });

  it("rechaza socios sin plan", async () => {
    await expect(
      verificarVencimiento(SOCIOS.sinPlan, 30),
    ).rejects.toThrow(/duración válida/i);
  });

  it("rechaza planes con duración inválida", async () => {
    await expect(
      verificarVencimiento(SOCIOS.planInvalido, 30),
    ).rejects.toThrow(/duración válida/i);
  });
});

describe("Registro de pagos", () => {
  it("permite cobrar al administrador", async () => {
    const resultado = await cobrar("admin", SOCIOS.vencido);

    expect(resultado.rows[0]?.resultado).toMatchObject({
      success: true,
    });
  });

  it("permite cobrar a recepción en su sede", async () => {
    const resultado = await cobrar(
      "recepcion",
      SOCIOS.vencido,
    );

    expect(resultado.rows[0]?.resultado).toMatchObject({
      success: true,
    });
  });

  it("permite registrar un importe con dos decimales", async () => {
    const resultado = await ejecutarComo(
      db,
      "admin",
      sqlPago(SOCIOS.vencido, "25000.50"),
    );

    expect(resultado.rows[0]?.resultado).toMatchObject({
      success: true,
    });
  });

  it("registra el pago y actualiza la membresía", async () => {
    await db.exec("BEGIN");

    try {
      await db.exec(`
        SELECT set_config(
          'test.usuario',
          'a0000000-0000-4000-8000-000000000001',
          true
        );

        SET LOCAL ROLE authenticated;
      `);

      await db.query(sqlPago(SOCIOS.vencido));

      const socio = await db.query(`
        SELECT
          estado_cuota,
          fecha_vencimiento = (${HOY} + 30) AS fecha_correcta
        FROM socios
        WHERE id = '${SOCIOS.vencido}'
      `);

      expect(socio.rows[0]).toMatchObject({
        estado_cuota: "al_dia",
        fecha_correcta: true,
      });

      const pagos = await db.query(`
        SELECT
          monto = 25000 AS monto_correcto,
          metodo_pago,
          periodo_mes,
          periodo_anio
        FROM pagos
        WHERE socio_id = '${SOCIOS.vencido}'
      `);

      expect(pagos.rows).toHaveLength(1);

      expect(pagos.rows[0]).toMatchObject({
        monto_correcto: true,
        metodo_pago: "efectivo",
        periodo_mes: 12,
        periodo_anio: 2026,
      });
    } finally {
      await db.exec("ROLLBACK");
    }
  });

  it("reactiva al socio suspendido después del pago", async () => {
    await db.exec("BEGIN");

    try {
      await db.exec(`
        SELECT set_config(
          'test.usuario',
          'a0000000-0000-4000-8000-000000000001',
          true
        );

        SET LOCAL ROLE authenticated;
      `);

      await db.query(sqlPago(SOCIOS.suspendido));

      const resultado = await db.query(`
        SELECT estado_cuota
        FROM socios
        WHERE id = '${SOCIOS.suspendido}'
      `);

      expect(resultado.rows[0]).toMatchObject({
        estado_cuota: "al_dia",
      });
    } finally {
      await db.exec("ROLLBACK");
    }
  });

  it("rechaza el cobro de un socio sin plan", async () => {
    await expect(
      cobrar("admin", SOCIOS.sinPlan),
    ).rejects.toThrow(/duración válida/i);
  });

  it("no deja pagos registrados tras rechazar un cobro sin plan", async () => {
    await expect(
      cobrar("admin", SOCIOS.sinPlan),
    ).rejects.toThrow();

    const resultado = await ejecutarComo(
      db,
      "admin",
      `SELECT id FROM pagos
       WHERE socio_id = '${SOCIOS.sinPlan}'`,
    );

    expect(resultado.rows).toHaveLength(0);
  });
});

describe("Validación de importes y períodos", () => {
  it.each([
    ["cero", "0"],
    ["negativo", "-100"],
    ["nulo", "NULL"],
    ["tres decimales", "25000.123"],
    ["superior al máximo", "100000000"],
    ["NaN", "'NaN'"],
    ["infinito", "'Infinity'"],
  ])("rechaza un monto %s", async (_, monto) => {
    await expect(
      ejecutarComo(
        db,
        "admin",
        sqlPago(SOCIOS.vencido, monto),
      ),
    ).rejects.toThrow(/monto/i);
  });

  it("rechaza métodos de pago desconocidos", async () => {
    await expect(
      ejecutarComo(
        db,
        "admin",
        sqlPago(SOCIOS.vencido, "25000", "'otro'"),
      ),
    ).rejects.toThrow(/método/i);
  });

  it("rechaza meses inferiores a uno", async () => {
    await expect(
      ejecutarComo(
        db,
        "admin",
        sqlPago(SOCIOS.vencido, "25000", "'efectivo'", "0"),
      ),
    ).rejects.toThrow(/mes/i);
  });

  it("rechaza meses superiores a doce", async () => {
    await expect(
      ejecutarComo(
        db,
        "admin",
        sqlPago(SOCIOS.vencido, "25000", "'efectivo'", "13"),
      ),
    ).rejects.toThrow(/mes/i);
  });

  it("rechaza años inválidos", async () => {
    await expect(
      ejecutarComo(
        db,
        "admin",
        sqlPago(
          SOCIOS.vencido,
          "25000",
          "'efectivo'",
          "12",
          "0",
        ),
      ),
    ).rejects.toThrow(/año/i);
  });
});

describe("Seguridad del registro de pagos", () => {
  it("impide a recepción cobrar en otra sede", async () => {
    await expect(
      cobrar("recepcion", SOCIOS.otraSede),
    ).rejects.toThrow(/no autorizado/i);
  });

  it.each([
    "profesor",
    "socio",
    "sinPerfil",
  ] as const)("impide cobrar al rol %s", async (usuario) => {
    await expect(
      cobrar(usuario, SOCIOS.vencido),
    ).rejects.toThrow(/permisos/i);
  });

  it("impide ejecutar la función a usuarios anónimos", async () => {
    await expect(
      cobrar("anonimo", SOCIOS.vencido),
    ).rejects.toThrow(/permission denied/i);
  });

  it("rechaza socios inexistentes", async () => {
    await expect(
      cobrar(
        "admin",
        "ffffffff-0000-4000-8000-000000000001",
      ),
    ).rejects.toThrow(/inexistente/i);
  });
});
