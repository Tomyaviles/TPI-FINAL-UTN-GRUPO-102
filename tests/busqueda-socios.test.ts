
import {
  beforeAll,
  afterAll,
  describe,
  expect,
  it,
} from "vitest";

import type { PGlite } from "@electric-sql/pglite";

import {
  crearBase,
  ejecutarComo,
  CENTRAL,
  CAMILA,
  JUAN,
  type Usuario,
} from "./base";

let db: PGlite;

// ======================================================
// CONFIGURACIÓN DEL ENTORNO DE PRUEBAS
// ======================================================

beforeAll(async () => {
  db = await crearBase();

  // Datos controlados, exclusivos de la base de pruebas.
  await db.query(
    `UPDATE socios
     SET nombre = $1, apellido = $2
     WHERE id = $3`,
    ["José", "García", JUAN]
  );

  await db.query(
    `UPDATE socios
     SET nombre = $1, apellido = $2
     WHERE id = $3`,
    ["Camila", "Pérez", CAMILA]
  );
});

afterAll(async () => {
  if (db) {
    await db.close();
  }
});

// ======================================================
// FUNCIÓN AUXILIAR
// ======================================================

async function buscar(
  usuario: Usuario,
  termino: string
) {
  // Escapar comillas en los datos de prueba.
  const seguro = termino.replace(/'/g, "''");

  const resultado = await ejecutarComo(
    db,
    usuario,
    `SELECT id, nombre, apellido, dni, sede_id, plan_id
     FROM public.buscar_socios_cobros('${seguro}')`
  );

  return resultado.rows;
}

// ======================================================
// PRUEBAS FUNCIONALES DEL BUSCADOR
// ======================================================

describe("Búsqueda de socios en Cobros", () => {
  it("encuentra nombres sin escribir las tildes", async () => {
    const resultado = await buscar("admin", "Jose");

    expect(
      resultado.some((s) => s.id === JUAN)
    ).toBe(true);
  });

  it("encuentra apellidos sin escribir las tildes", async () => {
    const resultado = await buscar("admin", "Garcia");

    expect(
      resultado.some((s) => s.id === JUAN)
    ).toBe(true);
  });

  it("acepta nombres con tildes", async () => {
    const resultado = await buscar(
      "admin",
      "José García"
    );

    expect(
      resultado.some((s) => s.id === JUAN)
    ).toBe(true);
  });

  it("no distingue mayúsculas de minúsculas", async () => {
    const resultado = await buscar(
      "admin",
      "JOSE GARCIA"
    );

    expect(
      resultado.some((s) => s.id === JUAN)
    ).toBe(true);
  });

  it("permite buscar por nombre completo", async () => {
    const resultado = await buscar(
      "admin",
      "Jose Garcia"
    );

    expect(
      resultado.some((s) => s.id === JUAN)
    ).toBe(true);
  });

  it("permite invertir nombre y apellido", async () => {
    const resultado = await buscar(
      "admin",
      "Garcia Jose"
    );

    expect(
      resultado.some((s) => s.id === JUAN)
    ).toBe(true);
  });

  it("normaliza espacios adicionales", async () => {
    const resultado = await buscar(
      "admin",
      "  Jose    Garcia  "
    );

    expect(
      resultado.some((s) => s.id === JUAN)
    ).toBe(true);
  });

  it("normaliza tabulaciones y saltos de línea", async () => {
    const resultado = await buscar(
      "admin",
      "\tJose   Garcia\n"
    );

    expect(
      resultado.some((s) => s.id === JUAN)
    ).toBe(true);
  });

  it("encuentra socios por DNI completo", async () => {
    const resultado = await buscar(
      "admin",
      "30111222"
    );

    expect(resultado[0]?.id).toBe(JUAN);
  });

  it("encuentra socios por DNI parcial", async () => {
    const resultado = await buscar(
      "admin",
      "301112"
    );

    expect(
      resultado.some((s) => s.id === JUAN)
    ).toBe(true);
  });

  it("limita la cantidad de resultados a cinco", async () => {
    const resultado = await buscar("admin", "30");

    expect(resultado.length)
      .toBeLessThanOrEqual(5);
  });

  it("aplica el límite cuando existen más de cinco coincidencias", async () => {
    // Crear coincidencias controladas dentro de una
    // transacción que se revierte al finalizar.
    await db.exec("BEGIN");

    try {
      await db.exec(`
        UPDATE public.socios
        SET apellido = 'PruebaLimite'
        WHERE id IN (
          SELECT id
          FROM public.socios
          ORDER BY id
          LIMIT 7
        )
      `);

      const coincidencias = await db.query(`
        SELECT id
        FROM public.socios
        WHERE apellido = 'PruebaLimite'
      `);

      expect(coincidencias.rows)
        .toHaveLength(7);

      await db.query(
        "SELECT set_config('test.usuario', $1, true)",
        ["a0000000-0000-4000-8000-000000000001"]
      );

      await db.exec(
        "SET LOCAL ROLE authenticated"
      );

      const resultado = await db.query(`
        SELECT id
        FROM public.buscar_socios_cobros(
          'PruebaLimite'
        )
      `);

      expect(resultado.rows)
        .toHaveLength(5);
    } finally {
      await db.exec("ROLLBACK");
    }
  });

  it("no devuelve resultados para una búsqueda vacía", async () => {
    expect(
      await buscar("admin", "")
    ).toEqual([]);
  });

  it("no devuelve resultados con un solo carácter", async () => {
    expect(
      await buscar("admin", "J")
    ).toEqual([]);
  });

  it("rechaza búsquedas demasiado largas", async () => {
    expect(
      await buscar("admin", "a".repeat(121))
    ).toEqual([]);
  });

  it("devuelve una lista vacía si no hay coincidencias", async () => {
    expect(
      await buscar("admin", "ZZZINEXISTENTEZZZ")
    ).toEqual([]);
  });

  it("trata los caracteres especiales como texto", async () => {
    expect(
      await buscar("admin", "%%")
    ).toEqual([]);

    expect(
      await buscar("admin", "__")
    ).toEqual([]);

    expect(
      await buscar("admin", "' OR 1=1 --")
    ).toEqual([]);
  });

  it("conserva la relación del socio con su plan", async () => {
    const resultado = await ejecutarComo(
      db,
      "admin",
      `
        SELECT
          s.id,
          p.nombre,
          p.precio
        FROM public.buscar_socios_cobros(
          '30111222'
        ) AS s
        JOIN public.planes AS p
          ON p.id = s.plan_id
      `
    );

    expect(resultado.rows).toHaveLength(1);

    expect(resultado.rows[0].id)
      .toBe(JUAN);

    expect(typeof resultado.rows[0].nombre)
      .toBe("string");

    expect(Number(resultado.rows[0].precio))
      .toBeGreaterThan(0);
  });
});

// ======================================================
// PRUEBAS DE SEGURIDAD, ROLES Y SEDES
// ======================================================

describe("Seguridad del buscador de Cobros", () => {
  it("admin puede buscar socios de otras sedes", async () => {
    const resultado = await buscar(
      "admin",
      "Camila Perez"
    );

    expect(
      resultado.some((s) => s.id === CAMILA)
    ).toBe(true);
  });

  it("recepción puede buscar socios de su sede", async () => {
    const resultado = await buscar(
      "recepcion",
      "Jose Garcia"
    );

    expect(
      resultado.some((s) => s.id === JUAN)
    ).toBe(true);

    expect(
      resultado.every(
        (s) => s.sede_id === CENTRAL
      )
    ).toBe(true);
  });

  it("recepción no encuentra socios de otra sede", async () => {
    const resultado = await buscar(
      "recepcion",
      "Camila Perez"
    );

    expect(resultado).toEqual([]);
  });

  it("profesor no puede utilizar el buscador de cobros", async () => {
    expect(
      await buscar("profesor", "Jose Garcia")
    ).toEqual([]);
  });

  it("socio no puede utilizar el buscador de cobros", async () => {
    expect(
      await buscar("socio", "Jose Garcia")
    ).toEqual([]);
  });

  it("un usuario sin perfil no obtiene resultados", async () => {
    expect(
      await buscar("sinPerfil", "Jose Garcia")
    ).toEqual([]);
  });

  it("un usuario anónimo no puede ejecutar la función", async () => {
    await expect(
      buscar("anonimo", "Jose Garcia")
    ).rejects.toThrow(/permission denied/i);
  });
});
