import { useQuery } from '@tanstack/react-query';
import { Search, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/features/auth/AuthProvider';
import { globalSearchQuery, type SearchHit } from '../api/global-search-api';

export function GlobalSearchBar() {
  const { company, profile } = useAuth();
  const [raw, setRaw] = useState('');
  const [debounced, setDebounced] = useState('');
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(raw), 250);
    return () => clearTimeout(t);
  }, [raw]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      } else if (e.key === 'Escape') {
        setOpen(false);
      }
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!open) return;
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const query = useQuery(
    globalSearchQuery(company?.id ?? '', debounced, profile?.role ?? 'support'),
  );

  if (!company || !profile) return null;

  const groups: { title: string; items: SearchHit[] }[] = [
    { title: 'Leads', items: query.data?.leads ?? [] },
    { title: 'Cuentas', items: query.data?.accounts ?? [] },
    { title: 'Contactos', items: query.data?.contacts ?? [] },
    { title: 'Oportunidades', items: query.data?.opportunities ?? [] },
    { title: 'Casos', items: query.data?.cases ?? [] },
  ].filter((g) => g.items.length > 0);

  const showDropdown = open && debounced.trim().length >= 2;

  return (
    <div ref={containerRef} className="relative w-full max-w-md">
      <div className="relative flex items-center">
        <Search className="pointer-events-none absolute left-3 h-4 w-4 text-muted-foreground" />
        <input
          ref={inputRef}
          type="search"
          value={raw}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setRaw(e.target.value);
            setOpen(true);
          }}
          placeholder="Buscar leads, cuentas, contactos, casos… (⌘K)"
          aria-label="Búsqueda global"
          className="h-9 w-full rounded-control bg-muted pl-9 pr-8 text-sm text-foreground outline-none focus:ring-2 focus:ring-brand"
        />
        {raw && (
          <button
            type="button"
            aria-label="Limpiar búsqueda"
            onClick={() => {
              setRaw('');
              setDebounced('');
              inputRef.current?.focus();
            }}
            className="absolute right-2.5 text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {showDropdown && (
        <div className="absolute left-0 right-0 mt-2 z-50 rounded-card border border-border bg-card p-3">
          {query.isLoading ? (
            <p className="py-4 text-center text-xs text-muted-foreground">Buscando…</p>
          ) : query.isError ? (
            <p className="py-3 text-xs text-state-lost">No pudimos completar la búsqueda.</p>
          ) : groups.length === 0 ? (
            <p className="py-4 text-center text-xs text-muted-foreground">
              Sin coincidencias para “{debounced.trim()}”.
            </p>
          ) : (
            <div className="max-h-80 space-y-3 overflow-y-auto">
              {groups.map((group) => (
                <div key={group.title}>
                  <p className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    {group.title}
                  </p>
                  <ul className="space-y-0.5">
                    {group.items.map((item) => (
                      <li key={item.id}>
                        <Link
                          to={item.to}
                          onClick={() => setOpen(false)}
                          className="block rounded-control px-2.5 py-1.5 text-xs hover:bg-muted"
                        >
                          <p className="font-medium text-foreground truncate">{item.label}</p>
                          {item.subtitle && (
                            <p className="text-[11px] text-muted-foreground truncate">
                              {item.subtitle}
                            </p>
                          )}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
