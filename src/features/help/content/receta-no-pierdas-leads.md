---
slug: receta-no-pierdas-leads
title: "No pierdas ningún lead"
description: "Responde en menos de 1 hora hábil y que ninguno se quede esperando."
section: recetas
roles: [admin, manager, sales, assistant]
order: 21
keywords: [lead, primer contacto, responder rápido, entrante, esperando, 30 minutos]
screens: []
---

**Para qué sirve:** el lead que escribe hoy le compra al primero que le responde. Si contestas en menos de 1 hora hábil, vendes más.

```mermaid
flowchart LR
  A["📥 Llega un lead<br/>formulario o WhatsApp"] --> B["☀️ Hoy<br/>Leads por contactar"]
  B -->|"más de 30 min"| C["⏱️ Leads esperando<br/>primer contacto"]
  B & C --> D["📞 Llamar o<br/>💬 WhatsApp"]
  D --> E["✅ Primer contacto<br/>queda registrado"]
  C -.->|"en Equipo lo ven<br/>gerente y asistente"| G["👀 Alguien lo atiende"]
```

## Hazlo en 3 pasos

1. Marca los leads que te escribieron por su cuenta como **Entrante** (el formulario web lo hace solo).
2. Abre **Hoy**: los que llevan más de 30 minutos hábiles salen arriba, en rojo.
3. Pulsa **Llamar** o **Escribir**. El primer contacto se registra solo y el lead pasa a "Intento de contacto".

[Ir a Hoy](/) · [Ir a Leads](/leads)

```mermaid
sequenceDiagram
  actor L as Lead
  participant C as Kawah CRM
  actor V as Vendedor
  L->>C: Llena el formulario web
  C->>V: Aparece en Hoy
  V->>L: WhatsApp con "Primer contacto con lead"
  V->>C: Sí, se envió
  C-->>C: Guarda la hora del primer contacto
```

> 💡 **Consejo de experto:** la plantilla "Primer contacto con lead" ya viene lista. Personalízala con tu nombre y una pregunta concreta: "¿Para cuántas mesas lo necesitas?".

> ⚠️ Si el responsable no está, la asistente o el gerente lo ven en **Hoy → Equipo** y pueden reasignarlo.

**Siguiente paso:** 👉 [Tu día en Hoy](/ayuda/receta-tu-dia-en-hoy)
