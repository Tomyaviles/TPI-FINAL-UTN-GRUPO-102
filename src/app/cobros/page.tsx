
import { requerirRol } from "@/lib/auth";
import PantallaCobros from "@/components/cobros/PantallaCobros";

export default async function CobrosPage() {
  const perfil = await requerirRol(["admin", "recepcion"]);

  return (
    <PantallaCobros
      key={perfil.id}
      usuarioId={perfil.id}
    />
  );
}
