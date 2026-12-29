# Documento de Arquitectura

**Proyecto:** Sistema de Gestión para Gimnasios Multisede
**Grupo:** 102 — Franco Siri, Tomás Avilés, Israel García

---

## 1. Objetivo

Este documento describe cómo está organizado el sistema: qué capas tiene, qué hace cada una, cómo se comunican y dónde se aplican las reglas de seguridad. Sirve como guía para el desarrollo y para justificar las decisiones técnicas tomadas en la [Propuesta](./Propuesta_Proyecto.md).

## 2. Estilo arquitectónico

El sistema es una **aplicación web monolítica en capas**, construida en un único repositorio con Next.js (App Router), y usa **Supabase como Backend as a Service** (base de datos PostgreSQL + autenticación).

Se eligió este estilo porque:

- Un solo proyecto y un solo lenguaje (TypeScript) para front y back (RNF-09).
- El equipo es chico y el plazo es de un cuatrimestre: un monolito es más simple de desarrollar, probar y desplegar que microservicios.
- Supabase resuelve autenticación y seguridad por fila (RLS), que de otra forma habría que programar a mano.

## 3. Vista general

```mermaid
flowchart LR
    subgraph Cliente["Navegador (PC / tablet / celular)"]
        UI["Páginas React<br/>+ Tailwind CSS"]
    end

    subgraph Vercel["Vercel — Next.js (App Router)"]
        MW["Middleware<br/>(sesión y redirección)"]
        SC["Server Components<br/>(páginas)"]
        SA["Server Actions<br/>(validación + escritura)"]
        LIB["lib/<br/>auth · permisos · métricas"]
    end

    subgraph Supabase["Supabase"]
        AUTH["Supabase Auth"]
        DB[("PostgreSQL<br/>tablas + RLS + funciones")]
    end

    UI -- HTTPS --> MW
    MW --> SC
    UI -- formularios --> SA
    SC --> LIB
    SA --> LIB
    LIB -- supabase-js --> AUTH
    LIB -- supabase-js --> DB
    UI -. "cliente browser<br/>(pantalla de Cobros)" .-> DB
```

## 4. Capas y responsabilidades

| Capa | Tecnología | Responsabilidad | Ubicación en el repo |
|---|---|---|---|
| **Presentación** | React + Tailwind CSS | Mostrar pantallas, formularios y tablas. Diseño responsive (RNF-07). | `src/app/**/page.tsx`, `src/components/` |
| **Control de acceso (borde)** | Middleware de Next.js | Refrescar la sesión en cada pedido. Si no hay usuario, redirige a `/login`. | `src/middleware.ts` |
| **Lógica de aplicación** | Server Components y Server Actions | Leer datos para las páginas; validar formularios; verificar el rol antes de escribir. | `src/app/**/actions.ts` |
| **Servicios compartidos** | TypeScript | Obtener usuario y perfil, chequear roles, armar el menú por rol, cálculos del dashboard. | `src/lib/auth.ts`, `src/lib/permisos.ts`, `src/lib/metricas.ts` |
| **Acceso a datos** | `@supabase/ssr` y `supabase-js` | Crear el cliente de Supabase según dónde corre el código (servidor, navegador o admin). | `src/lib/supabase/` |
| **Datos y reglas** | PostgreSQL (Supabase) | Tablas, claves foráneas, restricciones, políticas RLS por rol y funciones SQL. | `supabase/migrations/` |

### 4.1. Clientes de Supabase

| Cliente | Archivo | Cuándo se usa | Permisos |
|---|---|---|---|
| Servidor | `lib/supabase/server.ts` | Páginas y Server Actions | Los del usuario logueado (respeta RLS) |
| Navegador | `lib/supabase/client.ts` | Componentes de cliente (Cobros) | Los del usuario logueado (respeta RLS) |
| Admin | `lib/supabase/admin.ts` | Solo para crear usuarios del personal | Clave secreta, **saltea RLS**. Nunca se usa en el navegador. |

## 5. Módulos y mapeo a carpetas

| Módulo | Ruta | Archivos principales |
|---|---|---|
| 1. Autenticación y Roles | `/login`, `/usuarios` | `app/(auth)/login/`, `app/usuarios/`, `lib/auth.ts`, `lib/permisos.ts`, `middleware.ts` |
| 2. Socios y Sedes | `/socios`, `/socios/[id]`, `/sedes` | `app/socios/`, `app/sedes/`, `components/socios/` |
| 3. Planes | `/planes` | `app/planes/`, `components/planes/` |
| 4. Cobros | `/cobros` | `app/cobros/`, `components/cobros/` |
| 5. Ingreso y Asistencia | `/ingreso` | `app/ingreso/` |
| 6. Dashboard | `/dashboard` | `app/dashboard/`, `lib/metricas.ts` |

