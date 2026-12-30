
"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requerirRol } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

type DatosSede = {
  nombre: string;
  direccion: string | null;
};

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function validarDatos(formData: FormData): DatosSede | null {
  const nombreOriginal = formData.get("nombre");
  const direccionOriginal = formData.get("direccion");

  if (typeof nombreOriginal !== "string") {
    return null;
  }

  if (
    direccionOriginal !== null &&
    typeof direccionOriginal !== "string"
  ) {
    return null;
  }

  const nombre = nombreOriginal
    .trim()
    .replace(/\s+/g, " ");

  const direccion = (direccionOriginal ?? "")
    .trim()
    .replace(/\s+/g, " ");

  if (
    nombre.length < 2 ||
    nombre.length > 100 ||
    direccion.length > 200
  ) {
    return null;
  }

  return {
    nombre,
    direccion: direccion || null,
  };
}

function informarError(mensaje: string): never {
  redirect(`/sedes?error=${encodeURIComponent(mensaje)}`);
}

function informarExito(mensaje: string): never {
  revalidatePath("/sedes");
  redirect(`/sedes?mensaje=${encodeURIComponent(mensaje)}`);
}

// Registrar una nueva sucursal.
export async function crearSede(formData: FormData) {
  await requerirRol(["admin"]);

  const datos = validarDatos(formData);

  if (!datos) {
    informarError(
      "Ingresá un nombre de entre 2 y 100 caracteres y una dirección de hasta 200 caracteres."
    );
  }

  const supabase = await createClient();

  const { error } = await supabase
    .from("sedes")
    .insert(datos);

  if (error) {
    console.error("Error al crear sede:", error.message);

    informarError(
      "No se pudo registrar la sede. Intentá nuevamente."
    );
  }

  informarExito("La sede fue registrada correctamente.");
}

// Actualizar una sucursal existente.
export async function actualizarSede(formData: FormData) {
  await requerirRol(["admin"]);

  const id = formData.get("id");
  const datos = validarDatos(formData);

  if (typeof id !== "string" || !UUID_REGEX.test(id)) {
    informarError("El identificador de la sede no es válido.");
  }

  if (!datos) {
    informarError(
      "Ingresá un nombre de entre 2 y 100 caracteres y una dirección de hasta 200 caracteres."
    );
  }

  const supabase = await createClient();

  const { data, error } = await supabase
    .from("sedes")
    .update(datos)
    .eq("id", id)
    .select("id");

  if (error) {
    console.error("Error al actualizar sede:", error.message);

    informarError("No se pudo actualizar la sede.");
  }

  if (!data?.length) {
    informarError(
      "No se encontró la sede o no tenés permiso para modificarla."
    );
  }

  informarExito("La sede fue actualizada correctamente.");
}
