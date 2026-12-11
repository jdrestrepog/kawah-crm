---
slug: receta-cierra-propuestas
title: "Cierra más propuestas"
description: "Haz seguimiento a tiempo y no dejes oportunidades estancadas."
section: recetas
roles: [admin, manager, sales]
order: 23
keywords: [propuesta, cotización, seguimiento, oportunidad, estancada, cerrar, pipeline]
screens: []
---

**Para qué sirve:** la mayoría de propuestas no se pierden por precio, sino porque nadie volvió a preguntar.

```mermaid
stateDiagram-v2
  [*] --> Calificado
  Calificado --> Demostracion: agendas la demo
  Demostracion --> Propuesta: envías la propuesta
  Propuesta --> Negociacion: responde
  Propuesta --> Seguimiento: 3 días sin respuesta
  Seguimiento --> Negociacion: le escribes desde Hoy
  Negociacion --> Ganada
  Negociacion --> Perdida: con motivo
  Ganada --> [*]
  Perdida --> [*]
```

## Hazlo en 3 pasos

1. Cuando envíes una propuesta, mueve la oportunidad a **Propuesta** en el tablero.
2. Si pasan 3 días sin actividad, aparece en **Hoy → Propuestas sin respuesta** con un mensaje de seguimiento listo.
3. Revisa el tablero cada semana: las tarjetas con **"días sin avanzar"** necesitan una llamada o pasar a **Perdido** con su motivo.

[Ir a Oportunidades](/oportunidades) · [Ir a Hoy](/)

```mermaid
flowchart LR
  P["📄 Propuesta enviada"] --> D3{"¿Respondió<br/>en 3 días?"}
  D3 -->|Sí| N["🤝 Negociación"]
  D3 -->|No| H["☀️ Hoy te recuerda"]
  H --> W["💬 ¿Pudiste revisarla?"]
  W --> N
```

> 💡 **Consejo de experto:** marca como **Perdido** lo que ya no va, con su motivo. Un tablero limpio te deja ver lo que sí se puede cerrar, y los motivos te dicen qué mejorar.

> ⚠️ Los días de espera y la etapa de propuesta los ajusta el administrador en Configuración → Recordatorios.

**Siguiente paso:** 👉 [Que tus clientes vuelvan a comprar](/ayuda/receta-recompra)
