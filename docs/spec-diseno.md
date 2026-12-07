# Kawah CRM — Spec de diseño (v0.2)

Dec 7, 2026 · @Juan David Rpo

## Resumen

Kawah CRM aplica el sistema de diseño de la familia **Kawah** para verse igual que Kawah POS, Kawah Tech y el resto de productos. Lo único propio del CRM es su color de acento: **Petróleo**.

Fuentes:

- Familia Kawah: `fe-app/docs/specs/kawah-brand-k/spec.md`, tokens de `fe-app/src/index.css` y componente `fe-app/src/components/brand/KawahLogo.tsx` (repo de KawahPOS) \[C\].
- CRM: sección "Identidad visual" de [spec-kawah-crm.md](spec-kawah-crm.md) \[C\].

Etiquetas: **\[C\]** confirmado, **\[S\]** supuesto, **\[D1\]…\[D5\]** decisión de diseño aprobada (ver al final).

Este documento es la referencia de diseño del CRM y reemplaza la sección "Identidad visual" de [spec-kawah-crm.md](spec-kawah-crm.md).

### Regla de oro

`--primary` es **Grafito**, nunca el color de marca. El acento del producto (`--brand`) se usa solo en la pierna de la K, el indicador activo del sidebar y detalles puntuales de marca (foco, enlaces, pestaña activa, etapas del embudo y serie principal de gráficos). Nunca como color de estado ni en botones primarios \[C\].

### Acentos de la familia

| Producto | Acento claro | Acento oscuro |
| --- | --- | --- |
| Kawah POS | Brasa `#C2410C` | — |
| Kawah Tech | Azul `#0066CC` | — |
| Kawah Coffee | Cafetal `#2E6B3F` | — |
| Kawah Labs | Violeta `#6D28D9` | — |
| **Kawah CRM** | **Petróleo `#0F766E`** | **`#5EEAD4`** \[D1\] |

## 1. Logo (K abierta)

Componente `KawahLogo` en SVG en línea, con la geometría exacta de la marca. No se modifican ángulos ni grosores \[C\].

| Atributo | Valor |
| --- | --- |
| `viewBox` | `0 0 100 100`, `fill="none"`, `strokeLinecap="round"` |
| Grosor | `strokeWidth = small ? 16 : 14` |
| Barra | `M28 16V84` (tinta principal) |
| Brazo | `M72 16L35 53` (tinta principal) |
| Pierna | `M53 65L72 84`; con `small` (16–24 px) `M56 68L72 84`. Color `--brand` |

Tonos:

| Tono | Uso | Tinta | Pierna |
| --- | --- | --- | --- |
| `auto` | Sigue la clase `.dark` | Grafito / `#F2F2F4` | Petróleo claro / oscuro |
| `color` | Fondo claro | `#1D1D1F` | `#0F766E` |
| `on-dark` | Sidebar y panel de acceso | `#F2F2F4` | `#5EEAD4` |
| `mono` | Impresión y contextos de un color | `currentColor` | `currentColor` |

- Firma: K + "kawah" (Figtree 700, −4 %) + "crm" (Figtree 500, gris `#6E6E73`), en minúsculas. En textos se escribe **Kawah CRM** \[C\].
- La K nunca va sola sin "crm" al lado, salvo en favicon e ícono de app \[C\].
- Ícono de app: `docs/assets/icono-crm-1024.png` (K clara sobre `#1D1D1F`).

## 2. Tokens de color

Los tokens siguen los nombres semánticos de la familia (`background`, `primary`, `muted`…) para que los componentes se puedan copiar entre productos. En este repo se declaran en `@theme` de Tailwind v4 ([lineamientos-frontend.md](lineamientos-frontend.md) §4). No se usan colores hex sueltos en componentes.

### Modo claro (`:root`)

| Token | HSL | Hex | Uso |
| --- | --- | --- | --- |
| `--background` | `240 11% 96%` | `#F5F5F7` Niebla | Fondo de página \[D2\] |
| `--foreground` | `240 3% 12%` | `#1D1D1F` Grafito | Texto |
| `--card` / `--popover` | `0 0% 100%` | `#FFFFFF` | Tarjetas, menús, diálogos |
| `--primary` | `240 3% 12%` | `#1D1D1F` | Botón primario |
| `--primary-foreground` | `0 0% 100%` | `#FFFFFF` | |
| `--secondary` / `--accent` | `240 5% 93%` | | Botón secundario, hover |
| `--muted` | `240 5% 94%` | | Fondos discretos, inputs |
| `--muted-foreground` | `240 2% 44%` | `#6E6E73` | Texto secundario |
| `--border` / `--input` | `240 10% 90%` | `#E3E3E8` | Bordes |
| `--ring` | | `#0F766E` Petróleo | Foco \[D3\] |
| `--brand` | | `#0F766E` Petróleo | Ver regla de oro |
| `--destructive` | `0 72% 51%` | `#DC2626` | Errores, perdido |
| `--success` | `142 71% 45%` | | Éxito \[D4\] |
| `--warning` | `38 92% 50%` | | Advertencia \[D4\] |
| `--pending` | `45 93% 47%` | | Pendiente \[D4\] |
| `--radius` | | `0.625rem` (10 px) | Radio base \[D5\] |

### Modo oscuro (`.dark`)

