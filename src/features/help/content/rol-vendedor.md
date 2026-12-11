---
slug: rol-vendedor
title: 'Si eres vendedor'
description: 'Hoy te dice a quién escribir; tú lo haces en un clic.'
section: roles
roles: [sales]
order: 12
keywords: [vendedor, hoy, whatsapp, oportunidades, leads]
screens: [/, /leads, /oportunidades]
---

**Para qué sirve tu rol:** vender. **Hoy** te dice a quién escribir y tú lo haces en un clic por WhatsApp.

```mermaid
flowchart TD
  H["☀️ Abres Hoy"] --> L["⏱️ Leads esperando<br/>escríbeles primero"]
  H --> T["✅ Tus tareas"]
  H --> P["📄 Propuestas<br/>sin respuesta"]
  H --> R["🔁 Recompras<br/>y cumpleaños"]
  L & P & R --> W["💬 WhatsApp<br/>con plantilla"]
  W --> Q{"¿Se envió?"}
  Q -->|Sí| OK["📝 Queda en la ficha<br/>del cliente"]
  Q -->|No| H
```

## Tu día en 3 pasos

1. **Abre Hoy** y empieza por arriba: lo más urgente sale primero.
2. **Pulsa WhatsApp**, revisa el mensaje y envíalo. Al volver, confirma **"Sí, se envió"**.
3. **Mueve tus oportunidades** en el tablero cuando avancen. Al ganar, programa la **recompra**.

## Así avanza una venta

```mermaid
stateDiagram-v2
  [*] --> Lead: Llega un contacto
  Lead --> Contactado: Le escribes o llamas
  Contactado --> Oportunidad: Lo conviertes
  Oportunidad --> Propuesta: Envías la propuesta
  Propuesta --> Ganada
  Propuesta --> Perdida: con motivo
  Ganada --> Recompra: programada
  Recompra --> Ganada: vuelve a comprar
```

> 🎬 **GIF:** de Hoy a WhatsApp y de vuelta a "Sí, se envió" (15 s).

> 💡 **Consejo de experto:** responde a un lead nuevo en menos de 1 hora hábil. Después de eso, la probabilidad de venderle cae mucho.

> 💡 Si el cliente te dice "no me escriban más", pulsa **No contactar**. El CRM no te dejará enviarle publicidad de nuevo.

[Ir a Hoy](/) · [Ir a Oportunidades](/oportunidades)

**Siguiente paso:** 👉 [Inicio](/ayuda)
