import { useQuery } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { useId, useState, type KeyboardEvent } from 'react';
import { Input } from '@/components/ui/Field';
import { useAuth } from '@/features/auth/AuthProvider';
import { companyTagsQuery } from '../api/tags-api';
import { addTag, MAX_TAGS } from '../tag-utils';

/** Campo de etiquetas libres con sugerencias de la empresa (RF-44). */
export function TagInput({
  value,
  onChange,
  label = 'Etiquetas',
  hint = 'Escribe y pulsa Enter o coma. Ej.: vip, feria 2026.',
}: {
  value: string[];
  onChange: (tags: string[]) => void;
  label?: string;
  hint?: string;
}) {
  const { company } = useAuth();
  const id = useId();
  const [draft, setDraft] = useState('');
  const suggestions = useQuery({
    ...companyTagsQuery(company?.id ?? ''),
    enabled: Boolean(company),
  });

  function commit(raw: string) {
    onChange(addTag(value, raw));
    setDraft('');
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      if (draft.trim()) commit(draft);
    } else if (e.key === 'Backspace' && !draft && value.length > 0) {
      onChange(value.slice(0, -1));
    }
  }

  const listId = `${id}-sugerencias`;
  const options = (suggestions.data ?? []).filter((t) => !value.includes(t));

  return (
    <div>
      <label
        htmlFor={id}
        className="mb-1.5 block text-[12px] font-semibold tracking-wide text-muted-foreground uppercase"
      >
        {label}
      </label>
      {value.length > 0 && (
        <ul className="mb-2 flex flex-wrap gap-1.5" aria-label="Etiquetas agregadas">
          {value.map((tag) => (
            <li
              key={tag}
              className="inline-flex items-center gap-1 rounded-chip bg-brand/10 px-2.5 py-0.5 text-xs font-semibold text-brand"
            >
              {tag}
              <button
                type="button"
                aria-label={`Quitar etiqueta ${tag}`}
                className="cursor-pointer rounded-chip hover:bg-brand/20 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                onClick={() => onChange(value.filter((t) => t !== tag))}
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <Input
        id={id}
        list={listId}
        value={draft}
        disabled={value.length >= MAX_TAGS}
        aria-describedby={`${id}-hint`}
        onChange={(e) => {
          const next = e.target.value;
          // Elegir una sugerencia del datalist la agrega de inmediato
          if (options.includes(next.trim().toLowerCase())) commit(next);
          else setDraft(next);
        }}
        onKeyDown={onKeyDown}
        onBlur={() => draft.trim() && commit(draft)}
      />
      <datalist id={listId}>
        {options.map((t) => (
          <option key={t} value={t} />
        ))}
      </datalist>
      <p id={`${id}-hint`} className="mt-1 text-xs text-muted-foreground">
        {value.length >= MAX_TAGS ? `Máximo ${MAX_TAGS} etiquetas.` : hint}
      </p>
    </div>
  );
}

/** Etiquetas en solo lectura, para listas y fichas. */
export function TagList({ tags }: { tags: string[] }) {
  if (tags.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-1" aria-label="Etiquetas">
      {tags.map((tag) => (
        <li
          key={tag}
          className="rounded-chip bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground"
        >
          {tag}
        </li>
      ))}
    </ul>
  );
}
