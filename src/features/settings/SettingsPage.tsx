import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ROLE_LABELS } from '../../lib/permissions';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../auth/AuthProvider';

export function SettingsPage() {
  const { company, profile } = useAuth();
  const queryClient = useQueryClient();
  const [teamName, setTeamName] = useState('');

  const { data: users = [] } = useQuery({
    queryKey: ['user_profiles', company?.id],
    enabled: Boolean(company?.id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('user_profiles')
        .select('*')
        .order('full_name');
      if (error) throw error;
      return data;
    },
  });

  const { data: teams = [] } = useQuery({
    queryKey: ['teams', company?.id],
    enabled: Boolean(company?.id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('teams')
        .select('*')
        .order('name');
      if (error) throw error;
      return data;
    },
  });

  const createTeamMutation = useMutation({
    mutationFn: async (name: string) => {
      if (!company) return;
      const { error } = await supabase
        .from('teams')
        .insert({ company_id: company.id, name: name.trim() });
      if (error) throw error;
    },
    onSuccess: () => {
      setTeamName('');
      queryClient.invalidateQueries({ queryKey: ['teams', company?.id] });
    },
  });

  if (profile?.role !== 'admin') {
    return (
      <div className="rounded-[16px] border border-border p-8 text-center">
        <p className="text-ink-secondary">
          Solo el administrador puede configurar usuarios y equipos.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-[28px] font-bold text-ink">Configuración</h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Empresa, usuarios, roles y equipos de trabajo.
        </p>
      </div>

      {/* Empresa */}
      <section className="rounded-[16px] border border-border p-6">
        <h2 className="text-[20px] font-semibold text-ink">Empresa</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <p className="text-[12px] font-semibold uppercase tracking-wide text-ink-secondary">
              Nombre
            </p>
            <p className="mt-1 text-[15px] font-medium">{company?.name}</p>
          </div>
          <div>
            <p className="text-[12px] font-semibold uppercase tracking-wide text-ink-secondary">
              NIT
            </p>
            <p className="mt-1 font-mono text-sm">
              {company?.nit ?? 'Sin registrar'}
            </p>
          </div>
        </div>
      </section>

      {/* Usuarios */}
      <section className="rounded-[16px] border border-border p-6">
        <h2 className="text-[20px] font-semibold text-ink">Usuarios</h2>
        {users.length === 0 ? (
          <p className="mt-4 text-sm text-ink-secondary">
            No hay usuarios registrados en esta empresa.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-border">
            {users.map((u) => (
              <div
                key={u.id}
                className="flex flex-wrap items-center justify-between gap-2 py-3"
              >
                <div>
                  <p className="font-medium text-ink">{u.full_name}</p>
                  <p className="text-xs text-ink-secondary">{u.email}</p>
                </div>
                <span className="rounded-full bg-panel px-3 py-1 text-xs font-medium text-ink">
                  {ROLE_LABELS[u.role]}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Equipos */}
      <section className="rounded-[16px] border border-border p-6">
        <h2 className="text-[20px] font-semibold text-ink">Equipos</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (teamName.trim()) createTeamMutation.mutate(teamName);
          }}
          className="mt-4 flex flex-col sm:flex-row gap-3"
        >
          <input
            type="text"
            value={teamName}
            onChange={(e) => setTeamName(e.target.value)}
            placeholder="Nombre del equipo (ej. Ventas Bogotá)"
            className="h-10 flex-1 rounded-lg bg-panel px-3 text-[15px] text-ink outline-none focus:ring-2 focus:ring-brand"
          />
          <button
            type="submit"
            disabled={createTeamMutation.isPending || !teamName.trim()}
            className="h-10 rounded-lg bg-ink px-5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            Crear equipo
          </button>
        </form>

        {teams.length === 0 ? (
          <p className="mt-4 text-sm text-ink-secondary">
            Aún no hay equipos creados.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-border">
            {teams.map((t) => (
              <li key={t.id} className="py-3 text-sm font-medium text-ink">
                {t.name}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
