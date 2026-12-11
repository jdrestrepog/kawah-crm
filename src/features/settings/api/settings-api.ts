import { queryOptions } from '@tanstack/react-query';
import type { StageKind, UserRole } from '@/lib/db';
import { supabase } from '@/lib/supabase';

export const settingsKeys = {
  all: ['settings'] as const,
  users: (companyId: string) => ['settings', 'users', companyId] as const,
  teams: (companyId: string) => ['settings', 'teams', companyId] as const,
  teamMembers: (companyId: string) => ['settings', 'team_members', companyId] as const,
  pipeline: (companyId: string) => ['settings', 'pipeline', companyId] as const,
};

export interface CompanyUserRow {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  can_export: boolean;
  is_active: boolean;
}

export interface TeamRow {
  id: string;
  name: string;
}

export interface TeamMemberRow {
  team_id: string;
  user_id: string;
}

export interface PipelineStageRow {
  id: string;
  pipeline_id: string;
  name: string;
  position: number;
  kind: StageKind;
  probability: number;
  is_active: boolean;
}

export function companyUsersQuery(companyId: string) {
  return queryOptions({
    queryKey: settingsKeys.users(companyId),
    queryFn: async (): Promise<CompanyUserRow[]> => {
      const { data, error } = await supabase
        .from('user_profiles')
        .select('id, full_name, email, role, can_export, is_active')
        .order('full_name');
      if (error) throw new Error(error.message);
      return data;
    },
  });
}

export function teamsQuery(companyId: string) {
  return queryOptions({
    queryKey: settingsKeys.teams(companyId),
    queryFn: async (): Promise<TeamRow[]> => {
      const { data, error } = await supabase
        .from('teams')
        .select('id, name')
        .order('name');
      if (error) throw new Error(error.message);
      return data;
    },
  });
}

export function teamMembersQuery(companyId: string) {
  return queryOptions({
    queryKey: settingsKeys.teamMembers(companyId),
    queryFn: async (): Promise<TeamMemberRow[]> => {
      const { data, error } = await supabase
        .from('team_members')
        .select('team_id, user_id');
      if (error) throw new Error(error.message);
      return data;
    },
  });
}

export function defaultPipelineQuery(companyId: string) {
  return queryOptions({
    queryKey: settingsKeys.pipeline(companyId),
    queryFn: async (): Promise<{ pipelineId: string | null; stages: PipelineStageRow[] }> => {
      const { data: pipeline, error: pError } = await supabase
        .from('pipelines')
        .select('id')
        .eq('is_default', true)
        .maybeSingle();
      if (pError) throw new Error(pError.message);
      if (!pipeline) return { pipelineId: null, stages: [] };

      const { data: stages, error: sError } = await supabase
        .from('pipeline_stages')
        .select('id, pipeline_id, name, position, kind, probability, is_active')
        .eq('pipeline_id', pipeline.id)
        .order('position');
      if (sError) throw new Error(sError.message);
      return { pipelineId: pipeline.id, stages };
    },
  });
}

export async function updateUserPermissions(
  userId: string,
  patch: { role?: UserRole; can_export?: boolean; is_active?: boolean },
): Promise<void> {
  const fromFn = supabase.from.bind(supabase) as unknown as (table: string) => {
    update: (p: Record<string, unknown>) => {
      eq: (col: string, val: string) => Promise<{ error: { message: string } | null }>;
    };
  };
  const { error } = await fromFn('user_profiles').update(patch).eq('id', userId);
  if (error) throw new Error(error.message);
}

export async function createTeam(companyId: string, name: string): Promise<void> {
  const { error } = await supabase
    .from('teams')
    .insert({ company_id: companyId, name: name.trim() });
  if (error) throw new Error(error.message);
}

export async function addTeamMember(
  companyId: string,
  teamId: string,
  userId: string,
): Promise<void> {
  const { error } = await supabase
    .from('team_members')
    .insert({ company_id: companyId, team_id: teamId, user_id: userId });
  if (error) throw new Error(error.message);
}

export async function removeTeamMember(teamId: string, userId: string): Promise<void> {
  const { error } = await supabase
    .from('team_members')
    .delete()
    .eq('team_id', teamId)
    .eq('user_id', userId);
  if (error) throw new Error(error.message);
}

export async function createPipelineStage(params: {
  companyId: string;
  pipelineId: string;
  name: string;
  kind: StageKind;
  probability: number;
  position: number;
}): Promise<void> {
  const { error } = await supabase.from('pipeline_stages').insert({
    company_id: params.companyId,
    pipeline_id: params.pipelineId,
    name: params.name.trim(),
    kind: params.kind,
    probability: params.probability,
    position: params.position,
  });
  if (error) throw new Error(error.message);
}

export async function updatePipelineStage(
  stageId: string,
  patch: { name?: string; probability?: number; is_active?: boolean; position?: number },
): Promise<void> {
  const { error } = await supabase
    .from('pipeline_stages')
    .update(patch)
    .eq('id', stageId);
  if (error) throw new Error(error.message);
}
