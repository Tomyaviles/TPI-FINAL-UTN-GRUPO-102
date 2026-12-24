
import type {
  Database,
  EstadoCuota,
} from "@/types/database";

// Información del plan necesaria para registrar un cobro.
export type PlanCobro = {
  nombre: string | null;
  precio: number | null;
  duracion_dias: number | null;
};

// Información del socio necesaria para registrar un cobro.
export type SocioCobro = {
  id: string;
  nombre: string;
  apellido: string;
  dni: string;
  fecha_vencimiento: string | null;
  estado_cuota: EstadoCuota | null;
  planes: PlanCobro | null;
};

// Fila de la vista de morosidad.
export type Moroso =
  Database["public"]["Views"]["v_socios_morosos"]["Row"];
