---
slug: quien-ve-que
title: 'Quién ve qué'
description: 'Lo que puede ver y hacer cada rol en Kawah CRM.'
section: permisos
roles: [admin, manager, sales, assistant, support]
order: 61
keywords:
  [
    permisos,
    roles,
    ver,
    editar,
    privacidad,
    equipo,
    administrador,
    gerente,
    vendedor,
    asistente,
    soporte,
  ]
screens: []
---

**Para qué sirve:** que cada persona vea lo que necesita para trabajar, y nada más.

```mermaid
flowchart TD
  E(("🏢 Tu empresa")) --> A["👑 Administrador<br/>todo + Configuración"]
  E --> G["📊 Gerente<br/>todo, sin Configuración"]
  E --> S["🗂️ Asistente<br/>ve todo, no mueve ventas"]
  E --> V["🎯 Vendedor<br/>lo suyo y lo de su equipo"]
  E --> T["🛟 Soporte<br/>cuentas y casos"]
```

|               | Administrador |      Gerente      |       Vendedor        |    Asistente    | Soporte  |
| ------------- | :-----------: | :---------------: | :-------------------: | :-------------: | :------: |
| Leads         |     Todos     |       Todos       |  Suyos y del equipo   |      Todos      |    ❌    |
| Oportunidades |     Todas     |       Todas       |  Suyas y del equipo   |       Ver       |    ❌    |
| Cuentas       |     Todas     |       Todas       |  Suyas y del equipo   |      Todas      |  Todas   |
| Casos         |   Gestiona    |     Gestiona      | Ve los de sus cuentas |       Ve        | Gestiona |
| Campañas      |     Crea      |       Crea        |    Trabaja su cola    | Trabaja la cola |    ❌    |
| Reportes      |      ✅       |        ✅         |          ✅           |       ❌        |    ✅    |
| Exportar      |      ✅       | Si se lo permiten |          ❌           |       ❌        |    ❌    |
| Configuración |      ✅       |        ❌         |          ❌           |       ❌        |    ❌    |

> 🛡️ Ninguna empresa ve los datos de otra. Kawah solo entra a tu CRM si el administrador lo autoriza, por un tiempo y con registro (Configuración → **Acceso soporte**).

> 💡 Los **equipos** (Configuración → Equipos) sirven para que varios vendedores compartan sus clientes.

**Siguiente paso:** 👉 [Autorizaciones: por qué no me deja enviar](/ayuda/autorizaciones)
