import { PGlite } from "@electric-sql/pglite";
import { unaccent } from "@electric-sql/pglite/contrib/unaccent";
import { readdirSync, readFileSync } from "fs";

// Base de datos de prueba: un Postgres en memoria con nuestras migraciones
// y el seed. No se conecta a Supabase, así que no toca los datos reales.

export const CENTRAL = "11111111-1111-1111-1111-111111111111";
export const BELGRANO = "22222222-2222-2222-2222-222222222222";

// Socios del seed que usamos en los tests
export const JUAN = "bbbbbbbb-0000-0000-0000-000000000001"; // Central
export const MARIA = "bbbbbbbb-0000-0000-0000-000000000002"; // Central
export const CAMILA = "bbbbbbbb-0000-0000-0000-000000000008"; // Belgrano

export const USUARIOS = {
  admin: "a0000000-0000-4000-8000-000000000001",
  recepcion: "a0000000-0000-4000-8000-000000000002",
  profesor: "a0000000-0000-4000-8000-000000000003",
  socio: "a0000000-0000-4000-8000-000000000004",
  sinPerfil: "a0000000-0000-4000-8000-000000000005",
};
export type Usuario = keyof typeof USUARIOS | "anonimo";

// Lo que Supabase ya trae hecho y un Postgres común no
const PARTE_DE_SUPABASE = `
  CREATE ROLE anon;
  CREATE ROLE authenticated;

  CREATE SCHEMA auth;
  CREATE SCHEMA IF NOT EXISTS extensions;

  CREATE TABLE auth.users (id UUID PRIMARY KEY);

  CREATE FUNCTION auth.uid() RETURNS UUID LANGUAGE sql STABLE AS
    $$ SELECT nullif(current_setting('test.usuario', true), '')::uuid $$;

  GRANT USAGE ON SCHEMA auth, public TO anon, authenticated;
  GRANT USAGE ON SCHEMA extensions TO authenticated;
`;

// El esquema inicial va primero; el resto en orden de fecha
function leerMigraciones() {
  const inicial = "esquema_inicial.sql";
  const archivos = readdirSync("supabase/migrations").filter((a) => a.endsWith(".sql"));
  const resto = archivos.filter((a) => a !== inicial).sort();
  return [inicial, ...resto].map((a) => readFileSync(`supabase/migrations/${a}`, "utf8"));
}

export async function crearBase() {
  const db = new PGlite({
    extensions: {
      unaccent,
    },
  });
  await db.exec(PARTE_DE_SUPABASE);
  for (const sql of leerMigraciones()) await db.exec(sql);
  await db.exec(readFileSync("supabase/seed.sql", "utf8"));
  await db.exec("GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated");

  for (const id of Object.values(USUARIOS)) {
    await db.query("INSERT INTO auth.users VALUES ($1)", [id]);
  }
  await db.query(
    `INSERT INTO perfiles (id, rol, sede_id) VALUES
      ($1, 'admin', NULL), ($2, 'recepcion', $5), ($3, 'profesor', $5), ($4, 'socio', NULL)`,
    [USUARIOS.admin, USUARIOS.recepcion, USUARIOS.profesor, USUARIOS.socio, CENTRAL]
  );
  await db.query("UPDATE socios SET user_id = $1 WHERE id = $2", [USUARIOS.socio, JUAN]);
  return db;
}

// Ejecuta varias consultas seguidas como si las hiciera ese usuario, con sus permisos.
// Al final deshace todo, así un test no afecta al siguiente.
export async function ejecutarVariasComo(db: PGlite, usuario: Usuario, consultas: string[]) {
  const id = usuario === "anonimo" ? "" : USUARIOS[usuario];
  const rolPostgres = usuario === "anonimo" ? "anon" : "authenticated";

  await db.exec("BEGIN");
  try {
    await db.query("SELECT set_config('test.usuario', $1, true)", [id]);
    await db.exec(`SET LOCAL ROLE ${rolPostgres}`);
    const resultados = [];
    for (const sql of consultas) {
      resultados.push(await db.query<Record<string, unknown>>(sql));
    }
    return resultados;
  } finally {
    await db.exec("ROLLBACK");
  }
}

// Lo mismo, con una sola consulta
export async function ejecutarComo(db: PGlite, usuario: Usuario, sql: string) {
  const [resultado] = await ejecutarVariasComo(db, usuario, [sql]);
  return resultado;
}