El detalle de cada módulo y su estado está en [MODULOS.md](./MODULOS.md).

## 6. Seguridad

La seguridad se aplica en **tres niveles**, de modo que si uno falla los otros siguen protegiendo los datos:

```mermaid
flowchart TB
    A["1 · Middleware<br/>¿Hay sesión? Si no, va a /login"] --> B
    B["2 · Aplicación<br/>requerirRol() en cada página y Server Action<br/>El menú solo muestra lo que el rol puede ver"] --> C
    C["3 · Base de datos (RLS)<br/>Cada consulta se filtra por rol y sede<br/>funciones mi_rol() y mi_sede()"]
```

1. **Middleware** (`src/middleware.ts`): ninguna página se puede abrir sin sesión.
2. **Aplicación** (`src/lib/auth.ts`): `requerirRol([...])` al principio de cada página y de cada Server Action. Se chequea también en las acciones porque se pueden llamar aunque el botón no se vea.
3. **Base de datos** (`supabase/migrations/*politicas*.sql`): políticas RLS. Aunque alguien llame a la API de Supabase directamente, solo obtiene las filas que le corresponden.

### 6.1. Permisos por rol

| Recurso | Admin | Recepción | Profesor | Socio |
|---|---|---|---|---|
| Sedes | Total | Lectura | Lectura | Lectura |
| Planes | Total | Lectura | Lectura | Lectura |
| Socios | Total | Ver, alta y edición **de su sede** | Lectura **de su sede** | Solo su ficha |
| Pagos | Total | Ver y registrar **de su sede** | — | Solo los suyos |
| Asistencias | Total | Ver y registrar **en su sede** | Lectura **de su sede** | Solo las suyas |
| Usuarios (perfiles) | Alta de personal | — | — | — |

### 6.2. Otras medidas

- Comunicación siempre por HTTPS (Vercel y Supabase lo fuerzan) — RNF-03.
- La clave secreta de Supabase solo existe en el servidor (variable `SUPABASE_SECRET_KEY`, sin prefijo `NEXT_PUBLIC_`).
- El login no indica si falló el email o la contraseña, para no dar pistas.
- Los formularios se validan en el servidor (largos, formato de DNI, email, UUID) antes de llegar a la base.

## 7. Flujo de autenticación

```mermaid
sequenceDiagram
    actor U as Usuario
    participant L as /login (Server Action)
    participant A as Supabase Auth
    participant M as Middleware
    participant P as Página
    participant DB as PostgreSQL

    U->>L: email + contraseña
    L->>L: validarCampos()
    L->>A: signInWithPassword()
    A-->>L: sesión (cookies)
    L-->>U: redirect /dashboard
    U->>M: GET /dashboard
    M->>A: getUser() y refresca token
    M->>P: deja pasar
    P->>DB: SELECT perfiles (rol, sede)
    alt rol sin permiso
        P-->>U: redirect a la página de su rol
    else rol con permiso
        P-->>U: página
    end
```

## 8. Modelo de datos

El modelo tiene 6 tablas: `sedes`, `planes`, `socios`, `pagos`, `asistencias` y `perfiles`. El diagrama entidad-relación está en [ESQUEMA_BD.md](./ESQUEMA_BD.md) y la explicación de cada relación en [explicacion de relaciones.md](./explicacion%20de%20relaciones.md).

Los roles internos (Administrador, Recepción, Profesor) se modelan con la tabla **`perfiles`**, que vincula cada usuario de Supabase Auth con su `rol` y su `sede_id`. No se crearon tablas separadas por rol porque comparten los mismos datos (nombre, rol y sede), y así agregar un rol nuevo es sumar un valor a la restricción `CHECK`.

La lógica que tiene que ser atómica se resuelve en la base con funciones SQL:

| Función | Qué hace |
|---|---|
| `mi_rol()`, `mi_sede()` | Devuelven el rol y la sede del usuario logueado. Las usan las políticas RLS. |
| `es_admin()` | Indica si el usuario logueado es administrador. |
| `registrar_pago(...)` | Inserta el pago y actualiza el vencimiento y el estado del socio en una sola transacción. |
| `registrar_pago_idempotente()` | Registra pagos y reconoce reintentos con el mismo UUID de operación. |
| `calcular_nuevo_vencimiento()` | Calcula la renovación según el plan y la fecha vigente. |
| `buscar_socios_cobros()` | Busca socios respetando las políticas RLS. |
| `validar_ingreso()` | Valida el ingreso mediante DNI y registra asistencias autorizadas. |
| `v_socios_morosos` (vista) | Identifica socios morosos según su estado efectivo y vencimiento. |

## 9. Despliegue

