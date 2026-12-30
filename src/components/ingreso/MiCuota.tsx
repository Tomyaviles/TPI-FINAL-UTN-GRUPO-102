import { createClient } from "@/lib/supabase/server";
import { esMoroso, hoyComoTexto } from "@/lib/metricas";

// Lo que ve el socio en Ingreso: si su cuota está al día y hasta cuándo.
// Por RLS, la consulta solo devuelve la ficha vinculada a su usuario.
export default async function MiCuota() {
  const supabase = await createClient();
  const { data: socio } = await supabase
    .from("socios")
    .select("id, nombre, sede_id, plan_id, estado_cuota, fecha_vencimiento")
    .maybeSingle();

  if (!socio) {
    return (
      <p className="mt-4 text-sm text-slate-600">
        Tu usuario no está vinculado a una ficha de socio. Consultá en recepción.
      </p>
    );
  }

  const alDia = !esMoroso(socio, hoyComoTexto());

  return (
    <div className="mt-4 max-w-md rounded border border-slate-200 bg-white p-4">
      <p className="text-lg font-semibold">Hola, {socio.nombre}</p>
      <p className={`mt-2 font-bold ${alDia ? "text-green-700" : "text-red-700"}`}>
        {alDia ? "Tu cuota está al día" : "Tu cuota no está al día"}
      </p>
      {socio.fecha_vencimiento && (
        <p className="mt-1 text-sm text-slate-600">
          Vence el {socio.fecha_vencimiento.split("-").reverse().join("/")}
        </p>
      )}
      <p className="mt-3 text-sm text-slate-500">Para entrar, decí tu DNI en recepción.</p>
    </div>
  );
}
