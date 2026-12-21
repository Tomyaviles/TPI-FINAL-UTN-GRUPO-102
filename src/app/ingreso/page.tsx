import { requerirRol } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import MiCuota from "@/components/ingreso/MiCuota";
import PantallaIngreso from "@/components/ingreso/PantallaIngreso";

// Módulo 5: control de ingreso en la puerta (RF-11, RF-12).
// Recepción y admin validan el DNI; el socio ve el estado de su cuota.
export default async function IngresoPage() {
  const perfil = await requerirRol(["admin", "recepcion", "socio"]);

  if (perfil.rol === "socio") {
    return (
      <div>
        <h1 className="text-2xl font-bold">Mi cuota</h1>
        <MiCuota />
      </div>
    );
  }

  const supabase = await createClient();
  const { data: sedes } = await supabase.from("sedes").select("*").order("nombre");

  // Recepción registra en su sede; el admin elige en cuál
  const sedeRecepcion = sedes?.find((s) => s.id === perfil.sede_id);
  const nombreSede = perfil.rol === "recepcion" ? (sedeRecepcion?.nombre ?? "tu sede") : null;

  return (
    <div>
      <h1 className="text-2xl font-bold">Control de ingreso</h1>
      <p className="mt-1 mb-6 text-sm text-slate-500">
        Escribí el DNI y apretá Enter. Si puede entrar, la asistencia queda registrada.
      </p>
      <PantallaIngreso sedes={sedes ?? []} nombreSede={nombreSede} />
    </div>
  );
}
