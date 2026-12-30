
// Tipos de la base de datos.
// Escritos a mano a partir de supabase/migrations.
// Cuando el proyecto esté vinculado se pueden regenerar
// con: npm run db:types

export type EstadoCuota =
  | "al_dia"
  | "vencido"
  | "suspendido";

export type MetodoPago =
  | "efectivo"
  | "transferencia"
  | "mercadopago";

export type Rol =
  | "admin"
  | "recepcion"
  | "profesor"
  | "socio";

type Tabla<Row, Requeridos extends keyof Row> = {
  Row: Row;
  Insert: Partial<Row> & Pick<Row, Requeridos>;
  Update: Partial<Row>;
  Relationships: [];
};

export type Sede = {
  id: string;
  nombre: string;
  direccion: string | null;
  created_at: string;
};

export type Plan = {
  id: string;
  nombre: string;
  precio: number;
  duracion_dias: number;
  created_at: string;
};

export type Socio = {
  id: string;
  user_id: string | null;
  nombre: string;
  apellido: string;
  dni: string;
  email: string | null;
  telefono: string | null;
  sede_id: string | null;
  plan_id: string | null;
  fecha_vencimiento: string | null;
  estado_cuota: EstadoCuota;
  created_at: string;
};
export type Pago = {
  id: string;
  socio_id: string;
  monto: number;
  metodo_pago: MetodoPago;
  fecha_pago: string;
  periodo_mes: number | null;
  periodo_anio: number | null;
  operacion_id: string | null;
  vencimiento_resultante: string | null;
};

export type Asistencia = {
  id: string;
  socio_id: string;
  sede_id: string | null;
  fecha_hora: string;
};

export type Perfil = {
  id: string;
  nombre: string | null;
  rol: Rol;
  sede_id: string | null;
  created_at: string;
};

// Vista de morosidad.
// Incluye socios sin plan, sede o fecha de vencimiento.

export type SocioMoroso = {
  socio_id: string;
  nombre: string;
  apellido: string;
  dni: string;
  email: string | null;
  telefono: string | null;
  fecha_vencimiento: string | null;
  estado_cuota: EstadoCuota | null;
  sede_id: string | null;
  sede_nombre: string | null;
  plan_nombre: string | null;
  plan_precio: number | null;
  dias_atraso: number | null;
};

export type Database = {
  public: {
    Tables: {
      sedes: Tabla<Sede, "nombre">;

      planes: Tabla<Plan, "nombre" | "precio">;

      socios: Tabla<
        Socio,
        "nombre" | "apellido" | "dni"
      >;

      pagos: Tabla<
        Pago,
        "socio_id" | "monto" | "metodo_pago"
      >;

      asistencias: Tabla<Asistencia, "socio_id">;

      perfiles: Tabla<Perfil, "id" | "rol">;
    };

    Views: {
      v_socios_morosos: {
        Row: SocioMoroso;
        Relationships: [];
      };
    };

    Functions: {
      buscar_socios_cobros: {
        Args: {
          p_busqueda: string;
        };

        Returns: Database["public"]["Tables"]["socios"]["Row"][];
      };

      calcular_nuevo_vencimiento: {
        Args: {
          p_socio_id: string;
        };

        Returns: string;
      };
      registrar_pago_idempotente: {
  Args: {
    p_operacion_id: string;
    p_socio_id: string;
    p_monto: number;
    p_metodo_pago: string;
    p_periodo_mes: number;
    p_periodo_anio: number;
  };

  Returns: {
    success: boolean;
    pago_id: string;
    operacion_id: string;
    nueva_fecha_vencimiento: string;
    reutilizado: boolean;
  };
};
      registrar_pago: {
        Args: {
          p_socio_id: string;
          p_monto: number;
          p_metodo_pago: string;
          p_periodo_mes: number;
          p_periodo_anio: number;
        };

        Returns: {
          success: boolean;
          nueva_fecha_vencimiento: string;
        };
      };
      validar_ingreso: {
        Args: { p_dni: string; p_sede_id: string | null };
        Returns: {
          permitido: boolean;
          motivo: string | null;
          nombre?: string;
          fecha_vencimiento?: string | null;
        };
      };
    };

    Enums: Record<string, never>;

    CompositeTypes: Record<string, never>;
  };
};
