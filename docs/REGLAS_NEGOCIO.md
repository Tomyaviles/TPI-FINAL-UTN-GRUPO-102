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
| **RN-11** | Recepción y Profesor solo ven y operan sobre socios, pagos y asistencias **de su propia sede**. | BD: políticas RLS con `mi_sede()` | RF-02, RF-06 |
| **RN-12** | Solo el Administrador puede **suspender** a un socio. | App: `suspenderSocio()` con `requerirRol(["admin"])` · UI: botón solo para admin | RF-05 |
| **RN-13** | El estado de la cuota solo puede ser `al_dia`, `vencido` o `suspendido`. Un socio nuevo empieza `al_dia`. | App: `ESTADOS` en `socios/actions.ts` · BD: `DEFAULT 'al_dia'` | RF-05, RF-10 |

## 4. Cobros y morosidad

| ID | Regla | Dónde se cumple | RF |
|---|---|---|---|
| **RN-14** | Un **moroso** es un socio con cuota `vencido` o `suspendido`, o cuya `fecha_vencimiento` ya pasó o no está cargada. Un moroso **no puede ingresar** al gimnasio. | BD: vista `v_socios_morosos` · App: `lib/metricas.ts` | RF-10, RF-11 |
| **RN-15** | Todo pago registra socio, monto, método de pago y período (mes y año). Los métodos válidos son `efectivo`, `transferencia` y `mercadopago`. | BD: `pagos.metodo_pago NOT NULL` · App: formulario de Cobros | RF-08 |
| **RN-16** | Al registrar un pago, **en la misma operación** se recalcula la fecha de vencimiento sumando la duración del plan, y el socio pasa a `al_dia`. Si falla una parte no se guarda nada. | BD: función `registrar_pago()` + `calcular_nuevo_vencimiento()` | RF-09 |
| **RN-17** | El monto sugerido al cobrar es el precio del plan del socio; el operador lo puede modificar. | UI: `PantallaCobros.tsx` | RF-08 |
| **RN-18** | Si se borra un socio, se borran también sus pagos y asistencias. | BD: `ON DELETE CASCADE` | RNF-04 |

## 5. Ingreso y asistencia

| ID | Regla | Dónde se cumple | RF |
|---|---|---|---|
| **RN-19** | Se permite el ingreso solo si el socio existe, su estado es `al_dia` y su fecha de vencimiento no pasó. | BD: función `validar_ingreso()` | RF-11 |
| **RN-20** | Cada ingreso autorizado se registra con el socio, la **sede donde ocurre** y la fecha y hora exactas. Un ingreso rechazado no se registra. | BD: `validar_ingreso()` registra la asistencia solo si el ingreso es válido | RF-12 |
| **RN-21** | Un socio puede entrar a **cualquier sede** de la cadena; la asistencia queda en la sede donde ingresó, no en la de pertenencia. | BD: `validar_ingreso()` busca en todas las sedes y guarda la sede de recepción | RF-12, RNF-06 |
| **RN-22** | La validación en puerta no debe requerir más de 2 acciones del recepcionista. | UI: pantalla `/ingreso` | RNF-08 |

## 6. Indicadores

| ID | Regla | Dónde se cumple | RF |
|---|---|---|---|
| **RN-23** | **Socio activo** = socio con cuota `al_dia`. | App: `contarActivos()` | RF-14 |
| **RN-24** | **Recaudación del mes** = suma de los pagos con fecha desde el día 1 del mes actual. | App: `sumarRecaudacion()` + `inicioDelMes()` | RF-14 |
| **RN-25** | **Deuda de morosos** = una cuota (precio del plan) por cada socio moroso. Si no tiene plan cuenta como moroso pero suma $0. | App: `calcularMorosos()` | RF-14 |
