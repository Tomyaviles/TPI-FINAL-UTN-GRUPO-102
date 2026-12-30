# Catálogo de Reglas de Negocio

**Proyecto:** Sistema de Gestión para Gimnasios Multisede
**Grupo:** 102

Una regla de negocio es una condición del dominio que el sistema tiene que respetar siempre, sin importar desde qué pantalla se opere. Para cada regla se indica **dónde se hace cumplir**:

- **BD:** restricción o política en PostgreSQL (`supabase/migrations/`).
- **App:** validación en el código (Server Actions o `src/lib/`).
- **UI:** la interfaz no muestra la opción (solo como ayuda, nunca como única protección).

---

## 1. Usuarios, roles y sedes

| ID | Regla | Dónde se cumple | RF |
|---|---|---|---|
| **RN-01** | Ninguna pantalla del sistema se puede usar sin iniciar sesión. | App: `middleware.ts` | RF-01 |
| **RN-02** | Cada usuario tiene **un solo rol**: `admin`, `recepcion`, `profesor` o `socio`. | BD: `CHECK` en `perfiles.rol` | RF-02 |
| **RN-03** | Recepción y Profesor **deben** estar asignados a una sede. El Administrador no tiene sede (`NULL`), porque gestiona todas. | App: `usuarios/actions.ts` · BD: `perfiles.sede_id` | RF-02, RF-04 |
| **RN-04** | Solo el Administrador crea usuarios del personal y gestiona sedes y planes. | App: `requerirRol(["admin"])` · BD: políticas `admin_todo_*` | RF-02, RF-04, RF-07 |
| **RN-05** | Agregar una sede nueva es cargar un registro; no requiere cambios en el código. | BD: tabla `sedes` | RNF-06 |

## 2. Planes

| ID | Regla | Dónde se cumple | RF |
|---|---|---|---|
| **RN-06** | Todo plan tiene nombre, un **precio mayor a 0** y una **duración en días entera y mayor a 0** (30 por defecto). | App: `planes/actions.ts` · BD: `DEFAULT 30` | RF-07 |
| **RN-07** | No se puede eliminar un plan que tenga socios asociados. | BD: clave foránea `socios.plan_id` (error 23503) | RF-07 |

## 3. Socios

| ID | Regla | Dónde se cumple | RF |
|---|---|---|---|
| **RN-08** | El **DNI es único**: no puede haber dos socios con el mismo. Debe tener 7 u 8 dígitos. | BD: `UNIQUE` · App: `socios/actions.ts` | RF-05 |
| **RN-09** | Nombre y apellido son obligatorios (entre 2 y 100 caracteres). Email y teléfono son opcionales, pero si se carga un email debe tener formato válido. | BD: `NOT NULL` · App: `validarDatos()` | RF-05 |
| **RN-10** | Un socio se puede dar de alta **sin cuenta de usuario**; la cuenta se crea solo si va a usar la app. | BD: `socios.user_id` admite `NULL` | RF-03 |
| **RN-11** | Recepción y Profesor acceden a los datos autorizados de su sede según sus permisos. La validación de ingreso multisede constituye la excepción definida en RN-21. | BD: RLS y validar_ingreso() | RF-02, RF-06, RF-12 |
| **RN-12** | Solo el Administrador puede **suspender** a un socio o sacarle la suspensión desde la ficha. Registrar un pago válido también lo reactiva (RN-16). | BD: trigger `controlar_suspension` · App: `socios/actions.ts` · UI: opción y botón solo para admin | RF-05 |
| **RN-13** | Los estados persistidos son al_dia, vencido y suspendido. La aplicación calcula también los estados efectivos vence_hoy y sin_vencimiento. | App: lib/estado-cuota.ts y socios/actions.ts | RF-05, RF-10 |

## 4. Cobros y morosidad

