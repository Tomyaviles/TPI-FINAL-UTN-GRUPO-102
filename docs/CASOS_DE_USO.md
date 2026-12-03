# Casos de Uso

**Proyecto:** Sistema de Gestión para Gimnasios Multisede
**Grupo:** 102

Los requerimientos citados (RF/RNF) están en [Requerimientos.md](./Requerimientos.md) y las reglas de negocio (RN) en [REGLAS_NEGOCIO.md](./REGLAS_NEGOCIO.md).

---

## 1. Actores

| Actor | Descripción | Rol en el sistema |
|---|---|---|
| **Administrador** | Dueño o gerente de la cadena. Ve y gestiona todas las sedes. | `admin` (sin sede) |
| **Recepción** | Personal de mostrador de una sede. Atiende socios, cobra y controla el ingreso. | `recepcion` (con sede) |
| **Profesor** | Instructor de una sede. Consulta socios y asistencias de su sede. | `profesor` (con sede) |
| **Socio** | Cliente del gimnasio. Puede tener o no usuario en el sistema. | `socio` (opcional) |
| **Supabase Auth** | Sistema externo que valida credenciales y mantiene la sesión. | Actor secundario |

Los roles se guardan en la tabla `perfiles` (`rol` + `sede_id`). Ver [ESQUEMA_BD.md](./ESQUEMA_BD.md).

## 2. Diagrama de casos de uso

```mermaid
flowchart LR
    ADM(["👤 Administrador"])
    REC(["👤 Recepción"])
    PRO(["👤 Profesor"])
    SOC(["👤 Socio"])

    subgraph Sistema["Sistema de Gestión de Gimnasios"]
        CU01["CU-01 Iniciar sesión"]
        CU02["CU-02 Crear usuario del personal"]
        CU03["CU-03 Gestionar sedes"]
        CU04["CU-04 Gestionar planes"]
        CU05["CU-05 Registrar socio"]
        CU06["CU-06 Modificar socio"]
        CU07["CU-07 Buscar y filtrar socios"]
        CU08["CU-08 Suspender socio"]
        CU09["CU-09 Registrar pago"]
        CU10["CU-10 Consultar morosos"]
        CU11["CU-11 Validar ingreso"]
        CU12["CU-12 Consultar asistencias"]
        CU13["CU-13 Ver dashboard"]
    end

    ADM --- CU01 & CU02 & CU03 & CU04 & CU05 & CU06 & CU07 & CU08 & CU09 & CU10 & CU11 & CU13
    REC --- CU01 & CU05 & CU06 & CU07 & CU09 & CU10 & CU11
    PRO --- CU01 & CU07 & CU12
    SOC --- CU01 & CU11
```

**Relaciones entre casos:**
- CU-09 *Registrar pago* **incluye** CU-07 *Buscar socio* (hay que elegirlo primero).
- CU-11 *Validar ingreso* **incluye** el registro de la asistencia cuando el acceso se autoriza.
- Todos los casos (salvo CU-01) requieren una sesión iniciada (CU-01).

## 3. Resumen

| CU | Nombre | Actor principal | RF | Módulo |
|---|---|---|---|---|
| CU-01 | Iniciar sesión | Todos | RF-01, RF-02 | 1 |
| CU-02 | Crear usuario del personal | Administrador | RF-02 | 1 |
| CU-03 | Gestionar sedes | Administrador | RF-04 | 2 |
| CU-04 | Gestionar planes | Administrador | RF-07 | 3 |
| CU-05 | Registrar socio | Administrador, Recepción | RF-03, RF-05 | 2 |
| CU-06 | Modificar socio | Administrador, Recepción | RF-05 | 2 |
| CU-07 | Buscar y filtrar socios | Administrador, Recepción, Profesor | RF-06 | 2 |
| CU-08 | Suspender socio | Administrador | RF-05 | 2 |
| CU-09 | Registrar pago | Administrador, Recepción | RF-08, RF-09 | 4 |
| CU-10 | Consultar morosos | Administrador, Recepción | RF-10 | 4 |
| CU-11 | Validar ingreso | Recepción | RF-11, RF-12, RF-13 | 5 |
| CU-12 | Consultar asistencias | Profesor, Administrador | RF-12 | 5 |
| CU-13 | Ver dashboard | Administrador | RF-14 | 6 |

---

## 4. Especificación de casos de uso

### CU-01 — Iniciar sesión

