
import { requerirRol } from "@/lib/auth";
import { NOMBRE_ROL } from "@/lib/permisos";
import { createClient } from "@/lib/supabase/server";
import FormUsuario from "./FormUsuario";

export default async function UsuariosPage() {
  await requerirRol(["admin"]);

  const supabase = await createClient();

  // Consultas en paralelo y selección de columnas necesarias.
  const [perfilesRes, sedesRes] = await Promise.all([
    supabase
      .from("perfiles")
      .select("id, nombre, rol, sede_id")
      .order("created_at"),

    supabase
      .from("sedes")
      .select("id, nombre")
      .order("nombre"),
  ]);

  const error = perfilesRes.error ?? sedesRes.error;

  if (error) {
    console.error(
      "Error al cargar el módulo Usuarios:",
      error.code
    );

    return (
      <div className="mx-auto max-w-7xl space-y-6">
        <h1 className="text-3xl font-bold text-ui-text">
          Gestión de usuarios
        </h1>

        <div
          role="alert"
          className="rounded-xl border border-ui-error
            bg-red-50 p-6 text-ui-error"
        >
          <h2 className="text-lg font-semibold">
            No pudimos cargar los usuarios
          </h2>

          <p className="mt-2">
            Ocurrió un problema al recuperar la información.
            Intentá nuevamente en unos instantes.
          </p>

          <a
            href="/usuarios"
            className="mt-4 inline-flex min-h-12
              items-center rounded-lg bg-ui-primary
              px-5 py-3 font-semibold text-white
              hover:bg-ui-primary-hover"
          >
            Volver a intentar
          </a>
        </div>
      </div>
    );
  }

  const perfiles = perfilesRes.data ?? [];
  const sedes = sedesRes.data ?? [];

  // Evita recorrer todas las sedes por cada usuario.
  const sedesPorId = new Map(
    sedes.map((sede) => [sede.id, sede.nombre])
  );

  function nombreSede(sedeId: string | null) {
    if (!sedeId) return "Todas";

    return sedesPorId.get(sedeId) ?? "No disponible";
  }

  const personal = perfiles.filter(
    (perfil) =>
      perfil.rol === "admin" ||
      perfil.rol === "recepcion" ||
      perfil.rol === "profesor"
  );

  const indicadores = [
    {
      titulo: "Personal registrado",
      valor: personal.length,
      descripcion: "Administración, recepción y profesores",
    },
    {
      titulo: "Recepción",
      valor: personal.filter(
        (perfil) => perfil.rol === "recepcion"
      ).length,
      descripcion: "Personal de atención",
    },
    {
      titulo: "Profesores",
      valor: personal.filter(
        (perfil) => perfil.rol === "profesor"
      ).length,
      descripcion: "Personal de entrenamiento",
    },
  ];

  return (
    <div className="mx-auto w-full max-w-7xl space-y-8">

      {/* Encabezado */}
      <header>
        <h1 className="text-3xl font-bold tracking-tight
          text-ui-text">
          Gestión de usuarios
        </h1>

        <p className="mt-2 text-base text-ui-text-secondary">
          Administrá el personal y sus permisos de acceso
          al sistema.
        </p>

        <p className="mt-1 text-sm text-ui-text-secondary">
          Los socios se registran desde el módulo Socios.
        </p>
      </header>

      {/* Indicadores */}
      <section aria-labelledby="titulo-resumen-usuarios">
        <h2
          id="titulo-resumen-usuarios"
          className="mb-4 text-xl font-semibold text-ui-text"
        >
          Resumen del personal
        </h2>

        <div className="grid gap-4 sm:grid-cols-2
          xl:grid-cols-3">

          {indicadores.map((indicador) => (
            <article
              key={indicador.titulo}
              className="rounded-xl border border-slate-300
                bg-ui-surface p-5"
            >
              <h3 className="font-medium
                text-ui-text-secondary">
                {indicador.titulo}
              </h3>

              <p className="mt-3 text-4xl font-bold
                tabular-nums text-ui-primary">
                {indicador.valor}
              </p>

              <p className="mt-2 text-sm
                text-ui-text-secondary">
                {indicador.descripcion}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* Formulario */}
      {sedes.length > 0 ? (
        <FormUsuario sedes={sedes} />
      ) : (
        <section
          aria-labelledby="titulo-sin-sedes"
          className="rounded-xl border border-ui-warning
            bg-orange-50 p-5"
        >
          <h2
            id="titulo-sin-sedes"
            className="text-lg font-semibold text-ui-warning"
          >
            No hay sedes disponibles
          </h2>

          <p className="mt-2 text-ui-text">
            Primero debés registrar una sede para poder
            crear usuarios de recepción o profesores.
          </p>

          <a
            href="/sedes"
            className="mt-4 inline-flex min-h-12
              items-center rounded-lg bg-ui-primary
              px-5 py-3 font-semibold text-white"
          >
            Ir a Sedes
          </a>
        </section>
      )}

      {/* Listado de usuarios */}
      <section
        aria-labelledby="titulo-listado-usuarios"
        className="rounded-xl border border-slate-300
          bg-ui-surface"
      >
        <div className="border-b border-slate-200 p-5">
          <h2
            id="titulo-listado-usuarios"
            className="text-xl font-semibold text-ui-text"
          >
            Usuarios registrados
          </h2>

          <p className="mt-1 text-ui-text-secondary">
            Total de perfiles: {perfiles.length}
          </p>
        </div>

        {perfiles.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-lg font-semibold text-ui-text">
              No hay usuarios registrados
            </p>

            <p className="mt-2 text-ui-text-secondary">
              Utilizá el formulario para registrar
              un nuevo integrante del personal.
            </p>
          </div>
        ) : (
          <div
            role="region"
            aria-labelledby="titulo-listado-usuarios"
            tabIndex={0}
            className="overflow-x-auto rounded-b-xl"
          >
            <table className="w-full min-w-[480px]
              border-collapse text-left text-base">

              <caption className="sr-only">
                Listado de usuarios, roles y sedes asignadas
              </caption>

              <thead className="bg-slate-100
                text-ui-text">
                <tr>
                  <th scope="col" className="px-5 py-4">
                    Nombre
                  </th>

                  <th scope="col" className="px-5 py-4">
                    Rol
                  </th>

                  <th scope="col" className="px-5 py-4">
                    Sede
                  </th>
                </tr>
              </thead>

              <tbody>
                {perfiles.map((perfil) => (
                  <tr
                    key={perfil.id}
                    className="border-t border-slate-200
                      hover:bg-slate-50"
                  >
                    <th
                      scope="row"
                      className="px-5 py-4 font-medium
                        text-ui-text"
                    >
                      {perfil.nombre ?? "Sin nombre"}
                    </th>

                    <td className="px-5 py-4">
                      <span className="inline-block
                        rounded-md border border-blue-200
                        bg-blue-50 px-3 py-1
                        font-medium text-blue-900">
                        {NOMBRE_ROL[perfil.rol]}
                      </span>
                    </td>

                    <td className="px-5 py-4
                      text-ui-text-secondary">
                      {nombreSede(perfil.sede_id)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
