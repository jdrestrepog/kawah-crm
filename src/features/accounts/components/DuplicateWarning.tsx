import { useQuery } from '@tanstack/react-query';
import { AlertTriangle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/features/auth/AuthProvider';
import { accountDuplicatesQuery } from '../api/accounts-api';

interface Props {
  document?: string | null;
  phone?: string | null;
  email?: string | null;
  excludeId?: string;
}

/** Sugiere cuentas que podrían ser la misma (RF-03). Nunca une registros. */
export function DuplicateWarning(props: Props) {
  const { company } = useAuth();
  const [debounced, setDebounced] = useState(props);
  const { document, phone, email, excludeId } = props;

  useEffect(() => {
    const h = setTimeout(() => setDebounced({ document, phone, email, excludeId }), 400);
    return () => clearTimeout(h);
  }, [document, phone, email, excludeId]);

  const options = accountDuplicatesQuery(company?.id ?? '', debounced);
  const { data } = useQuery({ ...options, enabled: Boolean(company) && options.enabled !== false });
  if (!data || data.length === 0) return null;

  return (
    <div role="status" className="rounded-control border border-state-risk/40 bg-state-risk/10 px-3 py-2 text-sm">
      <p className="flex items-center gap-2 font-semibold text-state-risk">
        <AlertTriangle className="h-4 w-4" aria-hidden="true" />
        Puede que esta cuenta ya exista
      </p>
      <ul className="mt-1 space-y-0.5 text-foreground">
        {data.map((d) => (
          <li key={d.id}>
            <Link to={`/cuentas/${d.id}`} className="text-brand underline" target="_blank" rel="noreferrer">
              {d.name}
            </Link>{' '}
            <span className="text-muted-foreground">· mismo {d.matchedBy.join(', ')}</span>
          </li>
        ))}
      </ul>
      <p className="mt-1 text-xs text-muted-foreground">Revísala antes de crear otra. Puedes guardar igual si es distinta.</p>
    </div>
  );
}
