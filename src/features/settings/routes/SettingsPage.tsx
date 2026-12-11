import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Plus, UserMinus, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ErrorState, LoadingState, PageHeader } from '@/components/ui/States';
import { useAuth } from '@/features/auth/AuthProvider';
import type { StageKind, UserRole } from '@/lib/db';
import { ROLE_LABELS } from '@/lib/permissions';
import {
  addTeamMember,
  companyUsersQuery,
  createPipelineStage,
  createTeam,
  defaultPipelineQuery,
  removeTeamMember,
  settingsKeys,
  teamMembersQuery,
  teamsQuery,
  updatePipelineStage,
  updateUserPermissions,
} from '../api/settings-api';
import { BrandingTab, RemindersTab, TemplatesTab } from '@/features/messaging';
import { LeadFormsTab } from '@/features/lead-forms';
import { InvitationsPanel, PasswordResetButton } from '@/features/users';
import { PosConnectionsTab } from '@/features/pos-integration';
import { SupportAccessTab } from '../components/SupportAccessTab';
import {
  createStageSchema,
  createTeamSchema,
  type CreateStageInput,
  type CreateTeamInput,
} from '../schemas/settings-schemas';

const STAGE_KIND_LABELS: Record<StageKind, string> = {
  open: 'Abierta',
  won: 'Ganado',
  lost: 'Perdido',
};

