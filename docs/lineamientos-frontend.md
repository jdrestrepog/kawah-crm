# Lineamientos de frontend

Stack: Vite + React + TypeScript + Tailwind CSS v4 + React Router + TanStack Query + React Hook Form + Zod + Vitest. Backend: Supabase.

## 1. Principios
- Simple antes que ingenioso. Sin abstracciones hasta el tercer caso repetido.
- TypeScript estricto ("strict": true). Prohibido `any`; usar `unknown` y validar.
- Cada dato tiene un solo dueño: estado del servidor → TanStack Query; estado de formulario → React Hook Form; estado de URL (filtros, página, pestaña) → React Router; estado local de UI → useState. No duplicar datos del servidor en estado global.
- No agregar dependencias sin justificarlo en el PR (qué resuelve, peso, alternativa descartada).

## 2. Estructura de carpetas (por funcionalidad, no por tipo)
src/
  app/            arranque, providers, router, layout raíz
  features/<x>/   todo lo de una funcionalidad:
    api/          funciones de acceso a datos + queryOptions
    components/   componentes propios de la funcionalidad
    hooks/        hooks propios
    schemas/      esquemas Zod
    routes/       páginas de la funcionalidad
    index.ts      única API pública de la funcionalidad
  components/ui/  componentes base reutilizables (Button, Input, Card…)
  lib/            clientes y utilidades (supabase, queryClient, formato)
  types/          tipos generados de Supabase
- Una funcionalidad no importa archivos internos de otra; solo su index.ts.
- Nombres: componentes en PascalCase.tsx; hooks useAlgo.ts; resto en kebab-case.ts. Exports con nombre, no default (salvo donde la herramienta lo exija).
- Alias de importación `@/` hacia src/.

## 3. Vite y entorno
- Variables públicas solo con prefijo VITE_. Nunca poner secretos en el frontend: la llave service_role de Supabase jamás llega al cliente.
- Validar import.meta.env con Zod al arrancar (src/lib/env.ts); si falta una variable, la app falla con un mensaje claro.
- Code splitting por ruta con carga diferida.

## 4. Tailwind CSS v4
- Configuración en CSS con @theme (sin tailwind.config.js salvo necesidad), integrada con el plugin oficial de Vite.
- Los colores, tipografías, radios y espaciados de la marca se definen como tokens en @theme. Prohibido usar colores hex sueltos en los componentes.
- Modo oscuro con tokens, no duplicando clases a mano por componente.
- Si una lista de clases se repite en 3+ lugares, se vuelve componente en components/ui; no usar @apply para esconder clases.
- Variantes de componentes con una utilidad para combinar clases (ej. cn), sin concatenar strings a mano.
- Accesibilidad: foco visible siempre, contraste AA, nunca transmitir información solo con color.

## 5. React Router
- Rutas definidas en un solo lugar (src/app/router) con carga diferida por funcionalidad.
- Las rutas privadas se protegen en el router (guard de sesión), no dentro de cada página.
- Filtros, orden, página y pestaña activa viven en la URL (search params), para poder compartir y recargar.
- Cada sección tiene manejo de error (errorElement o equivalente) y una página 404.
- Los loaders de ruta, si se usan, solo precargan con queryClient.ensureQueryData; TanStack Query sigue siendo la fuente de datos.

## 6. TanStack Query
- Un QueryClient único en src/lib con valores por defecto explícitos (staleTime, retry) documentados.
- Query keys con una fábrica por funcionalidad, jerárquicas e incluyendo todo lo que cambia el resultado (incluida la empresa activa):
  leadKeys = { all: ['leads'], list: (companyId, filtros) => [...], detail: (companyId, id) => [...] }
- Definir consultas con queryOptions() en features/<x>/api y reutilizarlas en hooks, loaders y prefetch.
- Los componentes no llaman a Supabase directamente: llaman hooks que usan las funciones de api/.
- Toda mutación invalida o actualiza las keys afectadas. Actualización optimista solo donde la UX lo pida, siempre con rollback.
- Las funciones de acceso a datos lanzan error si Supabase devuelve error; nunca devuelven `data` nulo en silencio.
- Paginación del lado del servidor para listas que pueden crecer; nunca traer tablas completas.

## 7. React Hook Form + Zod
- Cada formulario tiene un esquema Zod en features/<x>/schemas; el tipo se deriva con z.infer. Nada de tipos escritos a mano en paralelo.
- Integración con zodResolver. Los mensajes de validación van en español, definidos en el esquema.
- El mismo esquema valida lo que se envía al backend; la base de datos sigue validando con restricciones y RLS (el frontend no es la última barrera).
- Los datos externos (respuestas de API, parámetros de URL, localStorage) se validan con Zod antes de usarlos.
- Formularios: botón de envío deshabilitado mientras envía, errores junto a cada campo, foco en el primer error, sin perder datos ante un error del servidor.

## 8. Supabase
- Un único cliente en src/lib/supabase.ts, tipado con los tipos generados (supabase gen types) en src/types. Regenerar los tipos en cada migración.
- Seleccionar columnas explícitas, nunca select('*') en código de producción.
- La seguridad vive en RLS. El frontend nunca filtra por empresa "por seguridad": filtra por UX y RLS garantiza el aislamiento.
- Migraciones solo como archivos SQL versionados en supabase/migrations, aplicadas por CI. Nunca cambios de esquema desde el panel.

## 9. Pruebas con Vitest
- Vitest + Testing Library, entorno jsdom. Probar comportamiento visible para el usuario, no detalles de implementación.
- Obligatorio probar: esquemas Zod, utilidades de lib/, hooks con lógica, formularios críticos y reglas de permisos en la UI.
- Las llamadas de red se simulan en el límite (funciones de api/ o un mock del cliente), no dentro de los componentes.
- Las pruebas de aislamiento por empresa y de RLS se hacen contra la base de datos (SQL), no solo en el frontend.
- Un bug corregido llega con la prueba que lo reproduce.

## 10. Calidad y flujo de trabajo
- Scripts obligatorios en package.json: dev, build, typecheck, lint, test. El CI corre typecheck, lint, test y build en cada PR; nada se une con el CI en rojo.
- ESLint + Prettier con la configuración del repo; sin desactivar reglas sin comentario que lo justifique.
- Ramas: feature/* → PR a develop → PR a main. Commits pequeños y descriptivos.
- Cada PR: qué cambia, por qué, cómo probarlo y capturas si toca la UI.

## 11. Rendimiento y UX
- Toda vista con datos maneja cuatro estados: cargando, vacío, error y con datos.
- Montos, fechas y números con formateadores centralizados en lib/format (es-CO, COP, zona America/Bogota).
- Listas largas paginadas; búsquedas con debounce.
- Sin console.log en código unido a develop.

## 12. Cómo trabaja el agente
- Antes de un cambio grande: plan corto y esperar aprobación.
- No inventar requisitos: si el spec no lo dice, preguntar o marcarlo como supuesto.
- No agregar librerías fuera de este stack sin aprobación.
- Al terminar una tarea, confirmar que typecheck, lint y test pasan, y decir qué quedó sin probar.
