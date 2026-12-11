---
slug: pantalla-campanas
title: 'Campañas'
description: 'Mensajes de WhatsApp uno a uno a un grupo de clientes.'
section: pantallas
roles: [admin, manager, sales, assistant]
order: 36
keywords: [campañas, segmentos, cola, reporte, whatsapp]
screens: [/campanas]
---

**Para qué sirve:** escribirle a muchos clientes con un mensaje personal y medir cuánto vendió.

```mermaid
stateDiagram-v2
  [*] --> Borrador
  Borrador --> Activa: Activar, se congela la lista
  Activa --> Pausada
  Pausada --> Activa
  Activa --> Terminada
  Pausada --> Terminada
  Terminada --> [*]
```

## En 3 pasos

1. **Segmentos** (administrador y gerente): a quién va, con vista previa de cuántos lo reciben.
2. **Campaña:** plantilla publicitaria, segmento, responsable y meta. Luego **Activar**.
3. **Cola:** el responsable envía uno a uno. El **reporte** muestra respuestas, oportunidades y ventas.

[Ir a Campañas](/campanas)

> 💡 La guía paso a paso está en 👉 [Tu primera campaña de WhatsApp](/ayuda/receta-primera-campana)
