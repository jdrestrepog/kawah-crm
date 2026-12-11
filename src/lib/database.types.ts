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
      password_reset_links: {
        Row: {
          company_id: string
          created_at: string
          created_by: string | null
          expires_at: string
          id: string
          token_hash: string | null
          used_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string | null
          expires_at?: string
          id?: string
          token_hash?: string | null
          used_at?: string | null
          user_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string | null
          expires_at?: string
          id?: string
          token_hash?: string | null
          used_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      lead_form_submissions: {
        Row: {
          company_id: string
          created_at: string
          data_policy_accepted_at: string
          form_id: string
          id: string
          ip_hash: string
          lead_id: string | null
          marketing_whatsapp: boolean
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          data_policy_accepted_at: string
          form_id: string
          id?: string
          ip_hash: string
          lead_id?: string | null
          marketing_whatsapp: boolean
        }
        Update: {
          company_id?: string
          created_at?: string
          data_policy_accepted_at?: string
          form_id?: string
          id?: string
          ip_hash?: string
          lead_id?: string | null
          marketing_whatsapp?: boolean
        }
        Relationships: []
      }
      lead_forms: {
        Row: {
          active: boolean
          assigned_to: string
          company_id: string
          created_at: string
          created_by: string | null
          id: string
          interest: string | null
          intro: string | null
          name: string
          slug: string
          thanks_message: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          assigned_to: string
          company_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          interest?: string | null
          intro?: string | null
          name: string
          slug?: string
          thanks_message?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          assigned_to?: string
          company_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          interest?: string | null
          intro?: string | null
          name?: string
          slug?: string
          thanks_message?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      automations: {
        Row: {
          company_id: string
          created_at: string
          enabled: boolean
          kind: Database["public"]["Enums"]["automation_kind"]
          template_id: string | null
          updated_at: string
          updated_by: string | null
          params: Json
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          enabled?: boolean
          kind: Database["public"]["Enums"]["automation_kind"]
          template_id?: string | null
          updated_at?: string
          updated_by?: string | null
          params?: Json
        }
        Update: {
          company_id?: string
          created_at?: string
          enabled?: boolean
          kind?: Database["public"]["Enums"]["automation_kind"]
          template_id?: string | null
          updated_at?: string
          updated_by?: string | null
          params?: Json
        }
        Relationships: []
      }
      campaign_recipients: {
        Row: {
          account_id: string | null
          activity_id: string | null
          assigned_to: string
          campaign_id: string
          company_id: string
          contact_id: string | null
          created_at: string
          first_name: string
          handled_at: string | null
          handled_by: string | null
          id: string
          last_name: string | null
          lead_id: string | null
          phone: string
          responded_at: string | null
          sent_at: string | null
          status: Database["public"]["Enums"]["campaign_recipient_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          activity_id?: string | null
          assigned_to: string
          campaign_id: string
          company_id: string
          contact_id?: string | null
          created_at?: string
          first_name: string
          handled_at?: string | null
          handled_by?: string | null
          id?: string
          last_name?: string | null
          lead_id?: string | null
          phone: string
          responded_at?: string | null
          sent_at?: string | null
          status?: Database["public"]["Enums"]["campaign_recipient_status"]
          updated_at?: string
        }
        Update: {
          account_id?: string | null
          activity_id?: string | null
          assigned_to?: string
          campaign_id?: string
          company_id?: string
          contact_id?: string | null
          created_at?: string
          first_name?: string
          handled_at?: string | null
          handled_by?: string | null
          id?: string
          last_name?: string | null
          lead_id?: string | null
          phone?: string
          responded_at?: string | null
          sent_at?: string | null
          status?: Database["public"]["Enums"]["campaign_recipient_status"]
          updated_at?: string
        }
        Relationships: []
      }
      campaigns: {
        Row: {
          activated_at: string | null
          assigned_to: string
          channel: Database["public"]["Enums"]["message_channel"]
          company_id: string
          created_at: string
          created_by: string | null
          ends_on: string | null
          excluded_do_not_contact: number
          excluded_no_consent: number
          excluded_no_phone: number
          finished_at: string | null
          goal: string | null
          id: string
          name: string
          recipients_total: number
          segment_id: string
          starts_on: string | null
          status: Database["public"]["Enums"]["campaign_status"]
          target_count: number | null
          template_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activated_at?: string | null
          assigned_to: string
          channel?: Database["public"]["Enums"]["message_channel"]
          company_id: string
          created_at?: string
          created_by?: string | null
          ends_on?: string | null
          excluded_do_not_contact?: number
          excluded_no_consent?: number
          excluded_no_phone?: number
          finished_at?: string | null
          goal?: string | null
          id?: string
          name: string
          recipients_total?: number
          segment_id: string
          starts_on?: string | null
          status?: Database["public"]["Enums"]["campaign_status"]
          target_count?: number | null
          template_id: string
          updated_at?: string
        }
        Update: {
          activated_at?: string | null
          assigned_to?: string
          channel?: Database["public"]["Enums"]["message_channel"]
          company_id?: string
          created_at?: string
          created_by?: string | null
          ends_on?: string | null
          excluded_do_not_contact?: number
          excluded_no_consent?: number
          excluded_no_phone?: number
          finished_at?: string | null
          goal?: string | null
          id?: string
          name?: string
          recipients_total?: number
          segment_id?: string
          starts_on?: string | null
          status?: Database["public"]["Enums"]["campaign_status"]
          target_count?: number | null
          template_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      segments: {
        Row: {
          archived_at: string | null
          company_id: string
          created_at: string
          created_by: string | null
          entity: Database["public"]["Enums"]["segment_entity"]
          filters: Json
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          entity: Database["public"]["Enums"]["segment_entity"]
          filters?: Json
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          entity?: Database["public"]["Enums"]["segment_entity"]
          filters?: Json
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      account_purchase_summaries: {
        Row: {
          account_id: string
          avg_ticket_cop: number
          company_id: string
          last_purchase_at: string | null
          last_synced_at: string
          purchase_count: number
          source_system: Database["public"]["Enums"]["source_system"]
          total_spent_cop: number
        }
        ComputedFields: never
        Insert: {
          account_id: string
          avg_ticket_cop?: number
          company_id: string
          last_purchase_at?: string | null
          last_synced_at?: string
          purchase_count?: number
          source_system: Database["public"]["Enums"]["source_system"]
          total_spent_cop?: number
        }
        Update: {
          account_id?: string
          avg_ticket_cop?: number
          company_id?: string
          last_purchase_at?: string | null
          last_synced_at?: string
          purchase_count?: number
          source_system?: Database["public"]["Enums"]["source_system"]
          total_spent_cop?: number
        }
        Relationships: [
          {
            foreignKeyName: "account_purchase_summaries_company_id_account_id_fkey"
            columns: ["company_id", "account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "account_purchase_summaries_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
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
          industry: string | null
          kind: Database["public"]["Enums"]["account_kind"]
          last_activity_at: string | null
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
          tags: string[]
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
          industry?: string | null
          kind?: Database["public"]["Enums"]["account_kind"]
          last_activity_at?: string | null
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
          tags?: string[]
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
          industry?: string | null
          kind?: Database["public"]["Enums"]["account_kind"]
          last_activity_at?: string | null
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
          tags?: string[]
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
      activities: {
        Row: {
          account_id: string | null
          body: string
          campaign_id: string | null
          case_id: string | null
          company_id: string
          contact_id: string | null
          created_at: string
          id: string
          is_marketing: boolean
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
          campaign_id?: string | null
          case_id?: string | null
          company_id: string
          contact_id?: string | null
          created_at?: string
          id?: string
          is_marketing?: boolean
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
          campaign_id?: string | null
          case_id?: string | null
          company_id?: string
          contact_id?: string | null
          created_at?: string
          id?: string
          is_marketing?: boolean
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
        Relationships: [
          {
            foreignKeyName: "activities_company_id_account_id_fkey"
            columns: ["company_id", "account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "activities_company_id_case_id_fkey"
            columns: ["company_id", "case_id"]
            isOneToOne: false
            referencedRelation: "cases"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "activities_company_id_contact_id_fkey"
            columns: ["company_id", "contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "activities_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activities_company_id_lead_id_fkey"
            columns: ["company_id", "lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "activities_company_id_opportunity_id_fkey"
            columns: ["company_id", "opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "activities_company_id_owner_id_fkey"
            columns: ["company_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "user_profiles"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "activities_company_id_team_id_fkey"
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
      case_counters: {
        Row: {
          company_id: string
          last_number: number
        }
        ComputedFields: never
        Insert: {
          company_id: string
          last_number?: number
        }
        Update: {
          company_id?: string
          last_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "case_counters_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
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
          number: number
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
            foreignKeyName: "cases_company_id_assigned_to_fkey"
            columns: ["company_id", "assigned_to"]
            isOneToOne: false
            referencedRelation: "user_profiles"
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
            foreignKeyName: "cases_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      communication_consent_history: {
        Row: {
          channel: Database["public"]["Enums"]["message_channel"]
          company_id: string
          consent_id: string
          id: string
          recorded_at: string
          recorded_by: string | null
          source: string
          status: Database["public"]["Enums"]["consent_status"]
          subject_id: string
          subject_type: Database["public"]["Enums"]["consent_subject_type"]
        }
        ComputedFields: never
        Insert: {
          channel: Database["public"]["Enums"]["message_channel"]
          company_id: string
          consent_id: string
          id?: string
          recorded_at?: string
          recorded_by?: string | null
          source: string
          status: Database["public"]["Enums"]["consent_status"]
          subject_id: string
          subject_type: Database["public"]["Enums"]["consent_subject_type"]
        }
        Update: {
          channel?: Database["public"]["Enums"]["message_channel"]
          company_id?: string
          consent_id?: string
          id?: string
          recorded_at?: string
          recorded_by?: string | null
          source?: string
          status?: Database["public"]["Enums"]["consent_status"]
          subject_id?: string
          subject_type?: Database["public"]["Enums"]["consent_subject_type"]
        }
        Relationships: [
          {
            foreignKeyName: "communication_consent_history_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "communication_consent_history_consent_id_fkey"
            columns: ["consent_id"]
            isOneToOne: false
            referencedRelation: "communication_consents"
            referencedColumns: ["id"]
          },
        ]
      }
      communication_consents: {
        Row: {
          channel: Database["public"]["Enums"]["message_channel"]
          company_id: string
          created_at: string
          granted_at: string | null
          id: string
          recorded_by: string | null
          source: string
          status: Database["public"]["Enums"]["consent_status"]
          subject_id: string
          subject_type: Database["public"]["Enums"]["consent_subject_type"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          channel: Database["public"]["Enums"]["message_channel"]
          company_id: string
          created_at?: string
          granted_at?: string | null
          id?: string
          recorded_by?: string | null
          source?: string
          status?: Database["public"]["Enums"]["consent_status"]
          subject_id: string
          subject_type: Database["public"]["Enums"]["consent_subject_type"]
          updated_at?: string
        }
        Update: {
          channel?: Database["public"]["Enums"]["message_channel"]
          company_id?: string
          created_at?: string
          granted_at?: string | null
          id?: string
          recorded_by?: string | null
          source?: string
          status?: Database["public"]["Enums"]["consent_status"]
          subject_id?: string
          subject_type?: Database["public"]["Enums"]["consent_subject_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "communication_consents_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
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
      company_branding: {
        Row: {
          address: string | null
          business_hours: string | null
          city: string | null
          company_id: string
          contact_email: string | null
          created_at: string
          legal_name: string | null
          phone: string | null
          privacy_policy_url: string | null
          signature: string | null
          tax_id: string | null
          trade_name: string | null
          updated_at: string
          updated_by: string | null
          website: string | null
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          business_hours?: string | null
          city?: string | null
          company_id: string
          contact_email?: string | null
          created_at?: string
          legal_name?: string | null
          phone?: string | null
          privacy_policy_url?: string | null
          signature?: string | null
          tax_id?: string | null
          trade_name?: string | null
          updated_at?: string
          updated_by?: string | null
          website?: string | null
          whatsapp?: string | null
        }
        Update: {
          address?: string | null
          business_hours?: string | null
          city?: string | null
          company_id?: string
          contact_email?: string | null
          created_at?: string
          legal_name?: string | null
          phone?: string | null
          privacy_policy_url?: string | null
          signature?: string | null
          tax_id?: string | null
          trade_name?: string | null
          updated_at?: string
          updated_by?: string | null
          website?: string | null
          whatsapp?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "company_branding_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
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
          token_hash: string | null
          revoked_at: string | null
          last_sent_at: string | null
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
          token_hash?: string | null
          revoked_at?: string | null
          last_sent_at?: string | null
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
          token_hash?: string | null
          revoked_at?: string | null
          last_sent_at?: string | null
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
          birth_day: number | null
          birth_month: number | null
          birth_year: number | null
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
          tags: string[]
        }
        ComputedFields: never
        Insert: {
          account_id: string
          archived_at?: string | null
          birth_day?: number | null
          birth_month?: number | null
          birth_year?: number | null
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
          tags?: string[]
        }
        Update: {
          account_id?: string
          archived_at?: string | null
          birth_day?: number | null
          birth_month?: number | null
          birth_year?: number | null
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
          tags?: string[]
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
          birth_day: number | null
          birth_month: number | null
          birth_year: number | null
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
          interest: string | null
          is_inbound: boolean
          last_activity_at: string | null
          last_name: string | null
          notes: string | null
          owner_id: string
          phone: string | null
          phone_normalized: string | null
          source: string
          status: Database["public"]["Enums"]["lead_status"]
          team_id: string | null
          updated_at: string
          tags: string[]
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          birth_day?: number | null
          birth_month?: number | null
          birth_year?: number | null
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
          interest?: string | null
          is_inbound?: boolean
          last_activity_at?: string | null
          last_name?: string | null
          notes?: string | null
          owner_id: string
          phone?: string | null
          phone_normalized?: never
          source?: string
          status?: Database["public"]["Enums"]["lead_status"]
          team_id?: string | null
          updated_at?: string
          tags?: string[]
        }
        Update: {
          archived_at?: string | null
          birth_day?: number | null
          birth_month?: number | null
          birth_year?: number | null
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
          interest?: string | null
          is_inbound?: boolean
          last_activity_at?: string | null
          last_name?: string | null
          notes?: string | null
          owner_id?: string
          phone?: string | null
          phone_normalized?: never
          source?: string
          status?: Database["public"]["Enums"]["lead_status"]
          team_id?: string | null
          updated_at?: string
          tags?: string[]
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
      message_templates: {
        Row: {
          active: boolean
          body: string
          channel: Database["public"]["Enums"]["message_channel"]
          company_id: string
          created_at: string
          created_by: string | null
          id: string
          name: string
          purpose: Database["public"]["Enums"]["message_purpose"]
          subject: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          body: string
          channel: Database["public"]["Enums"]["message_channel"]
          company_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          purpose?: Database["public"]["Enums"]["message_purpose"]
          subject?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          body?: string
          channel?: Database["public"]["Enums"]["message_channel"]
          company_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          purpose?: Database["public"]["Enums"]["message_purpose"]
          subject?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_templates_company_id_fkey"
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
          access_mode: string
          actor_user_id: string
          authorized_by_user_id: string | null
          company_id: string
          created_at: string
          expires_at: string
          id: string
          is_emergency: boolean
          notified_at: string | null
          reason: string
          revoked_at: string | null
          revoked_by: string | null
          scope: string
          starts_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          access_mode?: string
          actor_user_id: string
          authorized_by_user_id?: string | null
          company_id: string
          created_at?: string
          expires_at: string
          id?: string
          is_emergency?: boolean
          notified_at?: string | null
          reason: string
          revoked_at?: string | null
          revoked_by?: string | null
          scope: string
          starts_at?: string
          status?: string
        }
        Update: {
          access_mode?: string
          actor_user_id?: string
          authorized_by_user_id?: string | null
          company_id?: string
          created_at?: string
          expires_at?: string
          id?: string
          is_emergency?: boolean
          notified_at?: string | null
          reason?: string
          revoked_at?: string | null
          revoked_by?: string | null
          scope?: string
          starts_at?: string
          status?: string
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
      pos_connections: {
        Row: {
          company_id: string
          created_at: string
          created_by: string | null
          external_tenant_id: string | null
          id: string
          label: string
          last_synced_at: string | null
          revoked_at: string | null
          signing_secret: string
          source_system: Database["public"]["Enums"]["source_system"]
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string | null
          external_tenant_id?: string | null
          id?: string
          label: string
          last_synced_at?: string | null
          revoked_at?: string | null
          signing_secret: string
          source_system: Database["public"]["Enums"]["source_system"]
          status?: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string | null
          external_tenant_id?: string | null
          id?: string
          label?: string
          last_synced_at?: string | null
          revoked_at?: string | null
          signing_secret?: string
          source_system?: Database["public"]["Enums"]["source_system"]
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pos_connections_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      pos_customer_links: {
        Row: {
          account_id: string | null
          company_id: string
          created_at: string
          external_customer_id: string
          external_document: string | null
          external_document_normalized: string | null
          external_email: string | null
          external_name: string
          external_phone: string | null
          id: string
          link_status: string
          linked_at: string | null
          linked_by: string | null
          source_system: Database["public"]["Enums"]["source_system"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          company_id: string
          created_at?: string
          external_customer_id: string
          external_document?: string | null
          external_document_normalized?: never
          external_email?: string | null
          external_name: string
          external_phone?: string | null
          id?: string
          link_status?: string
          linked_at?: string | null
          linked_by?: string | null
          source_system: Database["public"]["Enums"]["source_system"]
          updated_at?: string
        }
        Update: {
          account_id?: string | null
          company_id?: string
          created_at?: string
          external_customer_id?: string
          external_document?: string | null
          external_document_normalized?: never
          external_email?: string | null
          external_name?: string
          external_phone?: string | null
          id?: string
          link_status?: string
          linked_at?: string | null
          linked_by?: string | null
          source_system?: Database["public"]["Enums"]["source_system"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pos_customer_links_company_id_account_id_fkey"
            columns: ["company_id", "account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "pos_customer_links_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      pos_inbox_events: {
        Row: {
          company_id: string
          connection_id: string
          error_message: string | null
          event_id: string
          event_type: string
          processed_at: string | null
          received_at: string
          source_system: Database["public"]["Enums"]["source_system"]
        }
        ComputedFields: never
        Insert: {
          company_id: string
          connection_id: string
          error_message?: string | null
          event_id: string
          event_type: string
          processed_at?: string | null
          received_at?: string
          source_system: Database["public"]["Enums"]["source_system"]
        }
        Update: {
          company_id?: string
          connection_id?: string
          error_message?: string | null
          event_id?: string
          event_type?: string
          processed_at?: string | null
          received_at?: string
          source_system?: Database["public"]["Enums"]["source_system"]
        }
        Relationships: [
          {
            foreignKeyName: "pos_inbox_events_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pos_inbox_events_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "pos_connections"
            referencedColumns: ["id"]
          },
        ]
      }
      pos_purchase_items: {
        Row: {
          company_id: string
          external_product_id: string | null
          id: string
          product_name: string
          purchase_id: string
          quantity: number
          total_cop: number
          unit_price_cop: number
        }
        ComputedFields: never
        Insert: {
          company_id: string
          external_product_id?: string | null
          id?: string
          product_name: string
          purchase_id: string
          quantity: number
          total_cop: number
          unit_price_cop: number
        }
        Update: {
          company_id?: string
          external_product_id?: string | null
          id?: string
          product_name?: string
          purchase_id?: string
          quantity?: number
          total_cop?: number
          unit_price_cop?: number
        }
        Relationships: [
          {
            foreignKeyName: "pos_purchase_items_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pos_purchase_items_purchase_id_fkey"
            columns: ["purchase_id"]
            isOneToOne: false
            referencedRelation: "pos_purchases"
            referencedColumns: ["id"]
          },
        ]
      }
      pos_purchases: {
        Row: {
          account_id: string | null
          branch_id: string | null
          branch_name: string | null
          company_id: string
          external_customer_id: string | null
          external_sale_id: string
          id: string
          is_voided: boolean
          purchased_at: string
          sale_number: string
          source_system: Database["public"]["Enums"]["source_system"]
          status: string
          synced_at: string
          total_cop: number
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          branch_id?: string | null
          branch_name?: string | null
          company_id: string
          external_customer_id?: string | null
          external_sale_id: string
          id?: string
          is_voided?: boolean
          purchased_at: string
          sale_number: string
          source_system: Database["public"]["Enums"]["source_system"]
          status: string
          synced_at?: string
          total_cop: number
        }
        Update: {
          account_id?: string | null
          branch_id?: string | null
          branch_name?: string | null
          company_id?: string
          external_customer_id?: string | null
          external_sale_id?: string
          id?: string
          is_voided?: boolean
          purchased_at?: string
          sale_number?: string
          source_system?: Database["public"]["Enums"]["source_system"]
          status?: string
          synced_at?: string
          total_cop?: number
        }
        Relationships: [
          {
            foreignKeyName: "pos_purchases_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pos_purchases_company_id_account_id_fkey"
            columns: ["company_id", "account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "pos_purchases_company_id_fkey"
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
          campaign_id: string | null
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
          task_type: Database["public"]["Enums"]["task_type"]
          team_id: string | null
          title: string
          updated_at: string
          offer: string | null
          template_id: string | null
          repeat_every_days: number | null
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          assigned_to: string
          campaign_id?: string | null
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
          task_type?: Database["public"]["Enums"]["task_type"]
          team_id?: string | null
          title: string
          updated_at?: string
          offer?: string | null
          template_id?: string | null
          repeat_every_days?: number | null
        }
        Update: {
          account_id?: string | null
          assigned_to?: string
          campaign_id?: string | null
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
          task_type?: Database["public"]["Enums"]["task_type"]
          team_id?: string | null
          title?: string
          updated_at?: string
          offer?: string | null
          template_id?: string | null
          repeat_every_days?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "tasks_company_id_account_id_fkey"
            columns: ["company_id", "account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "tasks_company_id_assigned_to_fkey"
            columns: ["company_id", "assigned_to"]
            isOneToOne: false
            referencedRelation: "user_profiles"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "tasks_company_id_case_id_fkey"
            columns: ["company_id", "case_id"]
            isOneToOne: false
            referencedRelation: "cases"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "tasks_company_id_contact_id_fkey"
            columns: ["company_id", "contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "tasks_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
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
          {
            foreignKeyName: "tasks_company_id_team_id_fkey"
            columns: ["company_id", "team_id"]
            isOneToOne: false
            referencedRelation: "teams"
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
      create_password_reset_link: { Args: { p_user_id: string }; Returns: Json }
      password_reset_preview: {
        Args: { p_token: string }
        Returns: { company_name: string; email: string; full_name: string; status: string }[]
      }
      accept_company_invitation: { Args: { p_token: string }; Returns: string }
      create_company_invitation: {
        Args: {
          p_can_export?: boolean
          p_email: string
          p_full_name: string
          p_role: Database["public"]["Enums"]["user_role"]
        }
        Returns: Json
      }
      invitation_preview: {
        Args: { p_token: string }
        Returns: {
          company_name: string
          email: string
          full_name: string
          role: Database["public"]["Enums"]["user_role"]
          status: string
        }[]
      }
      renew_company_invitation: { Args: { p_invitation_id: string }; Returns: Json }
      revoke_company_invitation: { Args: { p_invitation_id: string }; Returns: undefined }
      send_followup: {
        Args: { p_body: string; p_task_id: string }
        Returns: string
      }
      lead_form_stats: {
        Args: never
        Returns: {
          form_id: string
          last_submission_at: string
          submissions: number
        }[]
      }
      public_lead_form: {
        Args: { p_slug: string }
        Returns: {
          intro: string | null
          privacy_policy_url: string | null
          thanks_message: string | null
          title: string
          trade_name: string
        }[]
      }
      submit_lead_form: {
        Args: {
          p_accept_data_policy: boolean
          p_accept_marketing_whatsapp: boolean
          p_city: string
          p_email: string
          p_first_name: string
          p_last_name: string
          p_message: string
          p_phone: string
          p_slug: string
          p_website?: string
        }
        Returns: string
      }
      today_reminders: {
        Args: { p_scope?: string }
        Returns: {
          account_id: string | null
          appointment_date: string | null
          appointment_time: string | null
          block_reason: string | null
          contact_id: string | null
          detail: string | null
          first_name: string | null
          kind: Database["public"]["Enums"]["automation_kind"]
          last_name: string | null
          lead_id: string | null
          opportunity_id: string | null
          owner_id: string
          phone: string | null
          sent_today: boolean
          task_id: string | null
          template_id: string | null
          waiting_minutes: number | null
        }[]
      }
      company_tags: {
        Args: never
        Returns: { tag: string; uses: number }[]
      }
      activate_campaign: { Args: { p_campaign_id: string }; Returns: Json }
      campaign_report: {
        Args: { p_campaign_id: string }
        Returns: {
          assigned_to: string
          converted: number
          do_not_contact: number
          full_name: string
          opportunities: number
          pending: number
          responded: number
          sent: number
          skipped: number
          total: number
          won: number
          won_amount: number
        }[]
      }
      record_campaign_outcome: {
        Args: { p_body?: string; p_outcome: string; p_recipient_id: string }
        Returns: Database["public"]["Enums"]["campaign_recipient_status"]
      }
      register_whatsapp_send: {
        Args: {
          p_account_id?: string
          p_body: string
          p_contact_id?: string
          p_is_marketing?: boolean
          p_lead_id?: string
          p_opportunity_id?: string
        }
        Returns: string
      }
      segment_preview: {
        Args: {
          p_entity: Database["public"]["Enums"]["segment_entity"]
          p_filters: Json
        }
        Returns: {
          do_not_contact: number
          eligible: number
          no_consent: number
          no_phone: number
          total: number
        }[]
      }
      am_i_platform_admin: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      business_minutes_between: {
        Args: { p_company_id: string; p_from: string; p_to: string }
        Returns: number
      }
      check_csv_duplicates: {
        Args: {
          p_documents?: string[]
          p_emails?: string[]
          p_entity: string
          p_phones?: string[]
        }
        Returns: {
          existing_label: string
          match_field: string
          normalized_value: string
        }[]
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
      create_pos_connection: {
        Args: {
          p_label: string
          p_source_system: Database["public"]["Enums"]["source_system"]
        }
        Returns: {
          connection_id: string
          signing_secret: string
        }[]
      }
      decide_support_access: {
        Args: { p_decision: string; p_log_id: string }
        Returns: undefined
      }
      export_accounts_csv: {
        Args: Record<PropertyKey, never>
        Returns: {
          address: string
          city: string
          created_at: string
          document: string
          document_type: string
          email: string
          industry: string
          kind: string
          name: string
          owner_name: string
          phone: string
          status: string
        }[]
      }
      export_cases_csv: {
        Args: Record<PropertyKey, never>
        Returns: {
          account_name: string
          case_type: string
          closed_at: string
          created_at: string
          owner_name: string
          priority: string
          source_system: string
          status: string
          subject: string
        }[]
      }
      export_contacts_csv: {
        Args: Record<PropertyKey, never>
        Returns: {
          account_name: string
          created_at: string
          document: string
          document_type: string
          email: string
          first_name: string
          is_primary: boolean
          job_title: string
          last_name: string
          phone: string
        }[]
      }
      export_leads_csv: {
        Args: Record<PropertyKey, never>
        Returns: {
          business_name: string
          city: string
          created_at: string
          document: string
          document_type: string
          email: string
          first_name: string
          interest: string
          is_inbound: boolean
          last_name: string
          owner_name: string
          phone: string
          source: string
          status: string
        }[]
      }
      export_opportunities_csv: {
        Args: Record<PropertyKey, never>
        Returns: {
          account_name: string
          amount: number
          created_at: string
          expected_close_date: string
          owner_name: string
          stage_name: string
          status: string
          title: string
        }[]
      }
      mark_do_not_contact: {
        Args: {
          p_channel?: Database["public"]["Enums"]["message_channel"]
          p_subject_id: string
          p_subject_type: Database["public"]["Enums"]["consent_subject_type"]
        }
        Returns: undefined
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
          avg_first_response_hours: number
          avg_resolution_hours: number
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
          avg_business_minutes: number
          contacted: number
          inbound_leads: number
          owner_id: string
          owner_name: string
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
          owner_name: string
          week_start: string
        }[]
      }
      report_won_lost: {
        Args: { p_from: string; p_owner?: string; p_to: string }
        Returns: {
          amount: number
          opportunities: number
          reason: string
          status: string
        }[]
      }
      request_support_access: {
        Args: {
          p_access_mode?: string
          p_company_id: string
          p_duration_minutes?: number
          p_is_emergency?: boolean
          p_reason: string
          p_scope: string
        }
        Returns: string
      }
      revoke_pos_connection: {
        Args: { p_connection_id: string }
        Returns: undefined
      }
    }
    Enums: {
      account_kind: "business" | "person"
      account_status: "prospect" | "customer" | "former_customer"
      activity_type:
        | "call"
        | "whatsapp"
        | "visit"
        | "email"
        | "meeting"
        | "note"
      automation_kind:
        | "birthday"
        | "appointment_reminder"
        | "lead_no_contact"
        | "quote_no_reply"
        | "welcome"
        | "repurchase"
        | "recommendation"
      campaign_recipient_status:
        | "pending"
        | "sent"
        | "responded"
        | "skipped"
        | "do_not_contact"
      campaign_status: "draft" | "active" | "paused" | "finished"
      case_priority: "low" | "normal" | "high" | "urgent"
      case_status:
        | "open"
        | "in_progress"
        | "waiting_customer"
        | "resolved"
        | "closed"
      case_type: "support_request" | "question" | "incident"
      company_status: "active" | "suspended"
      consent_status: "granted" | "denied" | "unknown"
      consent_subject_type: "lead" | "contact"
      lead_status:
        | "new"
        | "attempting_contact"
        | "contacted"
        | "future_followup"
        | "converted"
        | "discarded"
      message_channel: "whatsapp" | "email"
      message_purpose: "transactional" | "marketing"
      segment_entity: "lead" | "contact"
      opportunity_status: "open" | "won" | "lost"
      source_system: "kawahpos" | "kawahtech"
      stage_kind: "open" | "won" | "lost"
      task_status: "open" | "done"
      task_type:
        | "call"
        | "whatsapp"
        | "meeting"
        | "demo"
        | "other"
        | "repurchase"
        | "recommendation"
      user_role: "admin" | "manager" | "sales" | "support" | "assistant"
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
      account_status: ["prospect", "customer", "former_customer"],
      activity_type: ["call", "whatsapp", "visit", "email", "meeting", "note"],
      automation_kind: [
        "birthday",
        "appointment_reminder",
        "lead_no_contact",
        "quote_no_reply",
        "welcome",
        "repurchase",
        "recommendation",
      ],
      campaign_recipient_status: [
        "pending",
        "sent",
        "responded",
        "skipped",
        "do_not_contact",
      ],
      campaign_status: ["draft", "active", "paused", "finished"],
      case_priority: ["low", "normal", "high", "urgent"],
      case_status: [
        "open",
        "in_progress",
        "waiting_customer",
        "resolved",
        "closed",
      ],
      case_type: ["support_request", "question", "incident"],
      company_status: ["active", "suspended"],
      consent_status: ["granted", "denied", "unknown"],
      consent_subject_type: ["lead", "contact"],
      lead_status: [
        "new",
        "attempting_contact",
        "contacted",
        "future_followup",
        "converted",
        "discarded",
      ],
      message_channel: ["whatsapp", "email"],
      message_purpose: ["transactional", "marketing"],
      segment_entity: ["lead", "contact"],
      opportunity_status: ["open", "won", "lost"],
      source_system: ["kawahpos", "kawahtech"],
      stage_kind: ["open", "won", "lost"],
      task_status: ["open", "done"],
      task_type: [
        "call",
        "whatsapp",
        "meeting",
        "demo",
        "other",
        "repurchase",
        "recommendation",
      ],
      user_role: ["admin", "manager", "sales", "support", "assistant"],
    },
  },
} as const
