
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { paginaInicio } from "@/lib/permisos";
import type { Perfil, Rol } from "@/types/database";

// Obtiene el usuario autenticado y evita consultas
// repetidas durante el mismo renderizado del servidor.
export const obtenerUsuario = cache(async () => {
  const supabase = await createClient();

  const { data } = await supabase.auth.getUser();

  return data.user;
});

// Obtiene el perfil del usuario autenticado.
// El resultado se reutiliza dentro de la misma solicitud
// de renderizado, sin compartir datos entre usuarios.
export const obtenerPerfil = cache(
  async (): Promise<Perfil | null> => {
    const usuario = await obtenerUsuario();

    if (!usuario) return null;

    const supabase = await createClient();

    const { data, error } = await supabase
      .from("perfiles")
      .select("*")
      .eq("id", usuario.id)
      .single();

    if (error) {
      console.error(
        "No se pudo leer el perfil:",
        error.message
      );

      return null;
    }

    return data;
  }
);

// Comprueba si el usuario tiene alguno de los roles permitidos.
export function tieneRol(
  perfil: Perfil | null,
  roles: Rol[]
) {
  if (!perfil) return false;

  return roles.includes(perfil.rol);
}

// Comprueba si el usuario es administrador.
export function esAdmin(perfil: Perfil | null) {
  return tieneRol(perfil, ["admin"]);
}

// Protege las páginas y operaciones según el rol del usuario.
export async function requerirRol(roles: Rol[]) {
  const perfil = await obtenerPerfil();

  if (!perfil) {
    redirect("/inicio");
  }

  if (!tieneRol(perfil, roles)) {
    redirect(paginaInicio(perfil.rol));
  }

  return perfil;
}
