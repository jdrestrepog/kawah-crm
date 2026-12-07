export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type UserRole = 'admin' | 'manager' | 'sales' | 'support';
export type CompanyStatus = 'active' | 'suspended';
export type SourceSystem = 'kawahpos' | 'kawahtech';

export interface Database {
  public: {
    Tables: {
      companies: {
        Row: {
          id: string;
          name: string;
          nit: string | null;
          status: CompanyStatus;
          business_hours: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          nit?: string | null;
          status?: CompanyStatus;
          business_hours?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          nit?: string | null;
          status?: CompanyStatus;
          business_hours?: Json;
          updated_at?: string;
        };
        Relationships: [];
      };
      branches: {
        Row: {
          id: string;
          company_id: string;
          name: string;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          company_id: string;
          name: string;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          name?: string;
          is_active?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
      user_profiles: {
        Row: {
          id: string;
          company_id: string;
          full_name: string;
          email: string;
          role: UserRole;
          can_export: boolean;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          company_id: string;
          full_name: string;
          email: string;
          role: UserRole;
          can_export?: boolean;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          full_name?: string;
          email?: string;
          role?: UserRole;
          can_export?: boolean;
          is_active?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
      teams: {
        Row: {
          id: string;
          company_id: string;
          name: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          company_id: string;
          name: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          name?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      team_members: {
        Row: {
          company_id: string;
          team_id: string;
          user_id: string;
          created_at: string;
        };
        Insert: {
          company_id: string;
          team_id: string;
          user_id: string;
          created_at?: string;
        };
        Update: {
          company_id?: string;
          team_id?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      platform_support_access_logs: {
        Row: {
          id: string;
          company_id: string;
          actor_user_id: string;
          authorized_by_user_id: string | null;
          reason: string;
          scope: string;
          is_emergency: boolean;
          starts_at: string;
          expires_at: string;
          notified_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          company_id: string;
          actor_user_id: string;
          authorized_by_user_id?: string | null;
          reason: string;
          scope: string;
          is_emergency?: boolean;
          starts_at?: string;
          expires_at: string;
          notified_at?: string | null;
          created_at?: string;
        };
        Update: never;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: {
      company_status: CompanyStatus;
      user_role: UserRole;
      source_system: SourceSystem;
    };
  };
}