| Token | HSL | Hex |
| --- | --- | --- |
| `--background` | `220 6% 10%` | `#191A1C` |
| `--foreground` | `240 8% 95%` | `#F2F2F4` |
| `--card` / `--popover` | `225 6% 13%` | `#1F2023` |
| `--primary` | `240 8% 95%` | `#F2F2F4` |
| `--primary-foreground` | `240 3% 12%` | `#1D1D1F` |
| `--secondary` / `--accent` | `228 5% 18%` | |
| `--muted` | `228 5% 16%` | |
| `--muted-foreground` | `240 3% 64%` | `#A1A1A6` |
| `--border` / `--input` | `228 4% 21%` | `#333438` |
| `--brand` | | `#5EEAD4` \[D1\] |
| `--destructive` | `0 91% 71%` | |
| `--ring` | | `#5EEAD4` |
| Estados (ganado / en riesgo) | | `#4ADE80` / `#FBBF24` \[S\] |

### Sidebar

| Token | Claro | Oscuro |
| --- | --- | --- |
| `--sidebar` | `240 3% 12%` | `220 7% 8%` |
| `--sidebar-accent` (ítem activo) | `240 3% 18%` | `240 3% 18%` |
| `--sidebar-foreground` | `#F2F2F4` | `#F2F2F4` |

## 3. Tipografía

| Elemento | Fuente | Tamaño / peso |
| --- | --- | --- |
| Título | Figtree | 28 / 700 |
| Sección | Figtree | 20 / 600 |
| Cuerpo | Figtree | 15 / 400 |
| Etiqueta | Figtree, mayúsculas, `--muted-foreground` | 12 / 600 |
| IDs, NIT y referencias | IBM Plex Mono | — |

- Figtree 400, 500, 600 y 700 cargada localmente con `@fontsource/figtree`, sin Google Fonts por red \[C\]. IBM Plex Mono con `@fontsource/ibm-plex-mono` \[S\].
- `tabular-nums` en tablas, montos, contadores y KPIs. Montos alineados a la derecha, en COP: `$1.250.000` \[C\].

## 4. Patrones de interfaz

### Sidebar

- Fondo Grafito (`--sidebar`), logo con `tone="on-dark"`.
- Títulos de sección en gris neutro, sin colores por sección.
- Ítem activo: fondo `--sidebar-accent` y barra vertical izquierda de 3 px en `--brand`.

### Botones

| Variante | Estilo |
| --- | --- |
| Primario | Relleno Grafito (`bg-primary text-primary-foreground`) |
| Secundario | `--secondary`, texto `--foreground` |
| Fantasma | Sin fondo; hover `--accent` |
| `destructive` | Contorno rojo (borde y texto `--destructive`, fondo transparente) |
| Confirmación destructiva | Relleno rojo, solo en el botón final de un `AlertDialog` |

Nunca hay botones en Petróleo ni en verde \[C\].

### Componentes base

- Tarjetas con `--card`, borde de 1 px `--border` y radio \[D5\].
- Inputs de 40 px de alto con fondo `--muted`.
- Chips con radio 999 px.
- Estados vacíos con una frase y un botón.
- Sin degradados, manchas decorativas ni íconos ilustrados \[C\].
- Tarjetas sin sombra; sombra `shadow-floating` solo en menús, popovers y diálogos \[D2\].

### Estados de negocio

Ganado (`state-won` `#15803D`), en riesgo (`state-risk` `#B45309`) y perdido (`state-lost` `#DC2626`) usan siempre color **y** texto o ícono; nunca solo color \[C\]. Los tokens `success`, `warning` y `pending` de la familia se usan solo para fondos suaves \[D4\].

### Pantallas de acceso (login y registro)

- Panel lateral izquierdo sobre Grafito sólido, sin degradados ni manchas.
- Contenido: firma «kawah crm», titular, descripción breve y lista de beneficios alineada a la izquierda.
- En celular el panel se oculta o pasa arriba como encabezado compacto \[S\].

### Idioma, layout y accesibilidad

- Toda la interfaz, etiquetas, errores y toasts en español.
- Mobile-first, con modo oscuro completo por tokens.
- Contraste AA y foco siempre visible.

## Decisiones de diseño (7 de diciembre de 2026)

El sistema de la familia y el spec v0.4 del CRM no coincidían en estos puntos. Las cinco propuestas fueron aprobadas \[C\].

| # | Tema | Decisión |
| --- | --- | --- |
| D1 | Petróleo en oscuro | `#5EEAD4` (igual que el ícono de app) |
| D2 | Fondo y sombras | Como la familia: fondo Niebla `#F5F5F7` y tarjetas blancas. Sombra solo en menús, popovers y diálogos flotantes |
| D3 | Color del foco | Petróleo (`--ring`) |
| D4 | Colores de estado | Los del CRM (`#15803D`, `#B45309`, `#DC2626`) para texto e íconos por contraste AA; `success`, `warning` y `pending` de la familia para fondos suaves |
| D5 | Radio | `--radius` 10 px (`rounded-control`) en botones e inputs; 16 px (`rounded-card`) en tarjetas; 999 px (`rounded-chip`) en chips |

## Implementación

| Pieza | Archivo |
| --- | --- |
| Tokens claro y oscuro, fuentes, foco | [src/styles/globals.css](../src/styles/globals.css) |
| Logo y firma | [src/components/brand/KawahLogo.tsx](../src/components/brand/KawahLogo.tsx) |
| Sidebar | [src/components/layout/AppShell.tsx](../src/components/layout/AppShell.tsx) |
| Pantalla de acceso | [src/features/auth/LoginPage.tsx](../src/features/auth/LoginPage.tsx) |

Las clases de Tailwind usan los nombres semánticos: `bg-background`, `bg-card`, `text-foreground`, `text-muted-foreground`, `bg-primary text-primary-foreground`, `border-border`, `text-brand`, `bg-sidebar`, `text-state-won`, etc. El modo oscuro se activa con la clase `.dark` en `<html>`.
