---
slug: pantalla-casos
title: 'Casos'
description: 'Solicitudes de soporte, consultas e incidentes de tus clientes.'
section: pantallas
roles: [admin, manager, sales, assistant, support]
order: 35
keywords: [casos, soporte, incidente, consulta, servicio, garantía, prioridad]
screens: [/casos]
---

**Para qué sirve:** que ningún problema de un cliente se quede sin resolver, y saber cuánto se demoran en resolverlo.

```mermaid
stateDiagram-v2
  [*] --> Abierto
  Abierto --> EnCurso
  EnCurso --> EsperandoAlCliente
  EsperandoAlCliente --> EnCurso
  EnCurso --> Resuelto: con la resolución escrita
  Resuelto --> Cerrado
  Cerrado --> [*]
```

## En 3 pasos

1. **Nuevo caso:** cuenta, contacto, tipo (soporte, consulta o incidente), prioridad y responsable.
2. Registra lo que vas haciendo como actividad y cambia el estado.
3. Para **Resolver** o **Cerrar**, escribe la resolución.

[Ir a Casos](/casos)

| Rol                             | Puede                        |
| ------------------------------- | ---------------------------- |
| Administrador, gerente, soporte | Crear y gestionar casos      |
| Vendedor                        | Ver los casos de sus cuentas |
