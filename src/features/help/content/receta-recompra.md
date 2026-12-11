---
slug: receta-recompra
title: 'Que tus clientes vuelvan a comprar'
description: 'Programa la recompra al ganar y deja que Hoy te avise.'
section: recetas
roles: [admin, manager, sales, assistant]
order: 24
keywords: [recompra, recomendación, volver a comprar, repetir, tóner, insumos, cliente]
screens: []
---

**Para qué sirve:** venderle otra vez a quien ya te compró es la venta más fácil: ya confía en ti.

```mermaid
timeline
  title Una recompra en Kawah CRM
  Día 0 : Ganas la venta : Programas "recompra en 30 días"
  Día 30 : Aparece en Hoy : Envías el WhatsApp con la plantilla
  Día 31 : El cliente responde : Nueva venta
  Día 60 : Se programa sola otra vez
```

## Hazlo en 3 pasos

1. Al marcar una oportunidad como **Ganada**, responde **"¿Programar recompra?"**. También puedes hacerlo desde la ficha de la cuenta con **Programar recompra**.
2. Elige el producto, cuándo y si se **repite** (por ejemplo, cada mes).
3. Ese día aparece en **Hoy → Recompras de hoy**. Pulsa **Escribir** y envía.

[Ir a Oportunidades](/oportunidades) · [Ir a Cuentas](/cuentas)

```mermaid
flowchart TD
  Q{"¿Qué le ofreces?"} -->|"Lo mismo otra vez"| R["🔁 Recompra<br/>café, tóner, insumos"]
  Q -->|"Algo que complementa"| C["💡 Recomendación<br/>mantenimiento, accesorio"]
  R & C --> A{"¿Autorizó<br/>publicidad?"}
  A -->|Sí| OK["✅ Sale en Hoy<br/>listo para enviar"]
  A -->|No| P["🙋 Pídele la autorización"]
```

```kawah-video
ganar-y-recompra
```

> 💡 **Consejo de experto:** pide la autorización en el momento de la venta: "¿Te aviso cuando te toque la recarga?". Casi todos dicen que sí.

> ⚠️ Recompras y recomendaciones son publicidad: necesitan autorización. 👉 [Cómo pedirla](/ayuda/autorizaciones)

**Siguiente paso:** 👉 [Tu primera campaña de WhatsApp](/ayuda/receta-primera-campana)
