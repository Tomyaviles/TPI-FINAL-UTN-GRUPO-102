
import {
  afterAll,
  beforeAll,
  describe,
  expect,
  it,
} from "vitest";

import type { PGlite } from "@electric-sql/pglite";
import { crearBase, CENTRAL } from "./base";

let db: PGlite;

const ADMIN =
  "a0000000-0000-4000-8000-000000000001";

const PLAN =
  "cccccccc-0000-4000-8000-000000000001";

const SOCIO =
  "cccccccc-0000-4000-8000-000000000002";

const HOY = `
  (CURRENT_TIMESTAMP AT TIME ZONE
  'America/Argentina/Buenos_Aires')::date
`;

beforeAll(async () => {
  db = await crearBase();

  await db.exec(`
    INSERT INTO public.planes (
      id, nombre, precio, duracion_dias
    )
    VALUES (
      '${PLAN}',
      'Plan de atomicidad',
      25000,
      30
    );

    INSERT INTO public.socios (
      id,
      nombre,
      apellido,
      dni,
      sede_id,
      plan_id,
      fecha_vencimiento,
      estado_cuota
    )
    VALUES (
      '${SOCIO}',
      'Prueba',
      'Atomicidad',
      '99200001',
      '${CENTRAL}',
      '${PLAN}',
      ${HOY} - 10,
      'vencido'
    );
  `);
}, 30000);

afterAll(async () => {
  if (db) await db.close();
});

async function autenticarAdmin() {
  await db.exec(`
    SELECT set_config(
      'test.usuario',
      '${ADMIN}',
      true
    );

    SET LOCAL ROLE authenticated;
  `);
}

function sqlPago() {
  return `
    SELECT public.registrar_pago(
      '${SOCIO}'::uuid,
      25000::numeric,
      'efectivo'::varchar,
      12::int,
      2026::int
    ) AS resultado
  `;
}

async function obtenerPagos() {
  return db.query(`
    SELECT id, monto, metodo_pago
    FROM public.pagos
    WHERE socio_id = '${SOCIO}'
  `);
}

async function obtenerMembresia() {
  return db.query(`
    SELECT
      estado_cuota,
      fecha_vencimiento::text AS fecha_vencimiento
    FROM public.socios
    WHERE id = '${SOCIO}'
  `);
}

describe("Atomicidad del registro de pagos", () => {
  it("registra el pago y actualiza la membresía conjuntamente", async () => {
    await db.exec("BEGIN");

    try {
      await autenticarAdmin();

      const resultado = await db.query(sqlPago());

      expect(resultado.rows[0]).toMatchObject({
        resultado: {
          success: true,
        },
      });

      const pagos = await obtenerPagos();

      expect(pagos.rows).toHaveLength(1);

      const socio = await db.query(`
        SELECT
          estado_cuota,
          fecha_vencimiento = (${HOY} + 30)
            AS fecha_correcta
        FROM public.socios
        WHERE id = '${SOCIO}'
      `);

      expect(socio.rows[0]).toMatchObject({
        estado_cuota: "al_dia",
        fecha_correcta: true,
      });
    } finally {
      await db.exec("ROLLBACK");
    }
  });

  it("revierte el pago si falla la actualización de la membresía", async () => {
    await db.exec("BEGIN");

    try {
      const membresiaAnterior =
        await obtenerMembresia();

      const pagosAnteriores =
        await obtenerPagos();

      expect(pagosAnteriores.rows).toHaveLength(0);

      // Fallo controlado exclusivo de esta prueba.
      await db.exec(`
        CREATE FUNCTION public.test_fallo_membresia()
        RETURNS trigger
        LANGUAGE plpgsql
        AS $$
        BEGIN
          IF NEW.id = '${SOCIO}'::uuid THEN

            -- Comprobar que el pago ya fue insertado.
            IF NOT EXISTS (
              SELECT 1
              FROM public.pagos
              WHERE socio_id = NEW.id
            ) THEN
              RAISE EXCEPTION
                'El pago no fue insertado antes del fallo';
            END IF;

            RAISE EXCEPTION
              'Fallo controlado al actualizar membresía';
          END IF;

          RETURN NEW;
        END;
        $$;

        CREATE TRIGGER test_fallo_membresia
        BEFORE UPDATE ON public.socios
        FOR EACH ROW
        EXECUTE FUNCTION
          public.test_fallo_membresia();
      `);

      await autenticarAdmin();

      await db.exec("SAVEPOINT antes_del_pago");

      await expect(
        db.query(sqlPago()),
      ).rejects.toThrow(
        /Fallo controlado al actualizar membresía/i,
      );

      await db.exec(
        "ROLLBACK TO SAVEPOINT antes_del_pago",
      );

      const pagosPosteriores =
        await obtenerPagos();

      const membresiaPosterior =
        await obtenerMembresia();

      expect(pagosPosteriores.rows).toEqual(
        pagosAnteriores.rows,
      );

      expect(membresiaPosterior.rows).toEqual(
        membresiaAnterior.rows,
      );

      expect(pagosPosteriores.rows).toHaveLength(0);

      expect(membresiaPosterior.rows[0]).toMatchObject({
        estado_cuota: "vencido",
      });
    } finally {
      // Elimina también el trigger y la función de prueba.
      await db.exec("ROLLBACK");
    }
  });

  it("permite registrar un pago después de un fallo revertido", async () => {
    await db.exec("BEGIN");

    try {
      await autenticarAdmin();

      await db.exec("SAVEPOINT pago_invalido");

      await expect(
        db.query(`
          SELECT public.registrar_pago(
            '${SOCIO}'::uuid,
            0::numeric,
            'efectivo'::varchar,
            12::int,
            2026::int
          )
        `),
      ).rejects.toThrow(/monto/i);

      await db.exec(
        "ROLLBACK TO SAVEPOINT pago_invalido",
      );

      const pagosAntes = await obtenerPagos();

      expect(pagosAntes.rows).toHaveLength(0);

      const resultado = await db.query(sqlPago());

      expect(resultado.rows[0]).toMatchObject({
        resultado: {
          success: true,
        },
      });

      const pagosDespues = await obtenerPagos();

      expect(pagosDespues.rows).toHaveLength(1);

      const socio = await obtenerMembresia();

      expect(socio.rows[0]).toMatchObject({
        estado_cuota: "al_dia",
      });
    } finally {
      await db.exec("ROLLBACK");
    }
  });
});
