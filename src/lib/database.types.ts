export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      activities: {
        Row: {
          account_id: string | null
          body: string
          case_id: string | null
          company_id: string
          contact_id: string | null
          created_at: string
          id: string
          lead_id: string | null
          occurred_at: string
          opportunity_id: string | null
          owner_id: string
          source_id: string | null
          source_system: Database["public"]["Enums"]["source_system"] | null
          team_id: string | null
          type: Database["public"]["Enums"]["activity_type"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          body: string
          case_id?: string | null
          company_id: string
          contact_id?: string | null
          created_at?: string
          id?: string
          lead_id?: string | null
          occurred_at?: string
          opportunity_id?: string | null
          owner_id?: string
          source_id?: string | null
          source_system?: Database["public"]["Enums"]["source_system"] | null
          team_id?: string | null
          type: Database["public"]["Enums"]["activity_type"]
          updated_at?: string
        }
        Update: {
          account_id?: string | null
          body?: string
          case_id?: string | null
          company_id?: string
          contact_id?: string | null
          created_at?: string
          id?: string
          lead_id?: string | null
          occurred_at?: string
          opportunity_id?: string | null
          owner_id?: string
          source_id?: string | null
          source_system?: Database["public"]["Enums"]["source_system"] | null
          team_id?: string | null
          type?: Database["public"]["Enums"]["activity_type"]
          updated_at?: string
        }
        Relationships: []
      }
      accounts: {
        Row: {
          address: string | null
          archived_at: string | null
          city: string | null
          company_id: string
          created_at: string
          created_by: string | null
          document: string | null
          document_normalized: string | null
          document_type: string | null
          email: string | null
          email_normalized: string | null
          id: string
          last_activity_at: string | null
          industry: string | null
          kind: Database["public"]["Enums"]["account_kind"]
          name: string
          notes: string | null
          owner_id: string
          phone: string | null
          phone_normalized: string | null
          source_id: string | null
          source_system: Database["public"]["Enums"]["source_system"] | null
          status: Database["public"]["Enums"]["account_status"]
          team_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          archived_at?: string | null
          city?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          document?: string | null
          document_normalized?: never
          document_type?: string | null
          email?: string | null
          email_normalized?: never
          id?: string
          last_activity_at?: string | null
          industry?: string | null
          kind?: Database["public"]["Enums"]["account_kind"]
          name: string
          notes?: string | null
          owner_id: string
          phone?: string | null
          phone_normalized?: never
          source_id?: string | null
          source_system?: Database["public"]["Enums"]["source_system"] | null
          status?: Database["public"]["Enums"]["account_status"]
          team_id?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          archived_at?: string | null
          city?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          document?: string | null
          document_normalized?: never
          document_type?: string | null
          email?: string | null
          email_normalized?: never
          id?: string
          last_activity_at?: string | null
          industry?: string | null
          kind?: Database["public"]["Enums"]["account_kind"]
          name?: string
          notes?: string | null
          owner_id?: string
          phone?: string | null
          phone_normalized?: never
          source_id?: string | null
          source_system?: Database["public"]["Enums"]["source_system"] | null
          status?: Database["public"]["Enums"]["account_status"]
          team_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "accounts_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "accounts_company_id_owner_id_fkey"
            columns: ["company_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "user_profiles"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "accounts_company_id_team_id_fkey"
            columns: ["company_id", "team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["company_id", "id"]
          },
        ]
      }
      branches: {
        Row: {
          company_id: string
          created_at: string
          id: string
          is_active: boolean
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "branches_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      cases: {
        Row: {
          account_id: string
          assigned_to: string | null
          closed_at: string | null
          company_id: string
          contact_id: string | null
          created_at: string
          created_by: string | null
          description: string | null
          first_response_at: string | null
          id: string
          last_activity_at: string | null
          number: number
          opened_at: string
          priority: Database["public"]["Enums"]["case_priority"]
          resolution: string | null
          resolved_at: string | null
          source_system: Database["public"]["Enums"]["source_system"] | null
          status: Database["public"]["Enums"]["case_status"]
          subject: string
          type: Database["public"]["Enums"]["case_type"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_id: string
          assigned_to?: string | null
          closed_at?: string | null
          company_id: string
          contact_id?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          first_response_at?: string | null
          id?: string
          last_activity_at?: string | null
          number?: number
          opened_at?: string
          priority?: Database["public"]["Enums"]["case_priority"]
          resolution?: string | null
          resolved_at?: string | null
          source_system?: Database["public"]["Enums"]["source_system"] | null
          status?: Database["public"]["Enums"]["case_status"]
          subject: string
          type: Database["public"]["Enums"]["case_type"]
          updated_at?: string
        }
        Update: {
          account_id?: string
          assigned_to?: string | null
          closed_at?: string | null
          company_id?: string
          contact_id?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          first_response_at?: string | null
          id?: string
          last_activity_at?: string | null
          number?: number
          opened_at?: string
          priority?: Database["public"]["Enums"]["case_priority"]
          resolution?: string | null
          resolved_at?: string | null
          source_system?: Database["public"]["Enums"]["source_system"] | null
          status?: Database["public"]["Enums"]["case_status"]
          subject?: string
          type?: Database["public"]["Enums"]["case_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "cases_company_id_account_id_fkey"
            columns: ["company_id", "account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "cases_company_id_contact_id_fkey"
            columns: ["company_id", "contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "cases_company_id_assigned_to_fkey"
            columns: ["company_id", "assigned_to"]
            isOneToOne: false
            referencedRelation: "user_profiles"
            referencedColumns: ["company_id", "id"]
          },
        ]
      }
      companies: {
        Row: {
          business_hours: NonNullable<Json>
          created_at: string
          created_by: string | null
          id: string
          is_internal: boolean
          name: string
          nit: string | null
          status: Database["public"]["Enums"]["company_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          business_hours?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          id?: string
          is_internal?: boolean
          name: string
          nit?: string | null
          status?: Database["public"]["Enums"]["company_status"]
          updated_at?: string
        }
        Update: {
          business_hours?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          id?: string
          is_internal?: boolean
          name?: string
          nit?: string | null
          status?: Database["public"]["Enums"]["company_status"]
          updated_at?: string
        }
        Relationships: []
      }
      company_invitations: {
        Row: {
          accepted_at: string | null
          accepted_user_id: string | null
          can_export: boolean
          company_id: string
          created_at: string
          email: string
          email_normalized: string | null
          expires_at: string
          full_name: string
          id: string
          invited_by: string | null
          role: Database["public"]["Enums"]["user_role"]
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          accepted_user_id?: string | null
          can_export?: boolean
          company_id: string
          created_at?: string
          email: string
          email_normalized?: never
          expires_at?: string
          full_name: string
          id?: string
          invited_by?: string | null
          role: Database["public"]["Enums"]["user_role"]
        }
        Update: {
          accepted_at?: string | null
          accepted_user_id?: string | null
          can_export?: boolean
          company_id?: string
          created_at?: string
          email?: string
          email_normalized?: never
          expires_at?: string
          full_name?: string
          id?: string
          invited_by?: string | null
          role?: Database["public"]["Enums"]["user_role"]
        }
        Relationships: [
          {
            foreignKeyName: "company_invitations_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      contacts: {
        Row: {
          account_id: string
          archived_at: string | null
          company_id: string
          created_at: string
          created_by: string | null
          document: string | null
          document_normalized: string | null
          document_type: string | null
          email: string | null
          email_normalized: string | null
          first_name: string
          id: string
          is_primary: boolean
          job_title: string | null
          last_name: string | null
          notes: string | null
          phone: string | null
          phone_normalized: string | null
          source_id: string | null
          source_system: Database["public"]["Enums"]["source_system"] | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_id: string
          archived_at?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          document?: string | null
          document_normalized?: never
          document_type?: string | null
          email?: string | null
          email_normalized?: never
          first_name: string
          id?: string
          is_primary?: boolean
          job_title?: string | null
          last_name?: string | null
          notes?: string | null
          phone?: string | null
          phone_normalized?: never
          source_id?: string | null
          source_system?: Database["public"]["Enums"]["source_system"] | null
          updated_at?: string
        }
        Update: {
          account_id?: string
          archived_at?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          document?: string | null
          document_normalized?: never
          document_type?: string | null
          email?: string | null
          email_normalized?: never
          first_name?: string
          id?: string
          is_primary?: boolean
          job_title?: string | null
          last_name?: string | null
          notes?: string | null
          phone?: string | null
          phone_normalized?: never
          source_id?: string | null
          source_system?: Database["public"]["Enums"]["source_system"] | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "contacts_company_id_account_id_fkey"
            columns: ["company_id", "account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "contacts_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      leads: {
        Row: {
          archived_at: string | null
          business_name: string | null
          city: string | null
          company_id: string
          converted_account_id: string | null
          converted_at: string | null
          converted_contact_id: string | null
          converted_opportunity_id: string | null
          created_at: string
          created_by: string | null
          discard_notes: string | null
          discard_reason_id: string | null
          document: string | null
          document_normalized: string | null
          document_type: string | null
          email: string | null
          email_normalized: string | null
          first_contact_at: string | null
          first_name: string
          follow_up_on: string | null
          id: string
          last_activity_at: string | null
          interest: string | null
          is_inbound: boolean
          last_name: string | null
          notes: string | null
          owner_id: string
          phone: string | null
          phone_normalized: string | null
          source: string
          status: Database["public"]["Enums"]["lead_status"]
          team_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          business_name?: string | null
          city?: string | null
          company_id: string
          converted_account_id?: string | null
          converted_at?: string | null
          converted_contact_id?: string | null
          converted_opportunity_id?: string | null
          created_at?: string
          created_by?: string | null
          discard_notes?: string | null
          discard_reason_id?: string | null
          document?: string | null
          document_normalized?: never
          document_type?: string | null
          email?: string | null
          email_normalized?: never
          first_contact_at?: string | null
          first_name: string
          follow_up_on?: string | null
          id?: string
          last_activity_at?: string | null
          interest?: string | null
          is_inbound?: boolean
          last_name?: string | null
          notes?: string | null
          owner_id: string
          phone?: string | null
          phone_normalized?: never
          source?: string
          status?: Database["public"]["Enums"]["lead_status"]
          team_id?: string | null
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          business_name?: string | null
          city?: string | null
          company_id?: string
          converted_account_id?: string | null
          converted_at?: string | null
          converted_contact_id?: string | null
          converted_opportunity_id?: string | null
          created_at?: string
          created_by?: string | null
          discard_notes?: string | null
          discard_reason_id?: string | null
          document?: string | null
          document_normalized?: never
          document_type?: string | null
          email?: string | null
          email_normalized?: never
          first_contact_at?: string | null
          first_name?: string
          follow_up_on?: string | null
          id?: string
          last_activity_at?: string | null
          interest?: string | null
          is_inbound?: boolean
          last_name?: string | null
          notes?: string | null
          owner_id?: string
          phone?: string | null
          phone_normalized?: never
          source?: string
          status?: Database["public"]["Enums"]["lead_status"]
          team_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "leads_company_id_converted_account_id_fkey"
            columns: ["company_id", "converted_account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "leads_company_id_converted_contact_id_fkey"
            columns: ["company_id", "converted_contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "leads_company_id_converted_opportunity_id_fkey"
            columns: ["company_id", "converted_opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "leads_company_id_discard_reason_id_fkey"
            columns: ["company_id", "discard_reason_id"]
            isOneToOne: false
            referencedRelation: "loss_reasons"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "leads_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_company_id_owner_id_fkey"
            columns: ["company_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "user_profiles"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "leads_company_id_team_id_fkey"
            columns: ["company_id", "team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["company_id", "id"]
          },
        ]
      }
      loss_reasons: {
        Row: {
          applies_to_leads: boolean
          applies_to_opportunities: boolean
          company_id: string
          created_at: string
          id: string
          is_active: boolean
          name: string
          position: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          applies_to_leads?: boolean
          applies_to_opportunities?: boolean
          company_id: string
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          position?: number
          updated_at?: string
        }
        Update: {
          applies_to_leads?: boolean
          applies_to_opportunities?: boolean
          company_id?: string
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          position?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "loss_reasons_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      opportunities: {
        Row: {
          account_id: string
          amount: number
          archived_at: string | null
          closed_at: string | null
          company_id: string
          contact_id: string | null
          created_at: string
          created_by: string | null
          expected_close_date: string | null
          id: string
          last_activity_at: string | null
          lead_id: string | null
          loss_notes: string | null
          loss_reason_id: string | null
          name: string
          notes: string | null
          owner_id: string
          pipeline_id: string
          stage_changed_at: string
          stage_id: string
          status: Database["public"]["Enums"]["opportunity_status"]
          team_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_id: string
          amount?: number
          archived_at?: string | null
          closed_at?: string | null
          company_id: string
          contact_id?: string | null
          created_at?: string
          created_by?: string | null
          expected_close_date?: string | null
          id?: string
          last_activity_at?: string | null
          lead_id?: string | null
          loss_notes?: string | null
          loss_reason_id?: string | null
          name: string
          notes?: string | null
          owner_id: string
          pipeline_id: string
          stage_changed_at?: string
          stage_id: string
          status?: Database["public"]["Enums"]["opportunity_status"]
          team_id?: string | null
          updated_at?: string
        }
        Update: {
          account_id?: string
          amount?: number
          archived_at?: string | null
          closed_at?: string | null
          company_id?: string
          contact_id?: string | null
          created_at?: string
          created_by?: string | null
          expected_close_date?: string | null
          id?: string
          last_activity_at?: string | null
          lead_id?: string | null
          loss_notes?: string | null
          loss_reason_id?: string | null
          name?: string
          notes?: string | null
          owner_id?: string
          pipeline_id?: string
          stage_changed_at?: string
          stage_id?: string
          status?: Database["public"]["Enums"]["opportunity_status"]
          team_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "opportunities_company_id_account_id_fkey"
            columns: ["company_id", "account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "opportunities_company_id_contact_id_fkey"
            columns: ["company_id", "contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "opportunities_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "opportunities_company_id_lead_id_fkey"
            columns: ["company_id", "lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "opportunities_company_id_loss_reason_id_fkey"
            columns: ["company_id", "loss_reason_id"]
            isOneToOne: false
            referencedRelation: "loss_reasons"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "opportunities_company_id_owner_id_fkey"
            columns: ["company_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "user_profiles"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "opportunities_company_id_pipeline_id_fkey"
            columns: ["company_id", "pipeline_id"]
            isOneToOne: false
            referencedRelation: "pipelines"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "opportunities_company_id_stage_id_fkey"
            columns: ["company_id", "stage_id"]
            isOneToOne: false
            referencedRelation: "pipeline_stages"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "opportunities_company_id_team_id_fkey"
            columns: ["company_id", "team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["company_id", "id"]
          },
        ]
      }
      opportunity_stage_history: {
        Row: {
          changed_at: string
          changed_by: string | null
          company_id: string
          from_stage_id: string | null
          id: number
          opportunity_id: string
          to_stage_id: string
        }
        ComputedFields: never
        Insert: {
          changed_at?: string
          changed_by?: string | null
          company_id: string
          from_stage_id?: string | null
          id?: never
          opportunity_id: string
          to_stage_id: string
        }
        Update: {
          changed_at?: string
          changed_by?: string | null
          company_id?: string
          from_stage_id?: string | null
          id?: never
          opportunity_id?: string
          to_stage_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "opportunity_stage_history_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "opportunity_stage_history_company_id_opportunity_id_fkey"
            columns: ["company_id", "opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["company_id", "id"]
          },
        ]
      }
      pipeline_stages: {
        Row: {
          company_id: string
          counts_as_demo: boolean
          created_at: string
          id: string
          is_active: boolean
          kind: Database["public"]["Enums"]["stage_kind"]
          name: string
          pipeline_id: string
          position: number
          probability: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          counts_as_demo?: boolean
          created_at?: string
          id?: string
          is_active?: boolean
          kind?: Database["public"]["Enums"]["stage_kind"]
          name: string
          pipeline_id: string
          position: number
          probability?: number
          updated_at?: string
        }
        Update: {
          company_id?: string
          counts_as_demo?: boolean
          created_at?: string
          id?: string
          is_active?: boolean
          kind?: Database["public"]["Enums"]["stage_kind"]
          name?: string
          pipeline_id?: string
          position?: number
          probability?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pipeline_stages_company_id_pipeline_id_fkey"
            columns: ["company_id", "pipeline_id"]
            isOneToOne: false
            referencedRelation: "pipelines"
            referencedColumns: ["company_id", "id"]
          },
        ]
      }
      pipelines: {
        Row: {
          company_id: string
          created_at: string
          id: string
          is_default: boolean
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          is_default?: boolean
          name: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          is_default?: boolean
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pipelines_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_admins: {
        Row: {
          created_at: string
          email: string
          full_name: string
          is_active: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          full_name: string
          is_active?: boolean
          user_id: string
        }
        Update: {
          created_at?: string
          email?: string
          full_name?: string
          is_active?: boolean
          user_id?: string
        }
        Relationships: []
      }
      platform_support_access_logs: {
        Row: {
          actor_user_id: string
          authorized_by_user_id: string | null
          company_id: string
          created_at: string
          expires_at: string
          id: string
          is_emergency: boolean
          notified_at: string | null
          reason: string
          scope: string
          starts_at: string
        }
        ComputedFields: never
        Insert: {
          actor_user_id: string
          authorized_by_user_id?: string | null
          company_id: string
          created_at?: string
          expires_at: string
          id?: string
          is_emergency?: boolean
          notified_at?: string | null
          reason: string
          scope: string
          starts_at?: string
        }
        Update: {
          actor_user_id?: string
          authorized_by_user_id?: string | null
          company_id?: string
          created_at?: string
          expires_at?: string
          id?: string
          is_emergency?: boolean
          notified_at?: string | null
          reason?: string
          scope?: string
          starts_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "platform_support_access_logs_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      tasks: {
        Row: {
          account_id: string | null
          assigned_to: string
          case_id: string | null
          company_id: string
          completed_at: string | null
          contact_id: string | null
          created_at: string
          created_by: string | null
          due_date: string
          due_time: string | null
          id: string
          lead_id: string | null
          notes: string | null
          opportunity_id: string | null
          status: Database["public"]["Enums"]["task_status"]
          team_id: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          assigned_to: string
          case_id?: string | null
          company_id: string
          completed_at?: string | null
          contact_id?: string | null
          created_at?: string
          created_by?: string | null
          due_date: string
          due_time?: string | null
          id?: string
          lead_id?: string | null
          notes?: string | null
          opportunity_id?: string | null
          status?: Database["public"]["Enums"]["task_status"]
          team_id?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          account_id?: string | null
          assigned_to?: string
          case_id?: string | null
          company_id?: string
          completed_at?: string | null
          contact_id?: string | null
          created_at?: string
          created_by?: string | null
          due_date?: string
          due_time?: string | null
          id?: string
          lead_id?: string | null
          notes?: string | null
          opportunity_id?: string | null
          status?: Database["public"]["Enums"]["task_status"]
          team_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasks_company_id_case_id_fkey"
            columns: ["company_id", "case_id"]
            isOneToOne: false
            referencedRelation: "cases"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "tasks_company_id_account_id_fkey"
            columns: ["company_id", "account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "tasks_company_id_lead_id_fkey"
            columns: ["company_id", "lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "tasks_company_id_opportunity_id_fkey"
            columns: ["company_id", "opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["company_id", "id"]
          },
        ]
      }
      team_members: {
        Row: {
          company_id: string
          created_at: string
          team_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          team_id: string
          user_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          team_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_members_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_members_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      teams: {
        Row: {
          company_id: string
          created_at: string
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "teams_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      user_profiles: {
        Row: {
          can_export: boolean
          company_id: string
          created_at: string
          email: string
          full_name: string
          id: string
          is_active: boolean
          role: Database["public"]["Enums"]["user_role"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          can_export?: boolean
          company_id: string
          created_at?: string
          email: string
          full_name: string
          id: string
          is_active?: boolean
          role: Database["public"]["Enums"]["user_role"]
          updated_at?: string
        }
        Update: {
          can_export?: boolean
          company_id?: string
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          is_active?: boolean
          role?: Database["public"]["Enums"]["user_role"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_profiles_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      am_i_platform_admin: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      business_minutes_between: {
        Args: { p_company_id: string; p_from: string; p_to: string }
        Returns: number
      }
      convert_lead: {
        Args: {
          p_account_id?: string
          p_amount?: number
          p_create_opportunity?: boolean
          p_expected_close_date?: string
          p_lead_id: string
          p_opportunity_name?: string
        }
        Returns: Json
      }
      normalize_document: { Args: { p: string }; Returns: string }
      normalize_email: { Args: { p: string }; Returns: string }
      normalize_phone: { Args: { p: string }; Returns: string }
      platform_create_company: {
        Args: {
          p_admin_email: string
          p_admin_full_name: string
          p_name: string
          p_nit: string
        }
        Returns: Json
      }
      platform_set_company_status: {
        Args: {
          p_company_id: string
          p_status: Database["public"]["Enums"]["company_status"]
        }
        Returns: undefined
      }
      report_cases: {
        Args: { p_from: string; p_to: string }
        Returns: {
          avg_first_response_hours: number | null
          avg_resolution_hours: number | null
          case_type: string
          created_in_period: number
          open_now: number
          open_urgent_high: number
          resolved_in_period: number
        }[]
      }
      report_first_contact: {
        Args: { p_from: string; p_owner?: string; p_to: string }
        Returns: {
          avg_business_minutes: number | null
          contacted: number
          inbound_leads: number
          owner_id: string
          owner_name: string | null
          within_one_hour: number
        }[]
      }
      report_funnel: {
        Args: { p_owner?: string }
        Returns: {
          amount: number
          opportunities: number
          probability: number
          stage_id: string
          stage_name: string
          stage_position: number
        }[]
      }
      report_weekly_by_seller: {
        Args: { p_from: string; p_owner?: string; p_to: string }
        Returns: {
          demos: number
          new_leads: number
          owner_id: string
          owner_name: string | null
          week_start: string
        }[]
      }
      report_won_lost: {
        Args: { p_from: string; p_owner?: string; p_to: string }
        Returns: {
          amount: number
          opportunities: number
          reason: string | null
          status: string
        }[]
      }
    }
    Enums: {
      account_kind: "business" | "person"
      activity_type: "call" | "whatsapp" | "visit" | "email" | "meeting" | "note"
      case_priority: "low" | "normal" | "high" | "urgent"
      case_status: "open" | "in_progress" | "waiting_customer" | "resolved" | "closed"
      case_type: "support_request" | "question" | "incident"
      account_status: "prospect" | "customer" | "former_customer"
      company_status: "active" | "suspended"
      lead_status:
        | "new"
        | "attempting_contact"
        | "contacted"
        | "future_followup"
        | "converted"
        | "discarded"
      opportunity_status: "open" | "won" | "lost"
      source_system: "kawahpos" | "kawahtech"
      stage_kind: "open" | "won" | "lost"
      task_status: "open" | "done"
      user_role: "admin" | "manager" | "sales" | "support"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      account_kind: ["business", "person"],
      activity_type: ["call", "whatsapp", "visit", "email", "meeting", "note"],
      case_priority: ["low", "normal", "high", "urgent"],
      case_status: ["open", "in_progress", "waiting_customer", "resolved", "closed"],
      case_type: ["support_request", "question", "incident"],
      account_status: ["prospect", "customer", "former_customer"],
      company_status: ["active", "suspended"],
      lead_status: [
        "new",
        "attempting_contact",
        "contacted",
        "future_followup",
        "converted",
        "discarded",
      ],
      opportunity_status: ["open", "won", "lost"],
      source_system: ["kawahpos", "kawahtech"],
      stage_kind: ["open", "won", "lost"],
      task_status: ["open", "done"],
      user_role: ["admin", "manager", "sales", "support"],
    },
  },
} as const