| | |
|---|---|
| **Actor** | Cualquier usuario registrado |
| **Objetivo** | Entrar al sistema y ver solo las secciones de su rol |
| **Precondición** | El usuario existe en Supabase Auth y tiene una fila en `perfiles` |
| **Postcondición** | Sesión guardada en cookies; el usuario queda en la página inicial de su rol |
| **Requerimientos / Reglas** | RF-01, RF-02 · RN-01, RN-02 |

**Flujo principal**
1. El usuario abre cualquier página del sistema.
2. El sistema detecta que no hay sesión y lo redirige a `/login`.
3. El usuario ingresa email y contraseña.
4. El sistema valida que los campos tengan formato correcto.
5. El sistema envía las credenciales a Supabase Auth.
6. Supabase Auth confirma y crea la sesión.
7. El sistema lee el rol del usuario y muestra el menú con las secciones permitidas.

**Flujos alternativos**
- **4a.** Campos vacíos, email sin "@" o contraseña de menos de 6 caracteres → se muestra el error y se vuelve al paso 3.
- **6a.** Credenciales incorrectas → se muestra "Email o contraseña incorrectos" (sin decir cuál falló) y se vuelve al paso 3.
- **7a.** El usuario no tiene perfil cargado → se lo envía a `/inicio`, donde se le explica que debe pedir acceso al administrador.

---

### CU-02 — Crear usuario del personal

| | |
|---|---|
| **Actor** | Administrador |
| **Objetivo** | Dar de alta a un recepcionista o profesor |
| **Precondición** | Sesión iniciada como administrador; existe al menos una sede |
| **Postcondición** | Usuario creado en Supabase Auth y su perfil en `perfiles` con rol y sede |
| **Requerimientos / Reglas** | RF-02 · RN-02, RN-03, RN-04 |

**Flujo principal**
1. El administrador entra a **Usuarios**.
2. Completa nombre, email, contraseña, rol (Recepción o Profesor) y sede.
3. El sistema valida los datos.
4. El sistema crea el usuario en Supabase Auth.
5. El sistema crea el perfil con el rol y la sede.
6. Se muestra "Usuario creado" y la lista se actualiza.

**Flujos alternativos**
- **3a.** Falta un dato, el email no es válido o no se eligió sede → se informa el error.
- **4a.** El email ya existe → "Ya existe un usuario con ese email".
- **5a.** Falla la creación del perfil → el sistema borra el usuario de Auth para no dejarlo a medias e informa el error.

---

### CU-03 — Gestionar sedes

| | |
|---|---|
| **Actor** | Administrador |
| **Objetivo** | Registrar y modificar las sedes de la cadena |
| **Precondición** | Sesión iniciada como administrador |
| **Postcondición** | Sede creada o actualizada |
| **Requerimientos / Reglas** | RF-04, RNF-06 · RN-04, RN-05 |

**Flujo principal**
1. El administrador entra a **Sedes** y ve el listado.
2. Elige "Nueva sede" o edita una existente.
3. Ingresa nombre y dirección.
4. El sistema valida y guarda.
5. Se muestra un mensaje de confirmación.

**Flujos alternativos**
- **4a.** Nombre de menos de 2 caracteres o más de 100, o dirección de más de 200 → error de validación.

---

### CU-04 — Gestionar planes

| | |
|---|---|
| **Actor** | Administrador |
| **Objetivo** | Crear, modificar o eliminar planes de membresía |
| **Precondición** | Sesión iniciada como administrador |
| **Postcondición** | Plan creado, actualizado o eliminado |
| **Requerimientos / Reglas** | RF-07 · RN-06, RN-07 |

**Flujo principal**
1. El administrador entra a **Planes**.
2. Crea un plan indicando nombre, precio y duración en días.
3. El sistema valida (precio mayor a 0, duración entera mayor a 0) y guarda.

**Flujos alternativos**
- **2a. Modificar:** edita un plan existente y el sistema guarda los cambios.
- **2b. Eliminar:** elige eliminar un plan.
  - Si el plan tiene socios asociados → "No se puede eliminar este plan porque está asociado a uno o más socios".
- **3a.** Datos inválidos → "Revisá el nombre, el precio y la duración".

---

### CU-05 — Registrar socio

