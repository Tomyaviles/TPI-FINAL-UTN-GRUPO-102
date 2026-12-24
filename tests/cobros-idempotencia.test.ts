import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { crearBase, CENTRAL, BELGRANO, USUARIOS, type Usuario } from "./base";

let db: PGlite;
const PLAN = "abababab-0000-4000-8000-000000000001";
const SOCIO = "abababab-0000-4000-8000-000000000002";
const OTRO = "abababab-0000-4000-8000-000000000003";
const EXTERNO = "abababab-0000-4000-8000-000000000004";
const SIN_PLAN = "abababab-0000-4000-8000-000000000005";
const A = "abababab-0000-4000-8000-000000000010";
const B = "abababab-0000-4000-8000-000000000011";
const HOY = "(CURRENT_TIMESTAMP AT TIME ZONE 'America/Argentina/Buenos_Aires')::date";

type Solicitud = {
  operacion: string | null;
  socio: string | null;
  monto: string | null;
  metodo: string | null;
  mes: number | null;
  anio: number | null;
};
type Resultado = {
  success: boolean;
  pago_id: string;
  operacion_id: string;
  nueva_fecha_vencimiento: string;
  reutilizado: boolean;
};
const solicitud: Solicitud = {
  operacion: A, socio: SOCIO, monto: "25000", metodo: "efectivo", mes: 12, anio: 2026,
};

beforeAll(async () => {
  db = await crearBase();
  await db.exec(`
    INSERT INTO public.planes (id,nombre,precio,duracion_dias)
    VALUES ('${PLAN}','Plan idempotencia',25000,30);
    INSERT INTO public.socios (id,nombre,apellido,dni,sede_id,plan_id,fecha_vencimiento,estado_cuota)
    VALUES
      ('${SOCIO}','Prueba','Principal','99300001','${CENTRAL}','${PLAN}',${HOY}-10,'vencido'),
      ('${OTRO}','Prueba','Otro','99300002','${CENTRAL}','${PLAN}',${HOY}-10,'vencido'),
      ('${EXTERNO}','Prueba','Externo','99300003','${BELGRANO}','${PLAN}',${HOY}-10,'vencido'),
      ('${SIN_PLAN}','Prueba','Sin plan','99300004','${CENTRAL}',NULL,${HOY}-10,'vencido');
  `);
}, 30000);

afterAll(async () => { if (db) await db.close(); });

async function autenticar(usuario: Usuario) {
  await db.exec("RESET ROLE");
  await db.query("SELECT set_config('test.usuario', $1, true)", [usuario === "anonimo" ? "" : USUARIOS[usuario]]);
  await db.exec(usuario === "anonimo" ? "SET LOCAL ROLE anon" : "SET LOCAL ROLE authenticated");
}

async function transaccion(usuario: Usuario, prueba: () => Promise<void>) {
  await db.exec("BEGIN");
  try { await autenticar(usuario); await prueba(); }
  finally { await db.exec("ROLLBACK"); }
}

async function cobrar(cambios: Partial<Solicitud> = {}) {
  const p = { ...solicitud, ...cambios };
  const r = await db.query<{ resultado: Resultado }>(
    `SELECT public.registrar_pago_idempotente($1::uuid,$2::uuid,$3::numeric,$4::varchar,$5::int,$6::int) AS resultado`,
    [p.operacion,p.socio,p.monto,p.metodo,p.mes,p.anio],
  );
  return r.rows[0].resultado;
}

async function pagos(socio = SOCIO) {
  return (await db.query("SELECT id, operacion_id, vencimiento_resultante::text, monto, metodo_pago FROM public.pagos WHERE socio_id=$1 ORDER BY id", [socio])).rows;
}

async function membresia(socio = SOCIO) {
  return (await db.query("SELECT estado_cuota, fecha_vencimiento::text AS fecha FROM public.socios WHERE id=$1", [socio])).rows[0];
}

async function fechaEsperada(dias: number) {
  return (await db.query<{ fecha: string }>(`SELECT (${HOY} + $1::int)::text AS fecha`, [dias])).rows[0].fecha;
}

async function rechazar(cambios: Partial<Solicitud>, mensaje: RegExp) {
  await db.exec("SAVEPOINT intento");
  try { await expect(cobrar(cambios)).rejects.toThrow(mensaje); }
  finally { await db.exec("ROLLBACK TO SAVEPOINT intento; RELEASE SAVEPOINT intento;"); }
}

