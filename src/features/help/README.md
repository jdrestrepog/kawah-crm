# Centro de ayuda "¿Cómo lo hago?"

La ayuda para los clientes vive dentro del CRM, en `/ayuda` (spec: [docs/spec-centro-ayuda.md](../../../docs/spec-centro-ayuda.md)). Cada página es un archivo Markdown en `content/`, que Vite lee al compilar.

## Agregar o cambiar una página

1. Crea o edita `content/<slug>.md` con este encabezado:

   ```markdown
   ---
   slug: recompra
   title: 'Que tus clientes vuelvan a comprar'
   description: 'Programa la recompra al ganar y deja que Hoy te avise.'
   section: recetas # inicio | arranque | roles | recetas | pantallas | permisos | preguntas
   roles: [admin, manager, sales, assistant]
   order: 4
   keywords: [recompra, recomendación, tóner]
   screens: [/cuentas] # pantallas cuyo ícono ? lleva aquí (entrega A2)
   ---
   ```

2. Usa la plantilla única: **para qué sirve → gráfico → 3 pasos → GIF opcional → consejo → siguiente paso**. Más de 150 palabras: divide o convierte en gráfico.
3. Gráficos en bloques ` ```mermaid `. En `journey`, los nombres de sección no pueden llevar dos puntos (escribe "8 a. m.", no "8:00").
4. Botones de acción: enlaces que empiezan con "Ir a" hacia una ruta del CRM, por ejemplo `[Ir a Configuración → Marca](/configuracion?tab=marca)`. Si el rol del lector no puede entrar, el botón aparece bloqueado con "Esto lo hace el administrador". Las rutas permitidas están en `route-access.ts`.
5. Llamadas: `> 💡` consejo, `> ⚠️` atención, `> 🎬` video, `> 🛡️` datos personales.
6. Corre `npm test`: falla si hay un encabezado inválido, un enlace roto o un gráfico Mermaid con error.

Regla de mantenimiento (AGENTS.md): todo cambio que modifica una pantalla actualiza su página de ayuda en el mismo PR.