```mermaid
flowchart LR
    DEV["Desarrollador<br/>(rama feat/*)"] -- push --> GH["GitHub<br/>repositorio único"]
    GH -- "PR + revisión" --> MAIN["rama main"]
    MAIN -- "vercel --prod" --> VER["Vercel<br/>app Next.js"]
    VER -- "HTTPS" --> SUP["Supabase<br/>PostgreSQL + Auth"]
    DEV -- "migraciones<br/>supabase db push" --> SUP
```

- **Aplicación:** Vercel. Variables de entorno: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` y `SUPABASE_SECRET_KEY`.
- **Base de datos:** Supabase (proyecto compartido del grupo). Los cambios al esquema se hacen siempre con una migración nueva en `supabase/migrations/`.
- **Flujo de trabajo:** una rama por funcionalidad, pull request a `main` y revisión de otro integrante antes de mergear.

## 10. Decisiones de arquitectura

| # | Decisión | Alternativa descartada | Motivo |
|---|---|---|---|
| DA-01 | Monolito con Next.js | Backend separado (Spring Boot / Laravel) | Un solo repo, un lenguaje y un despliegue (RNF-09). |
| DA-02 | Supabase (PostgreSQL + Auth) | Base propia + auth hecha a mano | Auth y RLS ya resueltos; el dominio es relacional. |
| DA-03 | Seguridad por RLS en la base | Solo chequeos en el código | Protege los datos aunque se llame a la API directo. |
| DA-04 | Server Actions para escribir | Route Handlers (API REST) | Menos código: el formulario llama directo a la función del servidor. |
| DA-05 | Una tabla `perfiles` para todos los roles | Una tabla por rol | Comparten los mismos atributos; más simple de consultar. |
| DA-06 | Pago y vencimiento en una función SQL | Dos updates desde el código | Evita que quede el pago cargado sin actualizar al socio. |

## 11. Riesgos de arquitectura y mitigación

| Riesgo | Mitigación |
|---|---|
| Dependencia de Supabase | El esquema es PostgreSQL estándar y está versionado en migraciones; se puede llevar a otro servidor PostgreSQL. |
| Pausa del proyecto por inactividad (plan gratuito) | Uso semanal de la app publicada y respaldo del esquema en el repositorio. |
| Uso indebido de la clave secreta | Solo se usa en `lib/supabase/admin.ts`, en el servidor, y no se commitea (`.env.local` está en `.gitignore`). |


## 12. Integración final

### 12.1. Consistencia de cobros

El flujo actualizado utiliza registrar_pago_idempotente().

Cada operación conserva un UUID para reconocer reintentos.
La tabla pagos incorpora operacion_id y vencimiento_resultante,
ambos opcionales para mantener la compatibilidad histórica.

Un índice único parcial evita repetir el identificador.
El pago y la renovación se realizan en una misma transacción.

Los bloqueos de base de datos protegen la consistencia de las
operaciones. La idempotencia no evita pagos independientes
con identificadores diferentes.

### 12.2. Estado de las membresías

El archivo src/lib/estado-cuota.ts centraliza el cálculo
del estado efectivo de las membresías.

Los módulos de socios, cobros, ingreso y dashboard utilizan
criterios equivalentes de vigencia y morosidad.

La fecha de referencia corresponde a la zona horaria
America/Argentina/Buenos_Aires.

### 12.3. Seguridad del ingreso multisede

La función validar_ingreso utiliza SECURITY DEFINER para
permitir la validación de socios de distintas sedes.

La función comprueba explícitamente el rol del operador
y determina la sede donde se registra la asistencia.

Recepción utiliza su sede asignada y Administración
selecciona la sede correspondiente.

Los ingresos rechazados no generan asistencias.

### 12.4. Accesibilidad y experiencia de usuario

Se incorporaron mejoras de contraste, foco visible,
navegación por teclado, etiquetas accesibles, mensajes
de estado y adaptación a diferentes tamaños de pantalla.

Estas mejoras no constituyen una certificación WCAG.

### 12.5. Verificación y despliegue

La versión integrada local cuenta con 290 pruebas
automatizadas aprobadas en 14 archivos.

Las migraciones adicionales fueron aplicadas de manera
controlada en Supabase el 28/12/2026.

Se verificaron las funciones, permisos y estructuras
incorporadas. Las pruebas funcionales y de seguridad
se ejecutaron mediante transacciones con ROLLBACK.

Se aprobaron 15 verificaciones funcionales y 13 de seguridad.
SEG-08 no fue ejecutada.

La publicación de la versión integrada en Vercel
permanece pendiente de integración y verificación.

Los datos de prueba no deben cargarse sobre la base
compartida de producción.

El respaldo de Git no sustituye un respaldo de PostgreSQL.

El QR permanece pendiente de implementación.
