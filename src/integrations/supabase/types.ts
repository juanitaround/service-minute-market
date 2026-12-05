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
      articles: {
        Row: {
          active: boolean
          category_id: string | null
          created_at: string
          id: string
          image_url: string | null
          minutes: number
          name_en: string
          name_fr: string
          name_nl: string
          sort_order: number
          unit: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          category_id?: string | null
          created_at?: string
          id?: string
          image_url?: string | null
          minutes?: number
          name_en?: string
          name_fr?: string
          name_nl: string
          sort_order?: number
          unit?: string
        }
        Update: {
          active?: boolean
          category_id?: string | null
          created_at?: string
          id?: string
          image_url?: string | null
          minutes?: number
          name_en?: string
          name_fr?: string
          name_nl?: string
          sort_order?: number
          unit?: string
        }
        Relationships: [
          {
            foreignKeyName: "articles_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      cash_closings: {
        Row: {
          bancontact_eur: number
          cash_in_eur: number
          closed_by: string | null
          closed_by_member: string | null
          counted_eur: number
          counts: Json | null
          created_at: string
          day: string
          expected_eur: number
          float_kept_eur: number
          id: string
          notes: string | null
          opening_float_eur: number
          removed_eur: number
          total_fees_eur: number
        }
        ComputedFields: never
        Insert: {
          bancontact_eur?: number
          cash_in_eur?: number
          closed_by?: string | null
          closed_by_member?: string | null
          counted_eur?: number
          counts?: Json | null
          created_at?: string
          day: string
          expected_eur?: number
          float_kept_eur?: number
          id?: string
          notes?: string | null
          opening_float_eur?: number
          removed_eur?: number
          total_fees_eur?: number
        }
        Update: {
          bancontact_eur?: number
          cash_in_eur?: number
          closed_by?: string | null
          closed_by_member?: string | null
          counted_eur?: number
          counts?: Json | null
          created_at?: string
          day?: string
          expected_eur?: number
          float_kept_eur?: number
          id?: string
          notes?: string | null
          opening_float_eur?: number
          removed_eur?: number
          total_fees_eur?: number
        }
        Relationships: [
          {
            foreignKeyName: "cash_closings_closed_by_member_fkey"
            columns: ["closed_by_member"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          created_at: string
          id: string
          name_en: string
          name_fr: string
          name_nl: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name_en?: string
          name_fr?: string
          name_nl: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          id?: string
          name_en?: string
          name_fr?: string
          name_nl?: string
          sort_order?: number
        }
        Relationships: []
      }
      cheque_rates: {
        Row: {
          created_at: string
          id: string
          valid_from: string
          value_eur: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          valid_from: string
          value_eur: number
        }
        Update: {
          created_at?: string
          id?: string
          valid_from?: string
          value_eur?: number
        }
        Relationships: []
      }
      clients: {
        Row: {
          address: string | null
          created_at: string
          created_by: string | null
          email: string | null
          full_name: string
          id: string
          language: string
          notes: string | null
          opening_credit_minutes: number
          phone: string | null
          region: string
          updated_at: string
          voucher_type: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          created_at?: string
          created_by?: string | null
          email?: string | null
          full_name: string
          id?: string
          language?: string
          notes?: string | null
          opening_credit_minutes?: number
          phone?: string | null
          region?: string
          updated_at?: string
          voucher_type?: string
        }
        Update: {
          address?: string | null
          created_at?: string
          created_by?: string | null
          email?: string | null
          full_name?: string
          id?: string
          language?: string
          notes?: string | null
          opening_credit_minutes?: number
          phone?: string | null
          region?: string
          updated_at?: string
          voucher_type?: string
        }
        Relationships: []
      }
      message_logs: {
        Row: {
          body: string
          channel: string
          client_id: string | null
          id: string
          order_id: string | null
          recipient: string | null
          sent_at: string
          sent_by: string | null
          template_id: string | null
        }
        ComputedFields: never
        Insert: {
          body: string
          channel: string
          client_id?: string | null
          id?: string
          order_id?: string | null
          recipient?: string | null
          sent_at?: string
          sent_by?: string | null
          template_id?: string | null
        }
        Update: {
          body?: string
          channel?: string
          client_id?: string | null
          id?: string
          order_id?: string | null
          recipient?: string | null
          sent_at?: string
          sent_by?: string | null
          template_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "message_logs_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "client_credits"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "message_logs_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_logs_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_logs_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "message_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      message_templates: {
        Row: {
          active: boolean
          body_en: string
          body_fr: string
          body_nl: string
          created_at: string
          id: string
          kind: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          body_en?: string
          body_fr?: string
          body_nl?: string
          created_at?: string
          id?: string
          kind?: string
          name: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          body_en?: string
          body_fr?: string
          body_nl?: string
          created_at?: string
          id?: string
          kind?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      order_items: {
        Row: {
          amount: number | null
          article_id: string | null
          article_name: string
          created_at: string
          id: string
          line_minutes: number
          minutes_per_unit: number
          order_id: string
          quantity: number
          unit: string
        }
        ComputedFields: never
        Insert: {
          amount?: number | null
          article_id?: string | null
          article_name: string
          created_at?: string
          id?: string
          line_minutes?: number
          minutes_per_unit?: number
          order_id: string
          quantity?: number
          unit?: string
        }
        Update: {
          amount?: number | null
          article_id?: string | null
          article_name?: string
          created_at?: string
          id?: string
          line_minutes?: number
          minutes_per_unit?: number
          order_id?: string
          quantity?: number
          unit?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_items_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "articles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_work: {
        Row: {
          created_at: string
          id: string
          member_id: string
          minutes: number
          order_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          member_id: string
          minutes?: number
          order_id: string
        }
        Update: {
          created_at?: string
          id?: string
          member_id?: string
          minutes?: number
          order_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_work_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_work_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          admin_fee_eur: number
          cheques_due: number
          cheques_received: number
          client_id: string
          created_at: string
          created_by: string | null
          credit_added_minutes: number
          credit_used_minutes: number
          discount_minutes: number
          fee_paid_on: string | null
          finish: string | null
          gross_minutes: number
          id: string
          notes: string | null
          order_date: string
          paid: boolean
          payment_method: string | null
          pickup_date: string | null
          promotion_id: string | null
          status: Database["public"]["Enums"]["order_status"]
          taken_by: string | null
          ticket_number: string
          total_minutes: number
          updated_at: string
          voucher_type: string
          worked_by: string | null
        }
        ComputedFields: never
        Insert: {
          admin_fee_eur?: number
          cheques_due?: number
          cheques_received?: number
          client_id: string
          created_at?: string
          created_by?: string | null
          credit_added_minutes?: number
          credit_used_minutes?: number
          discount_minutes?: number
          fee_paid_on?: string | null
          finish?: string | null
          gross_minutes?: number
          id?: string
          notes?: string | null
          order_date?: string
          paid?: boolean
          payment_method?: string | null
          pickup_date?: string | null
          promotion_id?: string | null
          status?: Database["public"]["Enums"]["order_status"]
          taken_by?: string | null
          ticket_number?: string
          total_minutes?: number
          updated_at?: string
          voucher_type?: string
          worked_by?: string | null
        }
        Update: {
          admin_fee_eur?: number
          cheques_due?: number
          cheques_received?: number
          client_id?: string
          created_at?: string
          created_by?: string | null
          credit_added_minutes?: number
          credit_used_minutes?: number
          discount_minutes?: number
          fee_paid_on?: string | null
          finish?: string | null
          gross_minutes?: number
          id?: string
          notes?: string | null
          order_date?: string
          paid?: boolean
          payment_method?: string | null
          pickup_date?: string | null
          promotion_id?: string | null
          status?: Database["public"]["Enums"]["order_status"]
          taken_by?: string | null
          ticket_number?: string
          total_minutes?: number
          updated_at?: string
          voucher_type?: string
          worked_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "orders_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "client_credits"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "orders_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_promotion_id_fkey"
            columns: ["promotion_id"]
            isOneToOne: false
            referencedRelation: "promotions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_taken_by_fkey"
            columns: ["taken_by"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_worked_by_fkey"
            columns: ["worked_by"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email: string | null
          full_name: string
          id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          full_name?: string
          id: string
        }
        Update: {
          created_at?: string
          email?: string | null
          full_name?: string
          id?: string
        }
        Relationships: []
      }
      promotions: {
        Row: {
          active: boolean
          created_at: string
          description: string | null
          discount_type: string
          discount_value: number
          ends_on: string
          id: string
          name: string
          starts_on: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          description?: string | null
          discount_type: string
          discount_value: number
          ends_on: string
          id?: string
          name: string
          starts_on?: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          description?: string | null
          discount_type?: string
          discount_value?: number
          ends_on?: string
          id?: string
          name?: string
          starts_on?: string
          updated_at?: string
        }
        Relationships: []
      }
      settings: {
        Row: {
          accent_color: string
          admin_fee_per_cheque: number
          brand_color: string
          cash_float_eur: number
          company_address: string
          company_email: string
          company_name: string
          company_phone: string
          id: number
          logo_path: string | null
          terms_en: string
          terms_fr: string
          terms_nl: string
          ticket_footer_en: string
          ticket_footer_fr: string
          ticket_footer_nl: string
          ticket_header: string
          ticket_show_client: boolean
          ticket_show_logo: boolean
          ticket_show_qr: boolean
          ticket_show_terms: boolean
          updated_at: string
          vat_number: string
        }
        ComputedFields: never
        Insert: {
          accent_color?: string
          admin_fee_per_cheque?: number
          brand_color?: string
          cash_float_eur?: number
          company_address?: string
          company_email?: string
          company_name?: string
          company_phone?: string
          id?: number
          logo_path?: string | null
          terms_en?: string
          terms_fr?: string
          terms_nl?: string
          ticket_footer_en?: string
          ticket_footer_fr?: string
          ticket_footer_nl?: string
          ticket_header?: string
          ticket_show_client?: boolean
          ticket_show_logo?: boolean
          ticket_show_qr?: boolean
          ticket_show_terms?: boolean
          updated_at?: string
          vat_number?: string
        }
        Update: {
          accent_color?: string
          admin_fee_per_cheque?: number
          brand_color?: string
          cash_float_eur?: number
          company_address?: string
          company_email?: string
          company_name?: string
          company_phone?: string
          id?: number
          logo_path?: string | null
          terms_en?: string
          terms_fr?: string
          terms_nl?: string
          ticket_footer_en?: string
          ticket_footer_fr?: string
          ticket_footer_nl?: string
          ticket_header?: string
          ticket_show_client?: boolean
          ticket_show_logo?: boolean
          ticket_show_qr?: boolean
          ticket_show_terms?: boolean
          updated_at?: string
          vat_number?: string
        }
        Relationships: []
      }
      team_members: {
        Row: {
          active: boolean
          created_at: string
          full_name: string
          id: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          full_name: string
          id?: string
          sort_order?: number
        }
        Update: {
          active?: boolean
          created_at?: string
          full_name?: string
          id?: string
          sort_order?: number
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      client_credits: {
        Row: {
          client_id: string | null
          credit_minutes: number | null
        }
        ComputedFields: never
        Insert: {
          client_id?: string | null
          credit_minutes?: never
        }
        Update: {
          client_id?: string | null
          credit_minutes?: never
        }
        Relationships: []
      }
    }
    Functions: {
      generate_ticket_number: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_office: { Args: { _user_id: string }; Returns: boolean }
      is_staff: { Args: { _user_id: string }; Returns: boolean }
    }
    Enums: {
      app_role: "admin" | "office" | "worker"
      order_status:
        | "received"
        | "in_progress"
        | "ready"
        | "delivered"
        | "cancelled"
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
      app_role: ["admin", "office", "worker"],
      order_status: [
        "received",
        "in_progress",
        "ready",
        "delivered",
        "cancelled",
      ],
    },
  },
} as const
