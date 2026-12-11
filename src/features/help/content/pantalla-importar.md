---
slug: pantalla-importar
title: 'Importar / Exportar'
description: 'Sube tus clientes desde un CSV o descárgalos.'
section: pantallas
roles: [admin, manager, sales]
order: 38
keywords: [importar, exportar, csv, excel, duplicados, descargar]
screens: [/datos]
---

**Para qué sirve:** traer tu base de clientes de una vez y sacar tus datos cuando los necesites.

```mermaid
flowchart LR
  A["📄 Eliges el CSV"] --> B["🔍 El CRM revisa<br/>errores y duplicados"]
  B --> C{"¿Todo bien?"}
  C -->|Sí| D["✅ Importar"]
  C -->|No| E["✏️ Corriges el archivo"]
  E --> A
```

## En 3 pasos

1. Elige qué importas: **leads**, **cuentas** o **contactos**.
2. Sube el CSV y revisa el resumen: filas con error y posibles duplicados.
3. Confirma la importación.

[Ir a Importar / Exportar](/datos)

| Rol                  | Exportar                          |
| -------------------- | --------------------------------- |
| Administrador        | ✅                                |
| Gerente              | Si el administrador se lo permite |
| Vendedor y asistente | ❌                                |

```kawah-video
importar-csv
```

> 💡 Qué columnas llevar 👉 [Llena tu CRM](/ayuda/receta-llena-tu-crm)
