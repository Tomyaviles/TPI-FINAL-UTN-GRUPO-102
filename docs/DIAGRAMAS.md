# Diagramas UML

**Proyecto:** Sistema de Gestión para Gimnasios Multisede
**Grupo:** 102

Los diagramas están hechos en [Mermaid](https://mermaid.js.org/), que GitHub muestra directamente. La arquitectura y el flujo de login están en [ARQUITECTURA.md](./ARQUITECTURA.md) y el diagrama de casos de uso en [CASOS_DE_USO.md](./CASOS_DE_USO.md).

---

## 1. Diagrama de clases (modelo de dominio)

Muestra las entidades del negocio, sus atributos principales, las operaciones que el sistema hace sobre ellas y cómo se relacionan.

```mermaid
classDiagram
    direction LR

    class Sede {
        +UUID id
        +String nombre
        +String direccion
        +crear()
        +actualizar()
    }

    class Plan {
        +UUID id
        +String nombre
        +Decimal precio
        +int duracionDias
        +crear()
        +actualizar()
        +eliminar()
    }

    class Socio {
        +UUID id
        +UUID userId
        +String nombre
        +String apellido
        +String dni
        +String email
        +String telefono
        +Date fechaVencimiento
        +EstadoCuota estadoCuota
        +registrar()
        +actualizar()
        +suspender()
        +esMoroso() bool
        +puedeIngresar() bool
    }

    class Pago {
        +UUID id
        +Decimal monto
        +MetodoPago metodoPago
        +DateTime fechaPago
        +int periodoMes
        +int periodoAnio
        +UUID operacionId
        +Date vencimientoResultante
        +registrar()
    }

    class Asistencia {
        +UUID id
        +DateTime fechaHora
        +registrar()
    }

    class Perfil {
        +UUID id
        +String nombre
        +Rol rol
        +tieneRol(roles) bool
    }

    class EstadoCuota {
        <<enumeration>>
        al_dia
        vencido
        suspendido
    }

    class Rol {
        <<enumeration>>
        admin
        recepcion
        profesor
        socio
    }

    class MetodoPago {
        <<enumeration>>
        efectivo
        transferencia
        mercadopago
    }

    Sede "1" <-- "0..*" Socio : pertenece a
    Plan "1" <-- "0..*" Socio : tiene asignado
    Socio "1" *-- "0..*" Pago : realiza
    Socio "1" *-- "0..*" Asistencia : registra
    Sede "1" <-- "0..*" Asistencia : ocurre en
    Sede "0..1" <-- "0..*" Perfil : trabaja en
    Socio ..> EstadoCuota
    Perfil ..> Rol
    Pago ..> MetodoPago
```

**Notas:**
- La composición (◆) entre `Socio` y `Pago` / `Asistencia` refleja el `ON DELETE CASCADE`: si se borra el socio, se borran sus pagos y asistencias.
- `Perfil` modela a los usuarios internos (Administrador, Recepción, Profesor). El Administrador tiene `sede = null`.
- `Socio.dni` es único y `Plan.duracionDias` vale 30 por defecto.
- `Socio.userId` es opcional (0..1): solo se completa si el socio tiene cuenta en la app (RF-03).

---

## 2. Diagramas de secuencia

### 2.1. Registrar pago (CU-09)

```mermaid
sequenceDiagram
    actor R as Admin / Recepción
    participant UI as Pantalla Cobros
    participant F as registrar_pago_idempotente()
    participant DB as Supabase (PostgreSQL)

    R->>UI: escribe DNI / nombre
    UI->>DB: rpc buscar_socios_cobros()
    Note over DB: RLS según rol y sede
    DB-->>UI: socios encontrados
    R->>UI: selecciona socio
    UI-->>R: vencimiento actual y monto sugerido
    R->>UI: revisa y confirma el pago
    UI->>UI: generar y conservar UUID de operación
    UI->>F: rpc(operacion_id, socio, monto, método, mes, año)
    activate F
    F->>F: validar rol y datos
    F->>DB: bloquear operación y socio
    F->>DB: buscar pago por operacion_id
    alt operación ya registrada
        F->>F: verificar coincidencia de datos
        F-->>UI: resultado original sin duplicar pago
    else operación nueva
        F->>F: calcular_nuevo_vencimiento(socio)
        F->>DB: INSERT pago con UUID y vencimiento resultante
        F->>DB: UPDATE socio y estado al_dia
        F-->>UI: confirmación y nueva fecha
    end
    deactivate F
    UI-->>R: resultado del cobro
    UI->>DB: consultar v_socios_morosos
    DB-->>UI: listado actualizado
    Note over UI,DB: Ante error SQL se revierte la transacción
    Note over UI,F: Un reintento conserva el mismo UUID
```

### 2.2. Validar ingreso en puerta (CU-11)

```mermaid
sequenceDiagram
    actor S as Socio
    actor R as Admin / Recepción
    participant UI as Pantalla Ingreso
    participant F as validar_ingreso()
    participant DB as Supabase (PostgreSQL)

    S->>R: proporciona su DNI
    R->>UI: ingresa DNI y confirma
    UI->>F: rpc(dni, sede_id)
    activate F
    F->>F: validar rol y determinar sede
    Note over F: Recepción utiliza su sede asignada
    F->>DB: buscar socio por DNI
    alt socio inexistente
        F-->>UI: ingreso denegado y motivo
    else socio encontrado
        DB-->>F: estado y vencimiento
        alt al_dia y vencimiento vigente
            F->>DB: INSERT asistencia
            F-->>UI: ingreso permitido
        else cuota no habilitada
            F-->>UI: ingreso denegado y motivo
        end
    end
    deactivate F
    UI-->>R: mostrar resultado mediante texto y color
    R-->>S: informar resultado
```

### 2.3. Registrar socio (CU-05)

```mermaid
sequenceDiagram
    actor U as Admin / Recepción
    participant F as Formulario Socios
    participant SA as crearSocio() (Server Action)
    participant DB as Supabase (PostgreSQL)

    U->>F: completa datos y envía
    F->>SA: FormData
    SA->>SA: requerirRol()
    SA->>SA: validarDatos() (DNI 7-8 dígitos, email, largos)
    alt datos inválidos
        SA-->>U: "Los datos del socio no son válidos"
    else datos válidos
        SA->>DB: INSERT socios
        alt DNI repetido (23505)
            DB-->>SA: error UNIQUE
            SA-->>U: "Ya existe un socio con ese DNI"
        else OK
            DB-->>SA: OK
            SA-->>U: "Socio registrado correctamente"
        end
    end
```

---

## 3. Diagramas de actividades

### 3.1. Control de ingreso (CU-11)

```mermaid
flowchart TD
    A([Inicio: llega el socio]) --> B[Ingresar DNI]
    B --> C[Ejecutar validar_ingreso]
    C --> D{¿Rol y sede autorizados?}
    D -- No --> E[Mostrar error de autorización]
    E --> Z([Fin])
    D -- Sí --> F{¿Existe el socio?}
    F -- No --> G[Informar socio no encontrado]
    G --> Z
    F -- Sí --> H{¿Estado al_dia y vencimiento vigente?}
    H -- No --> I[Mostrar acceso denegado y motivo]
    I --> J{¿Regulariza la cuota?}
    J -- No --> Z
    J -- Sí --> K[Registrar pago CU-09]
    K --> B
    H -- Sí --> L[Registrar asistencia en base de datos]
    L --> M[Mostrar acceso permitido]
    M --> Z
```

### 3.2. Registro de pago y renovación (CU-09)

```mermaid
flowchart TD
    A([Inicio]) --> B[Buscar socio]
    B --> C{¿Se encontró?}
    C -- No --> B
    C -- Sí --> D[Seleccionar socio]
    D --> E[Proponer monto según plan]
    E --> F[Revisar y confirmar datos]
    F --> G[Generar y conservar UUID de operación]
    G --> H[Ejecutar cobro idempotente]
    H --> I{¿Operación ya registrada?}
    I -- Sí --> J[Validar datos y recuperar resultado original]
    I -- No --> K[Calcular nuevo vencimiento]
    K --> L[Registrar pago y actualizar membresía]
    J --> M{¿Resultado exitoso?}
    L --> M
    M -- Sí --> N[Mostrar confirmación y actualizar morosos]
    M -- No --> O[Informar error y conservar operación pendiente]
    O --> P{¿Reintentar?}
    P -- Sí --> H
    P -- No --> Z([Fin])
    N --> Z
```

### 3.3. Ciclo de vida del estado efectivo de cuota

```mermaid
stateDiagram-v2
    [*] --> sin_vencimiento : alta sin fecha de vencimiento
    [*] --> al_dia : alta con membresía vigente
    sin_vencimiento --> al_dia : registra pago
    al_dia --> vence_hoy : llega la fecha de vencimiento
    vence_hoy --> vencido : pasa la fecha de vencimiento
    vence_hoy --> al_dia : registra pago
    vencido --> al_dia : registra pago
    al_dia --> suspendido : admin suspende
    vence_hoy --> suspendido : admin suspende
    vencido --> suspendido : admin suspende
    sin_vencimiento --> suspendido : admin suspende
    suspendido --> al_dia : registra pago válido
```

**Aclaraciones:**

- El diagrama representa estados efectivos de la membresía.
- Los estados persistidos son al_dia, vencido y suspendido.
- vence_hoy y sin_vencimiento se calculan a partir de los datos.
- Los cambios derivados del calendario no implican necesariamente
  una actualización automática de la columna estado_cuota.
- Los estados nulos o no reconocidos no habilitan el ingreso.
- El control de ingreso implementado utiliza DNI. El QR queda
  fuera del flujo actualmente implementado.
- Los atributos operacionId y vencimientoResultante de Pago son
  opcionales para mantener la compatibilidad con pagos históricos.
- La idempotencia protege los reintentos que conservan el mismo
  identificador de operación.
- Los diagramas describen la versión integrada.
- Las migraciones adicionales fueron aplicadas y verificadas
  en Supabase el 28/12/2026.
- La aplicación integrada fue publicada en Vercel el 30/12/2026.