describe("Idempotencia de cobros", () => {
  it("registra una operación nueva y actualiza la membresía", () => transaccion("admin", async () => {
    const r = await cobrar();
    expect(r).toMatchObject({ success: true, operacion_id: A, reutilizado: false, nueva_fecha_vencimiento: await fechaEsperada(30) });
    expect(await pagos()).toEqual([expect.objectContaining({ id: r.pago_id, operacion_id: A, vencimiento_resultante: r.nueva_fecha_vencimiento })]);
    expect(await membresia()).toEqual({ estado_cuota: "al_dia", fecha: r.nueva_fecha_vencimiento });
  }));

  it("reutiliza el resultado sin duplicar pago ni vencimiento", () => transaccion("admin", async () => {
    const primero = await cobrar();
    const antes = await membresia();
    expect(await cobrar()).toEqual({ ...primero, reutilizado: true });
    expect(await pagos()).toHaveLength(1);
    expect(await membresia()).toEqual(antes);
  }));

  it("permite dos operaciones legítimas y conserva el resultado original", () => transaccion("admin", async () => {
    const primero = await cobrar();
    const segundo = await cobrar({ operacion: B });
    expect(segundo.pago_id).not.toBe(primero.pago_id);
    expect(segundo.nueva_fecha_vencimiento).toBe(await fechaEsperada(60));
    expect(await cobrar()).toEqual({ ...primero, reutilizado: true });
    expect(await pagos()).toHaveLength(2);
    expect(await membresia()).toEqual({ estado_cuota: "al_dia", fecha: segundo.nueva_fecha_vencimiento });
  }));

  const conflictos: [string, Partial<Solicitud>][] = [
    ["importe", { monto: "30000" }], ["socio", { socio: OTRO }],
    ["método", { metodo: "transferencia" }], ["mes", { mes: 11 }], ["año", { anio: 2027 }],
  ];
  it.each(conflictos)("rechaza reutilizar la clave con otro %s", (_, cambios) => transaccion("admin", async () => {
    await cobrar();
    const antes = await membresia();
    const otroAntes = await membresia(OTRO);
    await rechazar(cambios, /otra operación/i);
    expect(await pagos()).toHaveLength(1);
    expect(await pagos(OTRO)).toHaveLength(0);
    expect(await membresia()).toEqual(antes);
    expect(await membresia(OTRO)).toEqual(otroAntes);
  }));

  it("conserva compatibilidad con pagos sin clave", () => transaccion("admin", async () => {
    await db.query("SELECT public.registrar_pago($1::uuid,25000,'efectivo'::varchar,12,2026)", [SOCIO]);
    expect(await pagos()).toEqual([expect.objectContaining({ operacion_id: null, vencimiento_resultante: null })]);
    expect((await cobrar()).nueva_fecha_vencimiento).toBe(await fechaEsperada(60));
    expect(await pagos()).toHaveLength(2);
  }));
});

describe("Validaciones de cobros idempotentes", () => {
  const invalidos: [string, Partial<Solicitud>, RegExp][] = [
    ["clave nula", { operacion: null }, /identificador/i],
    ["socio nulo", { socio: null }, /seleccionar/i],
    ["monto nulo", { monto: null }, /monto/i],
    ["monto cero", { monto: "0" }, /monto/i],
    ["monto negativo", { monto: "-1" }, /monto/i],
    ["tres decimales", { monto: "1.123" }, /monto/i],
    ["monto excesivo", { monto: "100000000" }, /monto/i],
    ["NaN", { monto: "NaN" }, /monto/i],
    ["infinito", { monto: "Infinity" }, /monto/i],
    ["método inválido", { metodo: "otro" }, /método/i],
    ["mes inválido", { mes: 13 }, /mes/i],
    ["año inválido", { anio: 0 }, /año/i],
    ["sin plan", { socio: SIN_PLAN }, /duración válida/i],
  ];
  it.each(invalidos)("rechaza %s sin guardar pagos", (_, cambios, mensaje) => transaccion("admin", async () => {
    const antes = await membresia();
    await rechazar(cambios, mensaje);
    expect(await pagos()).toHaveLength(0);
    expect(await pagos(SIN_PLAN)).toHaveLength(0);
    expect(await membresia()).toEqual(antes);
    expect((await cobrar()).reutilizado).toBe(false);
  }));
});

describe("Permisos y sedes", () => {
  it("permite a recepción registrar y reintentar en su sede", () => transaccion("recepcion", async () => {
    const r = await cobrar();
    expect(await cobrar()).toEqual({ ...r, reutilizado: true });
    expect(await pagos()).toHaveLength(1);
  }));
  it("impide a recepción cobrar en otra sede", () => transaccion("recepcion", async () => {
    await rechazar({ socio: EXTERNO }, /no autorizado/i);
  }));
  it("impide recuperar una operación de otra sede", () => transaccion("admin", async () => {
    await cobrar({ socio: EXTERNO });
    await autenticar("recepcion");
    await rechazar({ socio: EXTERNO }, /no autorizado/i);
    await autenticar("admin");
    expect(await pagos(EXTERNO)).toHaveLength(1);
  }));
  it.each(["profesor", "socio", "sinPerfil"] as const)("deniega al rol %s", (usuario) => transaccion(usuario, async () => {
    await rechazar({}, /permisos/i);
  }));
  it("deniega a usuarios anónimos", () => transaccion("anonimo", async () => {
    await rechazar({}, /permission denied/i);
  }));
});

describe("Atomicidad de cobros idempotentes", () => {
  it("revierte pago y clave si falla la membresía y permite reintentar", () => transaccion("admin", async () => {
    const antes = await membresia();
    await db.exec("RESET ROLE");
    await db.exec(`
      CREATE FUNCTION public.test_fallo_idempotencia() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        IF NEW.id = '${SOCIO}'::uuid THEN
          IF NOT EXISTS (SELECT 1 FROM public.pagos WHERE operacion_id = '${A}'::uuid) THEN
            RAISE EXCEPTION 'No se insertó el pago antes del fallo';
          END IF;
          RAISE EXCEPTION 'Fallo controlado idempotencia';
        END IF;
        RETURN NEW;
      END; $$;
      CREATE TRIGGER test_fallo_idempotencia BEFORE UPDATE ON public.socios
      FOR EACH ROW EXECUTE FUNCTION public.test_fallo_idempotencia();
    `);
    await autenticar("admin");
    await rechazar({}, /Fallo controlado idempotencia/i);
    expect(await pagos()).toHaveLength(0);
    expect(await membresia()).toEqual(antes);
    await db.exec("RESET ROLE");
    await db.exec("DROP TRIGGER test_fallo_idempotencia ON public.socios; DROP FUNCTION public.test_fallo_idempotencia();");
    await autenticar("admin");
    expect((await cobrar()).reutilizado).toBe(false);
    expect(await pagos()).toHaveLength(1);
  }));
});
