---
slug: invitar-equipo
title: 'Invitar a tu equipo'
description: 'Agrega a cada persona con su rol en un minuto, con un enlace por WhatsApp.'
section: arranque
roles: [admin]
order: 2
keywords: [invitar, usuario, equipo, enlace, contraseña, agregar, vendedor, asistente]
screens: ['/configuracion?tab=usuarios']
---

**Para qué sirve:** que cada persona de tu equipo tenga su propio usuario, con el rol que le corresponde.

```mermaid
sequenceDiagram
  actor A as Administrador
  participant C as Kawah CRM
  actor P as Nueva persona
  A->>C: Invitar usuario: nombre, correo y rol
  C-->>A: Enlace de un solo uso (14 días)
  A->>P: Enviar por WhatsApp
  P->>C: Abre el enlace y crea su contraseña
  C-->>P: Entra directo a Hoy
```

## Hazlo en 3 pasos

1. Ve a Configuración → **Usuarios y permisos** y pulsa **Invitar usuario**.
2. Escribe nombre, correo y rol, y pulsa **Crear enlace**.
3. Pulsa **Enviar por WhatsApp** y elige a la persona. Ella crea su contraseña y entra.

[Ir a Usuarios y permisos](/configuracion?tab=usuarios)

| Si…                          | Haz esto                                            |
| ---------------------------- | --------------------------------------------------- |
| Se perdió el enlace o venció | **Nuevo enlace** en la lista de invitaciones        |
| Te equivocaste de persona    | **Revocar**: el enlace deja de servir               |
| La persona ya tenía cuenta   | En el enlace elige **Ya tengo cuenta en Kawah CRM** |

> 🛡️ El enlace solo sirve para el correo que escribiste y una sola vez. Por seguridad, el CRM lo muestra solo al crearlo.

> 💡 **Consejo de experto:** a la secretaria dale el rol **asistente**: ve todo el día del equipo, pero no mueve ventas. 👉 [Quién ve qué](/ayuda/quien-ve-que)

**Siguiente paso:** 👉 [Empieza en 30 minutos](/ayuda/empieza)
