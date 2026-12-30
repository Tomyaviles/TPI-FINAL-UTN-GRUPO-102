import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { BELGRANO, CAMILA, CENTRAL, crearBase, ejecutarComo, JUAN, MARIA, USUARIOS, type Usuario } from "./base";

// Prueba las políticas RLS y las restricciones de la base (supabase/migrations)

let db: PGlite;
beforeAll(async () => {
  db = await crearBase();
});

async function contar(usuario: Usuario, tabla: string) {
  const res = await ejecutarComo(db, usuario, `SELECT * FROM ${tabla}`);
  return res.rows.length;
}

// Cantidad de filas que el usuario logró modificar
async function modificar(usuario: Usuario, sql: string) {
  const res = await ejecutarComo(db, usuario, sql);
  return res.affectedRows;
}

const altaSocio = (sede: string) =>
  `INSERT INTO socios (nombre, apellido, dni, sede_id) VALUES ('Ana', 'Prueba', '50111222', '${sede}')`;
const altaPago = (socio: string) =>
  `INSERT INTO pagos (socio_id, monto, metodo_pago) VALUES ('${socio}', 35000, 'efectivo')`;
const altaAsistencia = (sede: string) =>
  `INSERT INTO asistencias (socio_id, sede_id) VALUES ('${JUAN}', '${sede}')`;

const SIN_PERMISO = /row-level security/;

describe("qué ve cada rol (RN-01, RN-11)", () => {
  it("sin iniciar sesión no se ve ningún socio", async () => {
    expect(await contar("anonimo", "socios")).toBe(0);
  });
  it("un usuario sin perfil no ve ningún socio", async () => {
    expect(await contar("sinPerfil", "socios")).toBe(0);
  });
  it("el admin ve los socios de todas las sedes", async () => {
    expect(await contar("admin", "socios")).toBe(15);
  });
  it("recepción ve solo los socios de su sede", async () => {
    const res = await ejecutarComo(db, "recepcion", "SELECT sede_id FROM socios");
    expect(res.rows).toHaveLength(9);
    expect(res.rows.every((s) => s.sede_id === CENTRAL)).toBe(true);
  });
  it("el profesor ve los socios de su sede pero no los pagos", async () => {
    expect(await contar("profesor", "socios")).toBe(9);
    expect(await contar("profesor", "pagos")).toBe(0);
  });
  it("el socio ve solo su ficha y sus pagos", async () => {
    const socios = await ejecutarComo(db, "socio", "SELECT id FROM socios");
    const pagos = await ejecutarComo(db, "socio", "SELECT socio_id FROM pagos");
    expect(socios.rows).toEqual([{ id: JUAN }]);
    expect(pagos.rows).toEqual([{ socio_id: JUAN }]);
  });
});

describe("quién puede suspender (RN-12)", () => {
  const suspender = `UPDATE socios SET estado_cuota = 'suspendido' WHERE id = '${MARIA}'`;

  it("recepción no puede suspender", async () => {
    await expect(modificar("recepcion", suspender)).rejects.toThrow(/Solo un administrador/);
  });
  it("recepción no puede dar de alta un socio suspendido", async () => {
    const alta = `INSERT INTO socios (nombre, apellido, dni, sede_id, estado_cuota)
      VALUES ('Ana', 'Prueba', '50111222', '${CENTRAL}', 'suspendido')`;
    await expect(modificar("recepcion", alta)).rejects.toThrow(/Solo un administrador/);
  });
  it("recepción puede editar el teléfono de un suspendido", async () => {
    const editar = "UPDATE socios SET telefono = '1155' WHERE dni = '35666777'";
    expect(await modificar("recepcion", editar)).toBe(1);
  });
  it("el admin puede suspender", async () => {
    expect(await modificar("admin", suspender)).toBe(1);
  });
});

describe("qué puede modificar cada rol (RN-04, RN-11)", () => {
  it("recepción da de alta un socio en su sede", async () => {
    expect(await modificar("recepcion", altaSocio(CENTRAL))).toBe(1);
  });
  it("recepción no puede dar de alta un socio en otra sede", async () => {
    await expect(modificar("recepcion", altaSocio(BELGRANO))).rejects.toThrow(SIN_PERMISO);
  });
  it("recepción registra un pago de un socio de su sede", async () => {
    expect(await modificar("recepcion", altaPago(MARIA))).toBe(1);
  });
  it("recepción no puede registrar un pago de un socio de otra sede", async () => {
    await expect(modificar("recepcion", altaPago(CAMILA))).rejects.toThrow(SIN_PERMISO);
  });
  it("recepción registra asistencias en su sede y no en otra", async () => {
    expect(await modificar("recepcion", altaAsistencia(CENTRAL))).toBe(1);
    await expect(modificar("recepcion", altaAsistencia(BELGRANO))).rejects.toThrow(SIN_PERMISO);
  });
  it("recepción no puede borrar socios", async () => {
    expect(await modificar("recepcion", `DELETE FROM socios WHERE id = '${MARIA}'`)).toBe(0);
  });
  it("recepción no puede crear planes", async () => {
    const sql = "INSERT INTO planes (nombre, precio) VALUES ('Trucho', 1)";
    await expect(modificar("recepcion", sql)).rejects.toThrow(SIN_PERMISO);
  });
  it("recepción no puede convertirse en admin", async () => {
    const sql = `UPDATE perfiles SET rol = 'admin' WHERE id = '${USUARIOS.recepcion}'`;
    expect(await modificar("recepcion", sql)).toBe(0);
  });
  it("el profesor no puede dar de alta socios", async () => {
    await expect(modificar("profesor", altaSocio(CENTRAL))).rejects.toThrow(SIN_PERMISO);
  });
  it("el socio no puede cambiar su propio vencimiento", async () => {
    const sql = `UPDATE socios SET fecha_vencimiento = '2099-01-01' WHERE id = '${JUAN}'`;
    expect(await modificar("socio", sql)).toBe(0);
  });
});

describe("integridad de los datos", () => {
  it("no acepta dos socios con el mismo DNI (RN-08)", async () => {
    const sql = "INSERT INTO socios (nombre, apellido, dni) VALUES ('Otro', 'Juan', '30111222')";
    await expect(modificar("admin", sql)).rejects.toThrow(/duplicate key/);
  });
  it("no deja borrar un plan con socios (RN-07)", async () => {
    const sql = "DELETE FROM planes WHERE nombre = 'Pase Libre'";
    await expect(modificar("admin", sql)).rejects.toThrow(/foreign key/);
  });
  it("no acepta un rol que no existe (RN-02)", async () => {
    const sql = `UPDATE perfiles SET rol = 'jefe' WHERE id = '${USUARIOS.socio}'`;
    await expect(modificar("admin", sql)).rejects.toThrow(/check constraint/);
  });
  it("al borrar un socio se borran sus pagos y asistencias (RN-18)", async () => {
    // Acá hacen falta varias consultas seguidas, por eso va en una transacción propia
    await db.exec("BEGIN");
    await db.query("DELETE FROM socios WHERE id = $1", [JUAN]);
    const pagos = await db.query("SELECT * FROM pagos WHERE socio_id = $1", [JUAN]);
    const asistencias = await db.query("SELECT * FROM asistencias WHERE socio_id = $1", [JUAN]);
    await db.exec("ROLLBACK");
    expect(pagos.rows).toHaveLength(0);
    expect(asistencias.rows).toHaveLength(0);
  });
});
