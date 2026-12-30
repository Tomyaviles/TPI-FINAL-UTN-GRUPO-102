# Esquema de base de datos

**Proyecto:** Sistema de Gestión para Gimnasios Multisede
**Grupo:** 102
**Motor de base de datos:** PostgreSQL (Supabase)

## 1. Modelo entidad-relación

```mermaid
erDiagram
    SEDES ||--o{ SOCIOS : "pertenece a"
    SEDES ||--o{ ASISTENCIAS : "registra en"
    PLANES ||--o{ SOCIOS : "tiene asignado"
    SOCIOS ||--o{ PAGOS : "realiza"
    SOCIOS ||--o{ ASISTENCIAS : "registra"
    SEDES |o--o{ PERFILES : "trabaja en"

    SEDES {
        uuid id PK
        string nombre
        string direccion
        datetime created_at
    }

    PLANES {
        uuid id PK
        string nombre
        decimal precio
        int duracion_dias
        datetime created_at
    }

    SOCIOS {
        uuid id PK
        uuid user_id FK
        string nombre
        string apellido
        string dni UK
        string email
        string telefono
        uuid sede_id FK
        uuid plan_id FK
        date fecha_vencimiento
        string estado_cuota
        datetime created_at
    }

    PAGOS {
        uuid id PK
        uuid socio_id FK
        decimal monto
        string metodo_pago
        datetime fecha_pago
        int periodo_mes
        int periodo_anio
        uuid operacion_id UK "Opcional"
        date vencimiento_resultante "Opcional"
    }

    ASISTENCIAS {
        uuid id PK
        uuid socio_id FK
        uuid sede_id FK
        datetime fecha_hora
    }

    PERFILES {
        uuid id PK
        string nombre
        string rol
        uuid sede_id FK
        datetime created_at
    }
```

## 2. Responsabilidad de las entidades

| Entidad | Responsabilidad |
|---|---|
| sedes | Administrar las sucursales del gimnasio. |
| planes | Definir los planes, precios y duraciones. |
| socios | Gestionar los datos personales y las membresías. |
| pagos | Registrar los cobros y las renovaciones. |
| asistencias | Registrar los ingresos autorizados. |
| perfiles | Gestionar los perfiles, roles y sedes de los usuarios. |

## 3. Ampliación de la tabla pagos

La migración de idempotencia incorpora los siguientes campos:

| Campo | Tipo PostgreSQL | Admite NULL | Descripción |
|---|---|---|---|
| operacion_id | UUID | Sí | Identificador de una operación de cobro. Permite reconocer reintentos de la misma operación. |
| vencimiento_resultante | DATE | Sí | Fecha de vencimiento obtenida como resultado del pago registrado. |

Ambos campos admiten valores nulos para conservar la compatibilidad
con los pagos históricos y con la función de cobro anterior.

### 3.1. Índice de unicidad

Se incorpora el índice único parcial:

```sql
CREATE UNIQUE INDEX IF NOT EXISTS ux_pagos_operacion_id
ON public.pagos (operacion_id)
WHERE operacion_id IS NOT NULL;
```

Este índice impide registrar más de un pago con el mismo
identificador de operación.

No impide registrar pagos independientes con identificadores
diferentes.

## 4. Funciones de base de datos

| Función | Responsabilidad |
|---|---|
| mi_rol | Obtener el rol del usuario autenticado. |
| mi_sede | Obtener la sede asignada al usuario. |
| buscar_socios_cobros | Buscar socios para el módulo de cobros, respetando RLS. |
| calcular_nuevo_vencimiento | Calcular la renovación según la fecha vigente y la duración del plan. |
| registrar_pago | Registrar un pago y actualizar la membresía mediante una operación atómica. |
| registrar_pago_idempotente | Registrar un cobro evitando duplicaciones por reintentos con el mismo identificador. |
| validar_ingreso | Validar el ingreso mediante DNI y registrar la asistencia cuando corresponda. |

La función registrar_pago se conserva por compatibilidad.
El flujo actualizado de cobros utiliza registrar_pago_idempotente.

## 5. Vista de socios morosos

La vista public.v_socios_morosos centraliza la consulta de
socios que requieren regularizar su membresía.

Incluye socios con:

- Estado de cuota vencido.
- Estado de cuota suspendido.
- Fecha de vencimiento anterior a la fecha actual.
- Fecha de vencimiento ausente.
- Estado de cuota nulo o no reconocido.

La vista utiliza security_invoker para respetar las políticas
de seguridad del usuario que realiza la consulta.

