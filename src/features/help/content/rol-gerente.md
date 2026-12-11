---
slug: rol-gerente
title: 'Si eres gerente'
description: 'Que el equipo venda más: campañas y reportes.'
section: roles
roles: [manager]
order: 11
keywords: [gerente, campañas, segmentos, reportes]
screens: [/campanas, /reportes]
---

**Para qué sirve tu rol:** que el equipo venda más. Ves toda la empresa, creas campañas y mides resultados.

```mermaid
flowchart LR
  A["🎯 Segmento<br/>a quién"] --> B["📣 Campaña<br/>qué mensaje"]
  B --> C["📋 Cola<br/>el vendedor envía<br/>uno a uno"]
  C --> D["📊 Reporte<br/>respuestas y ventas"]
  D -->|lo que funcionó| A
```

## Tu día en 3 pasos

1. **Hoy → Equipo:** quién tiene leads esperando, citas por confirmar o propuestas sin respuesta.
2. **Oportunidades:** busca las que llevan 14 días o más en la misma etapa.
3. **Campañas:** revisa el avance de la cola y el reporte por vendedor.

```mermaid
journey
  title El día del gerente
  section Mañana
    Revisar Hoy del equipo: 5: Gerente
    Leads esperando más de 30 min: 3: Gerente
  section Mediodía
    Oportunidades estancadas: 4: Gerente
  section Tarde
    Avance de campañas: 4: Gerente
    Reportes de la semana: 5: Gerente
```

## Crear una campaña

```mermaid
sequenceDiagram
  actor G as Gerente
  participant C as Kawah CRM
  actor V as Vendedor
  G->>C: Crea un segmento (ej. clientes de Medellín)
  C-->>G: Vista previa: cuántos reciben y cuántos no
  G->>C: Crea la campaña y la activa
  C->>V: Aparece en su Hoy: "N pendientes"
  V->>C: Envía uno a uno por WhatsApp
  C-->>G: Reporte: enviados, respuestas, ventas
```

> 🎬 **GIF:** crear un segmento, ver la vista previa y activar la campaña (30 s).

> 💡 **Consejo de experto:** una campaña con 30 personas bien elegidas vende más que una con 300 al azar. Usa **etiquetas** y **días sin actividad** para elegir bien.

> ⚠️ La campaña solo incluye a quien autorizó WhatsApp publicitario. El CRM te muestra cuántos quedan fuera y por qué.

[Ir a Hoy → Equipo](/?tab=equipo) · [Ir a Campañas](/campanas) · [Ir a Oportunidades](/oportunidades)

**Siguiente paso:** 👉 [Si eres vendedor](/ayuda/rol-vendedor), para saber qué ve tu equipo.
