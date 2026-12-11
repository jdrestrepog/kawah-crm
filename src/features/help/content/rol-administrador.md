---
slug: rol-administrador
title: 'Si eres administrador'
description: 'Configura la empresa y mira todo.'
section: roles
roles: [admin]
order: 10
keywords: [administrador, dueño, configuración, permisos]
screens: [/configuracion, '/configuracion?tab=usuarios']
---

**Para qué sirve tu rol:** configurar la empresa y ver todo. Eres el único que entra a **Configuración**.

```mermaid
flowchart TD
  A["👑 Administrador"] --> C["⚙️ Configuración"]
  A --> V["👀 Ve toda la empresa"]
  A --> R["📊 Reportes y campañas"]
  C --> C1["Usuarios y permisos"]
  C --> C2["Marca y plantillas"]
  C --> C3["Recordatorios"]
  C --> C4["Formularios web"]
  C --> C5["Etapas del pipeline"]
```

## Tu semana en 3 pasos

1. **Lunes · Reportes:** mira el embudo, los ganados y perdidos y los leads por vendedor.
2. **Cuando haga falta · Configuración:** ajusta plantillas, recordatorios y roles.
3. **Cada día · Hoy → Equipo:** revisa que nada quede vencido.

```mermaid
journey
  title La semana del administrador
  section Lunes
    Revisar reportes: 5: Administrador
    Ajustar metas con el gerente: 4: Administrador
  section Martes a viernes
    Mirar Hoy del equipo: 4: Administrador
    Aprobar campañas: 3: Administrador
  section Cuando haga falta
    Cambiar plantillas o recordatorios: 3: Administrador
```

## Quién ve qué

|                     | Administrador |      Gerente      |         Vendedor         | Asistente |
| ------------------- | :-----------: | :---------------: | :----------------------: | :-------: |
| Ve toda la empresa  |      ✅       |        ✅         | Solo lo suyo y su equipo |    ✅     |
| Mueve oportunidades |      ✅       |        ✅         |            ✅            |    ❌     |
| Crea campañas       |      ✅       |        ✅         |            ❌            |    ❌     |
| Ve reportes         |      ✅       |        ✅         |            ✅            |    ❌     |
| Exporta datos       |      ✅       | Si se lo permites |            ❌            |    ❌     |
| Configuración       |      ✅       |        ❌         |            ❌            |    ❌     |

> 🎬 **GIF:** Configuración → Recordatorios: encender uno y cambiar su plantilla (20 s).

> 💡 **Consejo de experto:** no le des a todos el rol de gerente. Si tu secretaria organiza el día del equipo, dale el rol **asistente**: ve todo, pero no mueve ventas ni ve reportes.

[Ir a Reportes](/reportes) · [Ir a Configuración](/configuracion) · [Ir a Hoy → Equipo](/?tab=equipo)

**Siguiente paso:** 👉 [Empieza en 30 minutos](/ayuda/empieza)
