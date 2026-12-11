---
slug: plataforma-superadmin
title: 'Plataforma: crear y administrar empresas'
description: 'Solo para el equipo de Kawah: crear tenants, suspenderlos y pedir acceso de soporte.'
section: plataforma
roles: [admin]
order: 90
keywords:
  [
    plataforma,
    superadministrador,
    tenant,
    empresa nueva,
    crear empresa,
    suspender,
    soporte,
    cliente,
  ]
screens: [/plataforma]
platformOnly: true
---

**Para qué sirve:** dar de alta a cada cliente que compra Kawah CRM como una empresa aislada (tenant) y administrarla sin ver sus datos. Solo lo ve el superadministrador.

```mermaid
flowchart LR
  P["🏢 Plataforma<br/>Nueva empresa"] --> E["Nombre, NIT y<br/>administrador inicial"]
  E --> L["🔗 Enlace de invitación<br/>14 días, un solo uso"]
  L --> W["💬 Se lo envías<br/>por WhatsApp"]
  W --> A["👑 El cliente crea su contraseña<br/>y entra como administrador"]
  A --> I["👥 Él invita a su equipo<br/>desde su Configuración"]
```

## Crear una empresa en 3 pasos

1. Abre **Plataforma** en el menú y pulsa **Nueva empresa**.
2. Escribe el **nombre de la empresa**, el **NIT** (opcional) y el **nombre completo** y **correo** de su administrador.
3. Copia el enlace que aparece y envíaselo. Al abrirlo, crea su contraseña y queda como **administrador** de su empresa.

Si el enlace se pierde o vence, en la lista de empresas pulsa **Enlace del administrador**: genera uno nuevo y el anterior deja de servir. El botón aparece mientras el administrador no haya entrado.

[Ir a Plataforma](/plataforma)

| La empresa nace con                     | Lo hace después el cliente             |
| --------------------------------------- | -------------------------------------- |
| Pipeline de ventas y motivos de pérdida | Completar su marca y política de datos |
| Plantillas de WhatsApp de ejemplo       | Invitar a su equipo                    |
| Recordatorios de "Hoy" encendidos       | Importar sus clientes                  |

> 💡 Si el correo del administrador ya tenía usuario en Kawah CRM y no pertenecía a ninguna empresa, queda vinculado de inmediato y no hace falta enlace.

## Suspender o reactivar

```mermaid
stateDiagram-v2
  [*] --> Activa: Nueva empresa
  Activa --> Suspendida: Suspender
  Suspendida --> Activa: Reactivar
  note right of Suspendida
    Sus usuarios no pueden entrar.
    No se borra ningún dato.
  end note
```

En la lista de empresas usa **Suspender** o **Reactivar**. La empresa interna de Kawah no se puede suspender.

## Acceso de soporte a un cliente

```mermaid
sequenceDiagram
  actor K as Kawah (superadministrador)
  participant C as Kawah CRM
  actor A as Administrador del cliente
  K->>C: Solicitar autorización: empresa, modo, duración y motivo
  C->>A: Aparece en Configuración → Acceso soporte
  A->>C: Autoriza o rechaza
  C-->>K: Queda registrado en la auditoría
```

1. En **Plataforma → Acceso de soporte de Kawah**, elige la empresa, el modo (**Solo lectura** o **Lectura y escritura**), la duración y escribe el motivo (por ejemplo, el número del ticket).
2. El administrador del cliente lo autoriza o lo rechaza en Configuración → **Acceso soporte**.
3. Todo queda en el registro de auditoría: quién, empresa, motivo, alcance y duración.

> ⚠️ En la Plataforma ves los datos de cuenta de cada empresa (nombre, NIT, estado, fecha de alta), nunca sus clientes, ventas ni mensajes.

> 🛡️ Agregar otro superadministrador no se hace desde la pantalla: lo hace el propietario agregando su usuario a la tabla `platform_admins` en Supabase. Así nadie puede darse ese permiso desde el CRM.