| ID | Regla | Dónde se cumple | RF |
|---|---|---|---|
| **RN-14** | Es moroso todo socio con estado distinto de al_dia, incluso nulo o no reconocido, o con vencimiento ausente o anterior a hoy. No puede ingresar al gimnasio. | BD: v_socios_morosos; App: lib/estado-cuota.ts | RF-10, RF-11 |
| **RN-15** | Todo pago registra socio, importe positivo válido, método autorizado y período válido. Los métodos permitidos son efectivo, transferencia y mercadopago. | BD: funciones de cobro; App: validaciones de cobros | RF-08 |
| **RN-16** | El pago y la actualización de la membresía se realizan en una misma transacción. El vencimiento se calcula según la duración del plan y la fecha vigente. Si el socio estaba suspendido, el pago lo reactiva. Ante un error se revierte la operación. | BD: registrar_pago_idempotente(), registrar_pago() y calcular_nuevo_vencimiento() | RF-09 |
| **RN-17** | El monto sugerido al cobrar es el precio del plan del socio; el operador lo puede modificar. | UI: `PantallaCobros.tsx` | RF-08 |
| **RN-18** | Si se borra un socio, se borran también sus pagos y asistencias. | BD: `ON DELETE CASCADE` | RNF-04 |

## 5. Ingreso y asistencia

| ID | Regla | Dónde se cumple | RF |
|---|---|---|---|
| **RN-19** | Se permite el ingreso únicamente si el socio existe, su estado es al_dia y posee una fecha de vencimiento igual o posterior a hoy. | BD: validar_ingreso() | RF-11 |
| **RN-20** | Cada ingreso autorizado se registra con el socio, la **sede donde ocurre** y la fecha y hora exactas. Un ingreso rechazado no se registra. | BD: `validar_ingreso()` registra la asistencia solo si el ingreso es válido | RF-12 |
| **RN-21** | Un socio habilitado puede ingresar a cualquier sede. Recepción registra el ingreso en su sede asignada y Administración selecciona la sede correspondiente. | BD: validar_ingreso() con validación de rol y sede | RF-12, RNF-06 |
| **RN-22** | La validación en puerta no debe requerir más de 2 acciones del recepcionista. | UI: pantalla `/ingreso` | RNF-08 |

## 6. Indicadores

| ID | Regla | Dónde se cumple | RF |
|---|---|---|---|
| **RN-23** | Un socio activo tiene estado al_dia y fecha de vencimiento igual o posterior a hoy. Incluye las membresías que vencen hoy. | App: lib/estado-cuota.ts y lib/metricas.ts | RF-14 |
| **RN-24** | La recaudación mensual corresponde a los pagos realizados dentro del mes calendario actual, utilizando la zona horaria de Argentina. | App: lib/metricas.ts y dashboard | RF-14 |
| **RN-25** | **Deuda de morosos** = una cuota (precio del plan) por cada socio moroso. Si no tiene plan cuenta como moroso pero suma $0. | App: `calcularMorosos()` | RF-14 |


## 7. Integridad de las operaciones

| ID | Regla | Dónde se cumple | RF |
|---|---|---|---|
| **RN-26** | Un reintento con el mismo identificador de operación y los mismos datos no debe generar un segundo pago ni extender nuevamente la membresía. | BD: registrar_pago_idempotente() e índice ux_pagos_operacion_id | RF-08, RF-09 |
| **RN-27** | No se puede renovar una membresía si el socio carece de un plan con duración válida. | BD: calcular_nuevo_vencimiento() | RF-09 |
| **RN-28** | Los cálculos de vencimiento, morosidad e ingreso utilizan la fecha correspondiente a America/Argentina/Buenos_Aires. | BD: funciones y vistas; App: lib/estado-cuota.ts | RF-09, RF-10, RF-11, RF-14 |

La idempotencia protege los reintentos con el mismo UUID.
No impide pagos independientes con identificadores diferentes.

Estas reglas describen la versión integrada del proyecto.
Las migraciones adicionales fueron instaladas y verificadas
en la base de datos compartida el 28/12/2026.

Las reglas de cobro, renovación, idempotencia, ingreso
y autorización fueron incluidas en las pruebas automatizadas
y las verificaciones SQL de integración.

Las pruebas realizadas no constituyen una demostración
exhaustiva de todos los escenarios posibles de concurrencia.