export function SettingsPage() {
  const { company, profile } = useAuth();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const activeTab =
    tabParam === 'equipos' ||
    tabParam === 'pipeline' ||
    tabParam === 'plantillas' ||
    tabParam === 'marca' ||
    tabParam === 'recordatorios' ||
    tabParam === 'formularios' ||
    tabParam === 'pos' ||
    tabParam === 'soporte'
      ? tabParam
      : 'usuarios';

  const companyId = company?.id ?? '';
  const [selectedUserByTeam, setSelectedUserByTeam] = useState<Record<string, string>>({});
  const [actionError, setActionError] = useState<string | null>(null);

  const usersQ = useQuery({ ...companyUsersQuery(companyId), enabled: Boolean(companyId) });
  const teamsQ = useQuery({ ...teamsQuery(companyId), enabled: Boolean(companyId) });
  const membersQ = useQuery({ ...teamMembersQuery(companyId), enabled: Boolean(companyId) });
  const pipelineQ = useQuery({ ...defaultPipelineQuery(companyId), enabled: Boolean(companyId) });

  const teamForm = useForm<CreateTeamInput>({
    resolver: zodResolver(createTeamSchema),
    defaultValues: { name: '' },
  });

  const stageForm = useForm<CreateStageInput>({
    resolver: zodResolver(createStageSchema),
    defaultValues: { name: '', kind: 'open', probability: 50 },
  });

  const updateUserMut = useMutation({
    mutationFn: ({
      userId,
      patch,
    }: {
      userId: string;
      patch: { role?: UserRole; can_export?: boolean; is_active?: boolean };
    }) => updateUserPermissions(userId, patch),
    onSuccess: () => {
      setActionError(null);
      queryClient.invalidateQueries({ queryKey: settingsKeys.users(companyId) });
    },
    onError: (err) =>
      setActionError(err instanceof Error ? err.message : 'Error al actualizar usuario'),
  });

  const createTeamMut = useMutation({
    mutationFn: (input: CreateTeamInput) => createTeam(companyId, input.name),
    onSuccess: () => {
      setActionError(null);
      teamForm.reset();
      queryClient.invalidateQueries({ queryKey: settingsKeys.teams(companyId) });
    },
    onError: (err) => setActionError(err instanceof Error ? err.message : 'Error al crear equipo'),
  });

  const addMemberMut = useMutation({
    mutationFn: ({ teamId, userId }: { teamId: string; userId: string }) =>
      addTeamMember(companyId, teamId, userId),
    onSuccess: (_data, vars) => {
      setActionError(null);
      setSelectedUserByTeam((prev) => ({ ...prev, [vars.teamId]: '' }));
      queryClient.invalidateQueries({ queryKey: settingsKeys.teamMembers(companyId) });
    },
    onError: (err) =>
      setActionError(err instanceof Error ? err.message : 'Error al agregar miembro'),
  });

  const removeMemberMut = useMutation({
    mutationFn: ({ teamId, userId }: { teamId: string; userId: string }) =>
      removeTeamMember(teamId, userId),
    onSuccess: () => {
      setActionError(null);
      queryClient.invalidateQueries({ queryKey: settingsKeys.teamMembers(companyId) });
    },
    onError: (err) =>
      setActionError(err instanceof Error ? err.message : 'Error al quitar miembro'),
  });

  const createStageMut = useMutation({
    mutationFn: (input: CreateStageInput) => {
      const pipelineId = pipelineQ.data?.pipelineId;
      if (!pipelineId) throw new Error('No se encontró el pipeline por defecto');
      const maxPos = Math.max(0, ...(pipelineQ.data?.stages.map((s) => s.position) ?? [0]));
      return createPipelineStage({
        companyId,
        pipelineId,
        name: input.name,
        kind: input.kind,
        probability: input.probability,
        position: maxPos + 1,
      });
    },
    onSuccess: () => {
      setActionError(null);
      stageForm.reset({ name: '', kind: 'open', probability: 50 });
      queryClient.invalidateQueries({ queryKey: settingsKeys.pipeline(companyId) });
      queryClient.invalidateQueries({ queryKey: ['opportunities'] });
    },
    onError: (err) => setActionError(err instanceof Error ? err.message : 'Error al crear etapa'),
  });

  const updateStageMut = useMutation({
    mutationFn: ({
      stageId,
      patch,
    }: {
      stageId: string;
      patch: { is_active?: boolean; position?: number };
    }) => updatePipelineStage(stageId, patch),
    onSuccess: () => {
      setActionError(null);
      queryClient.invalidateQueries({ queryKey: settingsKeys.pipeline(companyId) });
      queryClient.invalidateQueries({ queryKey: ['opportunities'] });
    },
    onError: (err) =>
      setActionError(err instanceof Error ? err.message : 'Error al actualizar etapa'),
  });

  async function moveStage(index: number, direction: -1 | 1) {
    const stages = pipelineQ.data?.stages ?? [];
    const current = stages[index];
    const target = stages[index + direction];
    if (!current || !target) return;
    await updateStageMut.mutateAsync({ stageId: current.id, patch: { position: target.position } });
    await updateStageMut.mutateAsync({ stageId: target.id, patch: { position: current.position } });
  }

  if (profile?.role !== 'admin') {
    return (
      <Card className="p-8 text-center">
        <p className="text-muted-foreground">
          Solo el administrador puede configurar usuarios, equipos y etapas del pipeline.
        </p>
      </Card>
    );
  }

  const users = usersQ.data ?? [];
  const teams = teamsQ.data ?? [];
  const teamMembers = membersQ.data ?? [];
  const stages = pipelineQ.data?.stages ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Configuración"
        description={`${company?.name ?? ''} · Usuarios, permisos de exportación, equipos y etapas del pipeline.`}
      />

      {actionError && (
        <div className="rounded-control border border-state-lost/30 bg-state-lost/5 px-4 py-3 text-sm text-state-lost">
          {actionError}
        </div>
      )}

      {/* Pestañas en URL */}
      <div className="flex gap-2 border-b border-border">
        {[
          { key: 'usuarios', label: 'Usuarios y permisos' },
          { key: 'equipos', label: 'Equipos' },
          { key: 'pipeline', label: 'Etapas del pipeline' },
          { key: 'plantillas', label: 'Plantillas' },
          { key: 'marca', label: 'Marca' },
          { key: 'recordatorios', label: 'Recordatorios' },
          { key: 'formularios', label: 'Formularios' },
          { key: 'pos', label: 'Conexiones POS' },
          { key: 'soporte', label: 'Acceso soporte' },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setSearchParams({ tab: tab.key })}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors cursor-pointer ${
              activeTab === tab.key
                ? 'border-brand text-brand'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: Usuarios y permisos */}
      {activeTab === 'usuarios' && (
        <>
          <InvitationsPanel />
          <Card className="p-6">
            <h2 className="text-[20px] font-semibold text-foreground">Usuarios y roles</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              El permiso de exportación masiva aplica a gerentes (los administradores siempre pueden
              exportar; vendedores y soporte no).
            </p>

            {usersQ.isLoading ? (
              <LoadingState />
            ) : usersQ.isError ? (
              <ErrorState error={usersQ.error} onRetry={() => usersQ.refetch()} />
            ) : users.length === 0 ? (
              <p className="mt-4 text-sm text-muted-foreground">No hay usuarios registrados.</p>
            ) : (
              <div className="mt-4 divide-y divide-border">
                {users.map((u) => {
                  const isSelf = u.id === profile.id;
                  return (
                    <div
                      key={u.id}
                      className="flex flex-wrap items-center justify-between gap-4 py-3"
                    >
                      <div>
                        <p className="font-medium text-foreground">
                          {u.full_name}{' '}
                          {isSelf && <span className="text-xs text-muted-foreground">(Tú)</span>}
                        </p>
                        <p className="text-xs text-muted-foreground">{u.email}</p>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <select
                          aria-label={`Rol de ${u.full_name}`}
                          value={u.role}
                          disabled={isSelf || updateUserMut.isPending}
                          onChange={(e) =>
                            updateUserMut.mutate({
                              userId: u.id,
                              patch: { role: e.target.value as UserRole },
                            })
                          }
                          className="h-9 rounded-control bg-muted px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-brand disabled:opacity-60"
                        >
                          {(
                            ['admin', 'manager', 'sales', 'support', 'assistant'] as UserRole[]
                          ).map((role) => (
                            <option key={role} value={role}>
                              {ROLE_LABELS[role]}
                            </option>
                          ))}
                        </select>

                        {u.role === 'manager' && (
                          <label className="inline-flex items-center gap-2 text-xs text-foreground">
                            <input
                              type="checkbox"
                              checked={u.can_export}
                              disabled={updateUserMut.isPending}
                              onChange={(e) =>
                                updateUserMut.mutate({
                                  userId: u.id,
                                  patch: { can_export: e.target.checked },
                                })
                              }
                              className="h-4 w-4 accent-brand"
                            />
                            Puede exportar CSV
                          </label>
                        )}

                        {!isSelf && <PasswordResetButton userId={u.id} fullName={u.full_name} />}
                        {!isSelf && (
                          <button
                            type="button"
                            disabled={updateUserMut.isPending}
                            onClick={() =>
                              updateUserMut.mutate({
                                userId: u.id,
                                patch: { is_active: !u.is_active },
                              })
                            }
                            className="rounded-full bg-muted px-3 py-1 text-xs font-medium text-foreground hover:bg-muted/80 cursor-pointer"
                          >
                            {u.is_active ? 'Activo' : 'Inactivo'}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </>
      )}

      {/* TAB 2: Equipos y miembros */}
      {activeTab === 'equipos' && (
        <Card className="p-6 space-y-6">
          <div>
            <h2 className="text-[20px] font-semibold text-foreground">Equipos</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Los vendedores ven sus propios registros y los compartidos con su equipo.
            </p>
          </div>

          <form
            onSubmit={teamForm.handleSubmit((values) => createTeamMut.mutate(values))}
            className="flex flex-col sm:flex-row gap-3"
          >
            <div className="flex-1">
              <input
                type="text"
                {...teamForm.register('name')}
                placeholder="Nombre del equipo (ej. Ventas Bogotá)"
                className="h-10 w-full rounded-control bg-muted px-3 text-[15px] text-foreground outline-none focus:ring-2 focus:ring-brand"
              />
              {teamForm.formState.errors.name && (
                <p className="mt-1 text-xs text-state-lost">
                  {teamForm.formState.errors.name.message}
                </p>
              )}
            </div>
            <Button type="submit" disabled={createTeamMut.isPending}>
              <Plus className="h-4 w-4" />
              Crear equipo
            </Button>
          </form>

          {teamsQ.isLoading || membersQ.isLoading ? (
            <LoadingState />
          ) : teamsQ.isError ? (
            <ErrorState error={teamsQ.error} onRetry={() => teamsQ.refetch()} />
          ) : teams.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aún no hay equipos creados.</p>
          ) : (
            <div className="space-y-4">
              {teams.map((team) => {
                const memberIds = new Set(
                  teamMembers.filter((m) => m.team_id === team.id).map((m) => m.user_id),
                );
                const members = users.filter((u) => memberIds.has(u.id));
                const availableUsers = users.filter((u) => !memberIds.has(u.id) && u.is_active);
                const chosenUserId = selectedUserByTeam[team.id] ?? '';

                return (
                  <div key={team.id} className="rounded-control border border-border p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-semibold text-foreground">{team.name}</h3>
                      <span className="text-xs text-muted-foreground">
                        {members.length} {members.length === 1 ? 'miembro' : 'miembros'}
                      </span>
                    </div>

                    {members.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {members.map((m) => (
                          <span
                            key={m.id}
                            className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1 text-xs font-medium text-foreground"
                          >
                            {m.full_name}
                            <button
                              type="button"
                              aria-label={`Quitar a ${m.full_name} de ${team.name}`}
                              onClick={() =>
                                removeMemberMut.mutate({ teamId: team.id, userId: m.id })
                              }
                              className="text-muted-foreground hover:text-state-lost cursor-pointer"
                            >
                              <UserMinus className="h-3.5 w-3.5" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}

                    {availableUsers.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <select
                          aria-label={`Agregar miembro a ${team.name}`}
                          value={chosenUserId}
                          onChange={(e) =>
                            setSelectedUserByTeam((prev) => ({
                              ...prev,
                              [team.id]: e.target.value,
                            }))
                          }
                          className="h-9 rounded-control bg-muted px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-brand"
                        >
                          <option value="">Seleccionar usuario...</option>
                          {availableUsers.map((u) => (
                            <option key={u.id} value={u.id}>
                              {u.full_name} ({ROLE_LABELS[u.role]})
                            </option>
                          ))}
                        </select>
                        <Button
                          type="button"
                          variant="secondary"
                          disabled={!chosenUserId || addMemberMut.isPending}
                          onClick={() =>
                            addMemberMut.mutate({ teamId: team.id, userId: chosenUserId })
                          }
                        >
                          <UserPlus className="h-4 w-4" />
                          Agregar
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      )}

      {/* TAB 3: Etapas del pipeline */}
      {activeTab === 'pipeline' && (
        <Card className="p-6 space-y-6">
          <div>
            <h2 className="text-[20px] font-semibold text-foreground">Etapas del pipeline</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Agrega, reordena o desactiva etapas del tablero de oportunidades de tu empresa.
            </p>
          </div>

          <form
            onSubmit={stageForm.handleSubmit((values) => createStageMut.mutate(values))}
            className="grid gap-3 sm:grid-cols-4 items-start"
          >
            <div className="sm:col-span-2">
              <input
                type="text"
                {...stageForm.register('name')}
                placeholder="Nombre de la etapa"
                className="h-10 w-full rounded-control bg-muted px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-brand"
              />
              {stageForm.formState.errors.name && (
                <p className="mt-1 text-xs text-state-lost">
                  {stageForm.formState.errors.name.message}
                </p>
              )}
            </div>

            <select
              {...stageForm.register('kind')}
              className="h-10 rounded-control bg-muted px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-brand"
            >
              <option value="open">Abierta</option>
              <option value="won">Ganado</option>
              <option value="lost">Perdido</option>
            </select>

            <div className="flex gap-2">
              <input
                type="number"
                min={0}
                max={100}
                {...stageForm.register('probability')}
                aria-label="Probabilidad (%)"
                className="h-10 w-20 rounded-control bg-muted px-3 text-sm tabular-nums text-foreground outline-none focus:ring-2 focus:ring-brand"
              />
              <Button type="submit" disabled={createStageMut.isPending} className="flex-1">
                <Plus className="h-4 w-4" />
                Agregar
              </Button>
            </div>
          </form>

          {pipelineQ.isLoading ? (
            <LoadingState />
          ) : pipelineQ.isError ? (
            <ErrorState error={pipelineQ.error} onRetry={() => pipelineQ.refetch()} />
          ) : stages.length === 0 ? (
            <p className="text-sm text-muted-foreground">No hay etapas configuradas.</p>
          ) : (
            <div className="divide-y divide-border">
              {stages.map((stage, idx) => (
                <div
                  key={stage.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-xs text-muted-foreground w-6">
                      #{stage.position}
                    </span>
                    <div>
                      <p className="font-medium text-foreground">{stage.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {STAGE_KIND_LABELS[stage.kind]} · {stage.probability} %
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={idx === 0 || updateStageMut.isPending}
                      onClick={() => moveStage(idx, -1)}
                      aria-label={`Subir ${stage.name}`}
                      className="rounded-control p-1.5 text-muted-foreground hover:bg-muted disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === stages.length - 1 || updateStageMut.isPending}
                      onClick={() => moveStage(idx, 1)}
                      aria-label={`Bajar ${stage.name}`}
                      className="rounded-control p-1.5 text-muted-foreground hover:bg-muted disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={updateStageMut.isPending}
                      onClick={() =>
                        updateStageMut.mutate({
                          stageId: stage.id,
                          patch: { is_active: !stage.is_active },
                        })
                      }
                      className="rounded-full bg-muted px-3 py-1 text-xs font-medium text-foreground hover:bg-muted/80 cursor-pointer"
                    >
                      {stage.is_active ? 'Activa' : 'Inactiva'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}
      {/* TAB 4: Plantillas (RF-34) */}
      {activeTab === 'plantillas' && <TemplatesTab companyId={companyId} />}

      {/* TAB 5: Marca básica (RF-51) */}
      {activeTab === 'marca' && <BrandingTab companyId={companyId} />}

      {activeTab === 'recordatorios' && <RemindersTab companyId={companyId} />}

      {activeTab === 'formularios' && <LeadFormsTab companyId={companyId} />}

      {/* TAB 6: Conexiones POS */}
      {activeTab === 'pos' && <PosConnectionsTab companyId={companyId} />}

      {/* TAB 5: Acceso soporte (RF-21, RF-22) */}
      {activeTab === 'soporte' && <SupportAccessTab companyId={companyId} />}
    </div>
  );
}
