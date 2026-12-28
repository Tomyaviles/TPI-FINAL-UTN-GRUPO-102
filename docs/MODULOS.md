# Listado de Módulos — Sistema de Gestión para Gimnasios

**Materia:** Trabajo Final Integrador (UTN)  
**Grupo:** 102  
**Etapa:** Diseño — Arquitectura y Módulos (11/09 al 27/09) · *Estados actualizados al 20/11*

---

## Criterio de Modularización

El sistema se organiza en módulos funcionales, cada uno alineado a un actor o proceso de negocio identificado en la Propuesta de Proyecto. Cada módulo se corresponde con una o más entidades del Esquema de Base de Datos y, en la implementación, con una carpeta propia dentro de `/src`. La arquitectura completa está en [ARQUITECTURA.md](./ARQUITECTURA.md) y la relación con requerimientos y casos de uso en [TRAZABILIDAD.md](./TRAZABILIDAD.md).

**Estados posibles:** 
* `Diseñado`: Definido en esquema/alcance, código aún no iniciado.
* `En desarrollo`: Scaffolding o código parcial subido al repositorio.
* `Implementado`: Funcional de punta a punta.

---

## 1. Módulos del Núcleo Mínimo Entregable

| # | Módulo | Descripción | Roles | Entidades Relacionadas | RF | Estado |
|---|---|---|---|---|---|---|
| **1** | **Autenticación y Roles** | Inicio de sesión y permisos diferenciados por rol, usando Supabase Auth. | Todos | `auth.users`, `perfiles` | RF-01 a RF-03 | Implementado |
| **2** | **Gestión de Socios y Sedes** | Alta, baja, modificación y consulta de socios; vinculación a sede; búsqueda por DNI/nombre/estado. | Administrador, Recepción, Profesor (lectura) | `sedes`, `socios` | RF-04 a RF-06 | Implementado |
| **3** | **Planes y Membresías** | Definición de planes, precios y duración de vigencia. | Administrador | `planes` | RF-07 | Implementado |
| **4** | **Cobros y Estado de Cuenta** | Registro de pagos, cálculo automático de vencimiento y detección de morosos. | Administrador, Recepción | `pagos`, `socios` | RF-08 a RF-10 | Implementado |
| **5** | **Control de Ingreso y Asistencia** | Verificación en tiempo real del estado de membresía al ingresar; registro de asistencia; token/QR de acceso. | Recepción, Profesor (lectura), Socio | `asistencias`, `socios` | RF-11 a RF-13 | Implementado, sin QR (RF-13) |
| **6** | **Panel de Control (Dashboard)** | Indicadores de gestión: socios activos, cobranza del mes, morosidad. | Administrador | `socios`, `pagos`, `planes` | RF-14 | Implementado |

---

## 2. Módulos Deseables

*(A desarrollar solo si los tiempos del proyecto lo permiten. No forman parte del núcleo mínimo entregable, aunque la Propuesta los menciona como valor agregado.)*

| # | Módulo | Descripción | Roles | RF | Estado |
|---|---|---|---|---|---|
| **7** | **Notificaciones** | Envío automático de recordatorios de pago y avisos de vencimiento por correo electrónico. | Socio | RF-15 | Diseñado |
| **8** | **Portal del Socio** | Autogestión desde el celular: consulta de vencimiento, estado de cuenta y carnet digital. | Socio | RF-16 | Diseñado |
| **9** | **Gestión de Rutinas** | Carga y consulta de rutinas asignadas por el profesor. | Profesor, Socio | RF-17 | Diseñado |
| **10** | **Reserva de Clases** | Reserva de clases con cupo limitado y lista de espera. | Socio, Profesor | RF-18 | Diseñado |
| **11** | **Reportes Avanzados** | Comparación de asistencia por sede y franja horaria. | Administrador | — | Diseñado |

---

## 3. Arquitectura Prevista y Mapeo a Carpetas

Cada módulo del núcleo mínimo se traduce, en el proyecto Next.js (App Router), en una ruta y su lógica de servidor asociada:

```text
/src
├── app/
│   ├── (auth)/login/      → Módulo 1: Autenticación (login)
│   ├── usuarios/          → Módulo 1: Alta de personal (solo admin)
│   ├── socios/            → Módulo 2: Gestión de Socios
│   ├── sedes/             → Módulo 2: Gestión de Sedes
│   ├── planes/            → Módulo 3: Planes y Membresías
│   ├── cobros/            → Módulo 4: Cobros y Estado de Cuenta
│   ├── ingreso/           → Módulo 5: Control de Ingreso y Asistencia
│   └── dashboard/         → Módulo 6: Panel de Control
├── lib/
│   ├── supabase/          → Clientes de Supabase: servidor, navegador y admin
│   ├── auth.ts            → Usuario logueado, perfil y requerirRol()
│   ├── permisos.ts        → Secciones del menú por rol
│   └── metricas.ts        → Cálculos del dashboard
├── components/            → Componentes de UI por módulo (socios/, planes/, cobros/)
└── middleware.ts          → Exige sesión en todas las páginas
/supabase/migrations       → Esquema y políticas RLS por rol
