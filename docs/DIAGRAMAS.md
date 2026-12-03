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
    actor R as Recepción
    participant UI as Pantalla Cobros
    participant DB as Supabase (PostgreSQL)
    participant F as registrar_pago()

    R->>UI: escribe DNI / nombre
    UI->>DB: SELECT socios (con su plan)
    Note over DB: RLS: solo socios de la sede de Recepción
    DB-->>UI: socios encontrados
    R->>UI: selecciona socio
    UI-->>R: vencimiento actual + monto sugerido (precio del plan)
    R->>UI: confirma monto y método de pago
    UI->>F: rpc(socio, monto, método, mes, año)
    activate F
    F->>F: calcular_nuevo_vencimiento(socio)
    F->>DB: INSERT pagos
    F->>DB: UPDATE socios (vencimiento, 'al_dia')
    alt todo OK
        F-->>UI: success + nueva fecha
        UI-->>R: "Pago registrado"
        UI->>DB: SELECT v_socios_morosos
        DB-->>UI: morosos actualizados
    else error
        F-->>UI: error (se revierte todo)
        UI-->>R: mensaje de error
    end
    deactivate F
```

### 2.2. Validar ingreso en puerta (CU-11)

```mermaid
sequenceDiagram
    actor S as Socio
    actor R as Recepción
    participant UI as Pantalla Ingreso
    participant DB as Supabase (PostgreSQL)

    S->>R: da su DNI / muestra QR
    R->>UI: ingresa DNI (acción 1)
    UI->>DB: buscar socio por DNI
    Note over DB: RLS + índice UNIQUE en dni (RNF-01 ≤ 500 ms)
    alt no existe
        DB-->>UI: sin resultados
        UI-->>R: 🔴 "Socio no encontrado"
    else existe
        DB-->>UI: socio (estado, vencimiento)
        alt al_dia y vencimiento >= hoy
            UI->>DB: INSERT asistencias (socio, sede de recepción, ahora)
            UI-->>R: 🟢 "Acceso permitido"
            R-->>S: puede pasar
        else vencido o suspendido
            UI-->>R: 🔴 "Acceso denegado" + motivo
            R-->>S: debe regularizar la cuota
            opt cobrar en el momento (acción 2)
                R->>UI: ir a Cobros (CU-09)
            end
        end
    end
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
    A([Inicio: llega el socio]) --> B[Recepción ingresa DNI o escanea QR]
    B --> C{¿Existe el socio?}
    C -- No --> D[Mostrar cartel rojo:<br/>Socio no encontrado]
    D --> Z([Fin])
    C -- Sí --> E{¿Estado = suspendido?}
    E -- Sí --> F[Mostrar cartel rojo:<br/>Socio suspendido]
    F --> Z
    E -- No --> G{¿Vencimiento >= hoy<br/>y estado al_dia?}
    G -- No --> H[Mostrar cartel rojo:<br/>Cuota vencida]
    H --> I{¿Paga en el momento?}
    I -- Sí --> J[Registrar pago - CU-09]
    J --> K
    I -- No --> Z
    G -- Sí --> K[Mostrar cartel verde:<br/>Acceso permitido]
    K --> L[Registrar asistencia<br/>socio + sede + fecha/hora]
    L --> Z
```

### 3.2. Registro de pago y renovación (CU-09)

```mermaid
flowchart TD
    A([Inicio]) --> B[Buscar socio por DNI o nombre]
    B --> C{¿Se encontró?}
    C -- No --> B
    C -- Sí --> D[Seleccionar socio]
    D --> E[Sistema propone monto = precio del plan]
    E --> F[Operador confirma monto y método de pago]
    F --> G[Registrar pago con período mes/año]
    G --> H[Calcular nuevo vencimiento<br/>+ duración del plan]
    H --> I[Socio pasa a al_dia]
    I --> J{¿Se guardó todo?}
    J -- No --> K[Revertir y mostrar error]
    K --> Z([Fin])
    J -- Sí --> L[Mostrar confirmación<br/>y actualizar morosos]
    L --> Z
```

### 3.3. Ciclo de vida del estado de cuota

```mermaid
stateDiagram-v2
    [*] --> al_dia : alta del socio
    al_dia --> vencido : pasa la fecha de vencimiento
    vencido --> al_dia : registra pago
    al_dia --> suspendido : admin suspende
    vencido --> suspendido : admin suspende
    suspendido --> al_dia : registra pago o admin reactiva
```
