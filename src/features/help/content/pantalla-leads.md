---
slug: pantalla-leads
title: 'Leads'
description: 'Personas interesadas que todavía no te han comprado.'
section: pantallas
roles: [admin, manager, sales, assistant]
order: 32
keywords: [leads, prospectos, convertir, descartar, entrante, seguimiento]
screens: [/leads]
---

**Para qué sirve:** tener a todos tus prospectos en un solo lugar y llevar cada uno hasta la venta o el descarte.

```mermaid
stateDiagram-v2
  [*] --> Nuevo
  Nuevo --> IntentoDeContacto: primer mensaje o llamada
  IntentoDeContacto --> Contactado
  Contactado --> SeguimientoFuturo: todavía no está listo
  SeguimientoFuturo --> Contactado
  Contactado --> Convertido: es cliente
  Contactado --> Descartado: con motivo
  Convertido --> [*]
  Descartado --> [*]
```

## En 3 pasos

1. **Nuevo lead:** nombre, celular o correo, origen y si llegó por su cuenta (**Entrante**).
2. En cada fila: **WhatsApp**, **Registrar autorización**, **Seguimiento** (anota una llamada o visita) y cambia el estado.
3. Cuando compre, elige **Convertir en cliente**: se crean la cuenta, el contacto y, si quieres, la oportunidad.

[Ir a Leads](/leads)

```kawah-video
convertir-lead
```

> 💡 Al convertir, nada se reescribe: los datos y el historial del lead pasan a la cuenta.
