---
slug: empieza
title: 'Empieza en 30 minutos'
description: 'Deja tu empresa lista para vender desde hoy.'
section: arranque
roles: [admin]
order: 1
keywords: [configurar, empezar, marca, usuarios, importar, formulario]
screens:
  [
    '/configuracion?tab=marca',
    '/configuracion?tab=plantillas',
    '/configuracion?tab=formularios',
    /datos,
  ]
---

**Para qué sirve:** dejar tu empresa lista para vender desde hoy. Lo hace el **administrador** (el dueño) una sola vez.

```mermaid
flowchart LR
  A["1️⃣ Marca<br/>5 min"] --> B["2️⃣ Tu equipo<br/>5 min"]
  B --> C["3️⃣ Plantillas<br/>5 min"]
  C --> D["4️⃣ Tus clientes<br/>10 min"]
  D --> E["5️⃣ Formulario web<br/>3 min"]
  E --> F["6️⃣ Primer WhatsApp<br/>2 min"]
  F --> G(("✅ Listo"))
```

## Lista de tareas

- [ ] **1. Tu marca** · Configuración → **Marca**
      Nombre comercial, WhatsApp de la empresa y enlace a tu **política de tratamiento de datos**. Sin estos tres datos el CRM no deja enviar publicidad.
      [Ir a Configuración → Marca](/configuracion?tab=marca)
- [ ] **2. Tu equipo** · Configuración → **Usuarios y permisos**
      Por ahora los usuarios nuevos los crea Kawah: envíanos nombre, correo y rol de cada persona. Luego, aquí ajustas su rol y si puede exportar.
      [Ir a Usuarios y permisos](/configuracion?tab=usuarios)
- [ ] **3. Tus plantillas** · Configuración → **Plantillas**
      Ya vienen plantillas de ejemplo (cumpleaños, recompra, confirmar cita…). Léelas y cámbiales el tono a tu estilo.
      [Ir a Plantillas](/configuracion?tab=plantillas)
- [ ] **4. Tus clientes** · **Importar / Exportar**
      Sube tu lista en CSV. Incluye la columna de autorización de WhatsApp solo si tus clientes la dieron.
      [Ir a Importar / Exportar](/datos)
- [ ] **5. Tu formulario web** · Configuración → **Formularios**
      Crea uno, copia el enlace y ponlo en tu Instagram. Los leads llegan solos.
      [Ir a Formularios](/configuracion?tab=formularios)
- [ ] **6. Tu primer WhatsApp** · **Leads**
      Abre un lead, pulsa **WhatsApp**, elige una plantilla y envía.
      [Ir a Leads](/leads)

```mermaid
stateDiagram-v2
  [*] --> SinMarca: Empresa nueva
  SinMarca --> ConMarca: Completas Marca
  ConMarca --> ConEquipo: Kawah crea tus usuarios
  ConEquipo --> ConClientes: Importas o llega el formulario
  ConClientes --> Vendiendo: Tu equipo abre Hoy cada día
  Vendiendo --> [*]
```

> 🎬 **GIF:** completar la marca y crear el formulario web (30 s).

> 💡 **Consejo de experto:** empieza con pocos clientes, pero bien cargados (nombre, celular y autorización). Es mejor 50 clientes con WhatsApp que 500 sin datos.

> ⚠️ Si importas una base sin autorización de WhatsApp, esas personas quedan como "desconocido": puedes escribirles por temas de servicio, pero no enviarles publicidad. Cuando te digan que sí, pulsa **Registrar autorización** en su ficha. [Cómo pedir la autorización](/ayuda/autorizaciones)

**Siguiente paso:** cada persona de tu equipo lee la página de su rol 👉 [Inicio](/ayuda)
