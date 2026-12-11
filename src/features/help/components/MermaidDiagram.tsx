import { useEffect, useId, useState } from 'react';

type MermaidApi = (typeof import('mermaid'))['default'];

let mermaidPromise: Promise<MermaidApi> | null = null;

/** Carga Mermaid solo la primera vez que se necesita (pesa mucho). */
function loadMermaid(): Promise<MermaidApi> {
  mermaidPromise ??= import('mermaid').then((m) => m.default);
  return mermaidPromise;
}

function token(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

/** Colores de Kawah (docs/spec-diseno.md): Petróleo para bordes, sin degradados. */
/** Tonos de Petróleo para las ramas de los mapas (claro y oscuro), sin degradados. */
function mindmapScale(dark: boolean) {
  const fill = dark ? '#16302d' : '#e7f3f1';
  const label = dark ? '#5eead4' : '#0f766e';
  const scale: Record<string, string> = {};
  for (let i = 0; i < 12; i++) {
    scale[`cScale${i}`] = fill;
    scale[`cScaleLabel${i}`] = label;
    scale[`cScaleInv${i}`] = label;
  }
  // Nodo central del mapa: Petróleo sólido con texto claro
  scale.git0 = dark ? '#5eead4' : '#0f766e';
  scale.gitBranchLabel0 = dark ? '#0b1f1d' : '#ffffff';
  return scale;
}

function kawahTheme() {
  const dark = document.documentElement.classList.contains('dark');
  return {
    ...mindmapScale(dark),
    darkMode: dark,
    background: token('--card'),
    primaryColor: token('--card'),
    primaryBorderColor: token('--brand'),
    primaryTextColor: token('--foreground'),
    secondaryColor: token('--accent'),
    tertiaryColor: token('--muted'),
    lineColor: token('--muted-foreground'),
    textColor: token('--foreground'),
    mainBkg: token('--card'),
    nodeBorder: token('--brand'),
    clusterBkg: token('--muted'),
    fontFamily: 'Figtree, system-ui, sans-serif',
    fontSize: '15px',
  };
}

/** Vuelve a dibujar cuando cambia el modo claro u oscuro. */
function useDarkModeVersion(): number {
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const observer = new MutationObserver(() => setVersion((v) => v + 1));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);
  return version;
}

/** Gráfico Mermaid del centro de ayuda, con modo estricto (sin HTML ni scripts). */
export function MermaidDiagram({ code, title }: { code: string; title?: string }) {
  const id = `mmd-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const themeVersion = useDarkModeVersion();
  const [state, setState] = useState<{ svg: string; error: boolean; version: string } | null>(null);
  const key = `${themeVersion}:${code}`;

  useEffect(() => {
    let cancelled = false;
    loadMermaid()
      .then(async (mermaid) => {
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: 'strict',
          theme: 'base',
          themeVariables: kawahTheme(),
        });
        const { svg } = await mermaid.render(`${id}-${themeVersion}`, code);
        if (!cancelled) setState({ svg, error: false, version: key });
      })
      .catch(() => {
        if (!cancelled) setState({ svg: '', error: true, version: key });
      });
    return () => {
      cancelled = true;
    };
  }, [code, id, key, themeVersion]);

  if (!state || state.version !== key) {
    return (
      <div
        className="my-4 h-40 animate-pulse rounded-card bg-muted"
        role="img"
        aria-label={title ?? 'Cargando gráfico'}
      />
    );
  }
  if (state.error) {
    return (
      <pre className="my-4 overflow-x-auto rounded-control bg-muted p-3 text-xs text-muted-foreground">
        {code}
      </pre>
    );
  }
  return (
    <figure
      className="my-4 overflow-x-auto rounded-card border border-border bg-card p-4 [&_svg]:mx-auto [&_svg]:h-auto [&_svg]:max-w-full"
      role="img"
      aria-label={title ?? 'Gráfico'}
      // SVG generado por Mermaid en modo estricto a partir de contenido del repositorio
      dangerouslySetInnerHTML={{ __html: state.svg }}
    />
  );
}