| | |
|---|---|
| **Actor** | Administrador, Recepción |
| **Objetivo** | Dar de alta a un nuevo cliente |
| **Precondición** | Sesión iniciada; existen sedes y planes cargados |
| **Postcondición** | Socio guardado con su sede, plan y estado de cuota |
| **Requerimientos / Reglas** | RF-03, RF-05 · RN-08, RN-09, RN-10, RN-11, RN-13 |

**Flujo principal**
1. El usuario entra a **Socios** y completa el formulario de alta.
2. Ingresa nombre, apellido, DNI, email, teléfono, sede y plan.
3. El sistema valida los datos.
4. El sistema guarda el socio. No se le exige cuenta de usuario.
5. Se muestra "El socio fue registrado correctamente".

**Flujos alternativos**
- **2a.** Si el usuario es Recepción, solo puede elegir **su** sede.
- **3a.** DNI que no tiene 7 u 8 dígitos, email mal formado o nombre muy corto → "Los datos del socio no son válidos".
- **4a.** El DNI ya está registrado → "Ya existe un socio registrado con ese DNI".

---

### CU-06 — Modificar socio

| | |
|---|---|
| **Actor** | Administrador, Recepción |
| **Objetivo** | Actualizar los datos de un socio |
| **Precondición** | El socio existe y es visible para el usuario |
| **Postcondición** | Datos del socio actualizados |
| **Requerimientos / Reglas** | RF-05 · RN-08, RN-09, RN-11 |

**Flujo principal**
1. El usuario busca al socio (CU-07) y abre su ficha.
2. Modifica los datos.
3. El sistema valida y guarda.
4. Se muestra un mensaje de confirmación.

**Flujos alternativos**
- **1a.** Recepción intenta abrir un socio de otra sede → el socio no aparece (lo filtra la base).
- **3a.** El DNI nuevo pertenece a otro socio → "El DNI ingresado ya pertenece a otro socio".

---

### CU-07 — Buscar y filtrar socios

| | |
|---|---|
| **Actor** | Administrador, Recepción, Profesor |
| **Objetivo** | Encontrar rápido a un socio |
| **Precondición** | Sesión iniciada |
| **Postcondición** | Listado filtrado en pantalla |
| **Requerimientos / Reglas** | RF-06 · RN-11 |

**Flujo principal**
1. El usuario entra a **Socios**.
2. Escribe un DNI, nombre o apellido y/o elige sede y estado de cuota.
3. El sistema muestra los socios que coinciden, con su estado en color (verde: al día, amarillo: vencido, rojo: suspendido).

**Flujos alternativos**
- **3a.** No hay coincidencias → se muestra el listado vacío con un mensaje.
- **3b.** Recepción y Profesor solo ven socios de su sede, aunque no elijan filtro.

---

### CU-08 — Suspender socio

| | |
|---|---|
| **Actor** | Administrador |
| **Objetivo** | Bloquear a un socio (por ejemplo, por deuda o sanción) |
| **Precondición** | El socio existe |
| **Postcondición** | `estado_cuota = 'suspendido'`; el socio no puede ingresar |
| **Requerimientos / Reglas** | RF-05 · RN-12, RN-14 |

**Flujo principal**
1. El administrador abre la ficha del socio.
2. Presiona **Suspender** y confirma.
3. El sistema cambia el estado a "suspendido".

**Flujos alternativos**
- **2a.** Un usuario que no es administrador no ve el botón; si intentara llamar a la acción igual, el sistema la rechaza.

---

### CU-09 — Registrar pago

| | |
|---|---|
| **Actor** | Administrador, Recepción |
| **Objetivo** | Cobrar la cuota de un socio y renovar su vencimiento |
| **Precondición** | El socio existe y tiene plan asignado |
| **Postcondición** | Pago guardado; `fecha_vencimiento` recalculada y `estado_cuota = 'al_dia'` |
| **Requerimientos / Reglas** | RF-08, RF-09 · RN-15, RN-16, RN-17 |

**Flujo principal**
1. El usuario entra a **Cobros**.
2. Busca al socio por DNI, nombre o apellido (incluye CU-07).
3. Selecciona al socio. El sistema muestra su vencimiento actual y propone como monto el precio del plan.
4. El usuario confirma el monto y elige el método de pago.
5. El usuario presiona **Confirmar y Cobrar**.
6. El sistema registra el pago con el período (mes y año actual) y, en la misma operación, recalcula el vencimiento y pone al socio "al día".
7. Se muestra "Pago registrado" y se actualiza el listado de morosos.

