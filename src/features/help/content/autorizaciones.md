---
slug: autorizaciones
title: 'Autorizaciones: por qué no me deja enviar'
description: 'Cuándo se puede enviar publicidad por WhatsApp y cómo pedir la autorización.'
section: permisos
roles: [admin, manager, sales, assistant]
order: 60
keywords:
  [
    autorización,
    consentimiento,
    no contactar,
    tope,
    publicidad,
    ley 1581,
    habeas data,
    no me deja enviar,
    bloqueado,
  ]
screens: []
---

**Para qué sirve:** enviar publicidad solo a quien la aceptó. Así cumples la Ley 1581 de 2012 y tus clientes no te bloquean.

```mermaid
flowchart TD
  A["💬 Quieres enviar publicidad<br/>campaña, recompra, cumpleaños"] --> B{"¿La empresa completó<br/>su marca?"}
  B -->|No| B1["⚙️ El administrador completa<br/>nombre, WhatsApp y política de datos"]
  B -->|Sí| C{"¿La persona<br/>autorizó?"}
  C -->|No sabemos| C1["🙋 Pídele la autorización<br/>y regístrala"]
  C -->|Pidió no contactar| C2["⛔ No se le envía publicidad"]
  C -->|Sí| D{"¿Recibió publicidad<br/>en los últimos 7 días?"}
  D -->|Sí| D1["⏳ Espera unos días"]
  D -->|No| E["✅ Se envía"]
```

## Publicidad o servicio

| Mensaje                                                                          | ¿Necesita autorización? |
| -------------------------------------------------------------------------------- | ----------------------- |
| Campañas, recompras, recomendaciones, cumpleaños                                 | ✅ Sí                   |
| Confirmar una cita, responder a un lead, seguimiento a una propuesta, bienvenida | ❌ No, es servicio      |

## Cómo conseguir la autorización en 3 pasos

1. **Pregunta:** "¿Te puedo enviar promociones y novedades por WhatsApp?"
2. Si dice que sí, en su ficha pulsa **Registrar autorización** y elige cómo lo autorizó.
3. Listo: queda guardado con tu nombre y la fecha, por si alguna vez lo piden.

```mermaid
flowchart LR
  F["🌐 Formulario web<br/>casilla opcional"] --> OK(("✅ Autorizó"))
  I["📄 Importación<br/>columna de autorización"] --> OK
  M["🙋 De palabra o por WhatsApp<br/>Registrar autorización"] --> OK
  OK -->|"responde NO"| N["⛔ No contactar"]
```

[Ir a Leads](/leads) · [Ir a Cuentas](/cuentas)

```kawah-video
registrar-autorizacion
```

> 💡 **Consejo de experto:** pide la autorización en el momento de la venta, cuando el cliente está contento. "¿Te aviso cuando te toque la recarga?" funciona mejor que "¿Aceptas publicidad?".

> ⚠️ Si alguien te responde "NO" o "no me escriban más", pulsa **No contactar** en su ficha. Desde ese momento el CRM no deja enviarle publicidad.

> 🛡️ El tope de **un mensaje publicitario por semana** por persona cuida tu número de WhatsApp: si escribes demasiado, te reportan y te bloquean.

**Siguiente paso:** 👉 [Si eres vendedor](/ayuda/rol-vendedor)