Los días de atraso no pueden ser negativos.
Cuando no existe fecha de vencimiento, el atraso es NULL.

## 6. Consistencia de las membresías

Los estados persistidos de cuota son:

- al_dia
- vencido
- suspendido

La aplicación calcula adicionalmente los siguientes estados
efectivos para visualización y filtrado:

- vence_hoy
- sin_vencimiento

Estos estados efectivos no requieren incorporar nuevos valores
a la columna estado_cuota.

Un socio puede ingresar cuando su estado es al_dia y su fecha
de vencimiento es igual o posterior a la fecha actual.

Los estados nulos o no reconocidos no habilitan el ingreso.

Las operaciones de cobro, morosidad e ingreso utilizan la zona
horaria America/Argentina/Buenos_Aires.

## 7. Seguridad e integridad

- Autenticación mediante Supabase Auth.
- Autorización mediante roles y políticas Row Level Security.
- Validación de permisos en las operaciones de base de datos.
- Validación de importes, métodos de pago y períodos.
- Bloqueo de registros durante las operaciones de cobro.
- Registro atómico del pago y actualización de la membresía.
- Identificadores únicos para reintentos de cobro.
- Control de acceso mediante DNI.
- Registro de asistencia únicamente cuando el ingreso es autorizado.

La función validar_ingreso utiliza SECURITY DEFINER con
validaciones explícitas de rol y sede para permitir el ingreso
de socios en distintas sucursales.

## 8. Migraciones

| Archivo | Finalidad |
|---|---|
| esquema_inicial.sql | Creación del esquema base. |
| 20261012120000_politicas_admin.sql | Políticas de administración. |
| 20261013120000_politicas_por_rol.sql | Permisos según el rol. |
| 20261207150000_logica_cobros.sql | Lógica inicial de cobros. |
| 20261221120000_validar_ingreso.sql | Validación de ingreso mediante DNI. |
| 20261222223000_busqueda_socios.sql | Búsqueda de socios para cobros. |
| 20261222231000_correccion_morosidad.sql | Actualización de la vista de morosos. |
| 20261222231500_validacion_cobros.sql | Validaciones y consistencia de cobros. |
| 20261223213000_idempotencia_cobros.sql | Prevención de cobros duplicados por reintentos. |
| 20261230120000_solo_admin_suspende.sql | Solo el administrador puede suspender socios (RN-12). |

## 9. Verificación y estado de implementación

La versión integrada del proyecto fue verificada localmente
mediante:

- TypeScript sin errores.
- ESLint sin errores.
- 303 pruebas automatizadas aprobadas.
- 14 archivos de pruebas aprobados.

El presente documento describe el esquema de la versión
integrada, cuyas migraciones adicionales fueron aplicadas
en Supabase el 28/12/2026.

Se verificó la instalación de:

- Función validar_ingreso.
- Vista v_socios_morosos actualizada.
- Funciones de validación de cobros.
- Función registrar_pago_idempotente.
- Columnas operacion_id y vencimiento_resultante.
- Índice único parcial ux_pagos_operacion_id.

Las migraciones se probaron inicialmente dentro de una
transacción con ROLLBACK y posteriormente se aplicaron
mediante una transacción confirmada.

Las pruebas posteriores registraron 15 verificaciones
funcionales y 13 de seguridad aprobadas.
SEG-08 no fue ejecutada.

Después de las pruebas se verificaron los siguientes conteos:

| Tabla | Registros |
|---|---:|
| sedes | 2 |
| planes | 3 |
| socios | 15 |
| pagos | 12 |
| asistencias | 6 |
| perfiles | 6 |
| Total | 44 |

No se detectaron socios ni planes temporales de prueba.

Los conteos coinciden con los registrados previamente,
aunque no constituyen una comprobación exhaustiva
de la integridad de todos los datos.

Se conservaron respaldos parciales de datos y estructuras.
No se dispone de un respaldo completo mediante pg_dump
validado mediante restauración.

Las migraciones fueron aplicadas mediante SQL Editor.
El historial de migraciones de la CLI debe conciliarse
antes de ejecutar futuras operaciones de db push.

## 10. Documentación relacionada

- [Arquitectura](./ARQUITECTURA.md)
- [Diagramas UML](./DIAGRAMAS.md)
- [Reglas de negocio](./REGLAS_NEGOCIO.md)
- [Casos de uso](./CASOS_DE_USO.md)
- [Módulos](./MODULOS.md)
- [Trazabilidad](./TRAZABILIDAD.md)
