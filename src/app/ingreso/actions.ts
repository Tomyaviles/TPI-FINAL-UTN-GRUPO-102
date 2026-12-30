"use server";

import { requerirRol } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

// Resultado que se muestra en la pantalla de ingreso.
// permitido = null cuando todavía no se validó nadie o hubo un error.
export type EstadoIngreso = {
  permitido: boolean | null;
  mensaje: string;
  dni: string;
  nombre: string | null;
  vencimiento: string | null;
};

function conError(dni: string, mensaje: string): EstadoIngreso {
  return { permitido: null, mensaje, dni, nombre: null, vencimiento: null };
}

// Valida el DNI en la puerta y, si puede entrar, registra la asistencia (RF-11, RF-12).
// Toda la regla está en la función validar_ingreso() de la base.
export async function validarIngreso(
  _estadoAnterior: EstadoIngreso,
  formData: FormData
): Promise<EstadoIngreso> {
  await requerirRol(["admin", "recepcion"]);

  const dni = String(formData.get("dni") ?? "").trim();
  // Solo lo manda el admin; para recepción la base usa su propia sede
  const sedeId = String(formData.get("sede_id") ?? "") || null;

  if (!/^\d{7,8}$/.test(dni)) {
    return conError(dni, "El DNI tiene que tener 7 u 8 números, sin puntos.");
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("validar_ingreso", {
    p_dni: dni,
    p_sede_id: sedeId,
  });

  if (error || !data) {
    console.error("Error al validar el ingreso:", error?.message);
    return conError(dni, "No se pudo validar el ingreso. Probá de nuevo.");
  }

  return {
    permitido: data.permitido,
    mensaje: data.permitido ? "Puede ingresar." : (data.motivo ?? "No puede ingresar."),
    dni,
    nombre: data.nombre ?? null,
    vencimiento: data.fecha_vencimiento ?? null,
  };
}