**Flujos alternativos**
- **2a.** Se puede elegir al socio directamente desde el listado de morosos (CU-10).
- **6a.** Error en la base → se muestra el error y no se modifica nada (la operación es atómica).

---

### CU-10 — Consultar morosos

| | |
|---|---|
| **Actor** | Administrador, Recepción |
| **Objetivo** | Ver qué socios deben la cuota |
| **Precondición** | Sesión iniciada |
| **Postcondición** | Listado de morosos con días de atraso |
| **Requerimientos / Reglas** | RF-10 · RN-14 |

**Flujo principal**
1. El usuario entra a **Cobros**.
2. El sistema muestra la tabla de morosos: socio, DNI, plan, vencimiento y días de atraso.
3. El usuario puede elegir un socio de la lista para cobrarle (pasa a CU-09).

**Flujos alternativos**
- **2a.** No hay morosos → "No hay socios morosos registrados".

---

### CU-11 — Validar ingreso

| | |
|---|---|
| **Actor** | Recepción (el Socio participa presentando DNI o QR) |
| **Objetivo** | Permitir o rechazar el ingreso de un socio en la puerta |
| **Precondición** | Sesión de recepción iniciada en una sede |
| **Postcondición** | Si se autoriza, queda registrada la asistencia con socio, sede y fecha/hora |
| **Requerimientos / Reglas** | RF-11, RF-12, RF-13, RNF-01, RNF-08 · RN-14, RN-19, RN-20, RN-21, RN-22 |

**Flujo principal**
1. El socio llega a la recepción y da su DNI (o muestra su QR).
2. El recepcionista ingresa el DNI (o escanea el QR) — **acción 1**.
3. El sistema busca al socio y verifica que su cuota esté al día y su vencimiento no haya pasado.
4. El sistema muestra un cartel **verde "Acceso permitido"** con nombre y vencimiento.
5. El sistema registra la asistencia con la sede del recepcionista y la hora actual.

**Flujos alternativos**
- **3a.** El DNI no existe → cartel rojo "Socio no encontrado".
- **3b.** Cuota vencida o socio suspendido → cartel **rojo "Acceso denegado"** con el motivo. No se registra la asistencia. El recepcionista puede ir a cobrar (CU-09) — **acción 2**.

> Estado: en desarrollo. La pantalla `/ingreso` existe y lista los RF que va a cubrir.

---

### CU-12 — Consultar asistencias

| | |
|---|---|
| **Actor** | Profesor, Administrador |
| **Objetivo** | Ver quién ingresó a la sede y cuándo |
| **Precondición** | Sesión iniciada |
| **Postcondición** | Listado de asistencias |
| **Requerimientos / Reglas** | RF-12 · RN-11, RN-20 |

**Flujo principal**
1. El usuario abre la ficha de un socio o el listado de asistencias.
2. El sistema muestra los ingresos con fecha, hora y sede.

**Flujos alternativos**
- **2a.** El profesor solo ve asistencias de su sede.

> Estado: diseñado. La base y las políticas RLS ya están; falta la pantalla.

---

### CU-13 — Ver dashboard

| | |
|---|---|
| **Actor** | Administrador |
| **Objetivo** | Conocer el estado del negocio |
| **Precondición** | Sesión iniciada como administrador |
| **Postcondición** | Indicadores en pantalla |
| **Requerimientos / Reglas** | RF-14, RNF-02 · RN-23, RN-24, RN-25 |

**Flujo principal**
1. El administrador entra al **Dashboard** (es su página inicial).
2. El sistema calcula y muestra: socios activos, recaudación del mes actual y cantidad y monto de morosos.
3. El administrador puede filtrar por sede y los indicadores se recalculan.

**Flujos alternativos**
- **2a.** Error al leer la base → se muestra un mensaje de error en lugar de los indicadores.

---

## 5. Casos de uso de módulos deseables

Quedan definidos para una etapa posterior (ver [MODULOS.md](./MODULOS.md)). No forman parte del núcleo mínimo.

| CU | Nombre | Actor | RF |
|---|---|---|---|
| CU-14 | Recibir aviso de vencimiento por correo | Socio | RF-15 |
| CU-15 | Consultar mi cuota y carnet digital | Socio | RF-16 |
| CU-16 | Asignar rutina | Profesor | RF-17 |
| CU-17 | Reservar clase | Socio | RF-18 |
