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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      admins: {
        Row: {
          created_at: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          role: string
          user_id: string
        }
        Update: {
          created_at?: string
          role?: string
          user_id?: string
        }
        Relationships: []
      }
      ai_usage_log: {
        Row: {
          created_at: string
          endpoint: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          endpoint: string
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string
          endpoint?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      app_settings: {
        Row: {
          is_public: boolean
          key: string
          updated_at: string
          updated_by: string | null
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          is_public?: boolean
          key: string
          updated_at?: string
          updated_by?: string | null
          value: NonNullable<Json>
        }
        Update: {
          is_public?: boolean
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      audit_log: {
        Row: {
          action: string
          actor: string | null
          changed_at: string
          id: number
          new_data: Json | null
          old_data: Json | null
          row_id: string | null
          table_name: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor?: string | null
          changed_at?: string
          id?: never
          new_data?: Json | null
          old_data?: Json | null
          row_id?: string | null
          table_name: string
        }
        Update: {
          action?: string
          actor?: string | null
          changed_at?: string
          id?: never
          new_data?: Json | null
          old_data?: Json | null
          row_id?: string | null
          table_name?: string
        }
        Relationships: []
      }
      bundle_items: {
        Row: {
          bundle_id: string
          product_id: string
          quantity: number
          sort: number
        }
        ComputedFields: never
        Insert: {
          bundle_id: string
          product_id: string
          quantity?: number
          sort?: number
        }
        Update: {
          bundle_id?: string
          product_id?: string
          quantity?: number
          sort?: number
        }
        Relationships: [
          {
            foreignKeyName: "bundle_items_bundle_id_fkey"
            columns: ["bundle_id"]
            isOneToOne: false
            referencedRelation: "bundles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bundle_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      bundle_tag_weights: {
        Row: {
          bundle_id: string
          tag_slug: string
          weight: number
        }
        ComputedFields: never
        Insert: {
          bundle_id: string
          tag_slug: string
          weight?: number
        }
        Update: {
          bundle_id?: string
          tag_slug?: string
          weight?: number
        }
        Relationships: [
          {
            foreignKeyName: "bundle_tag_weights_bundle_id_fkey"
            columns: ["bundle_id"]
            isOneToOne: false
            referencedRelation: "bundles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bundle_tag_weights_tag_slug_fkey"
            columns: ["tag_slug"]
            isOneToOne: false
            referencedRelation: "trigger_tags"
            referencedColumns: ["slug"]
          },
        ]
      }
      bundles: {
        Row: {
          care_instructions: string | null
          characteristics: NonNullable<Json>
          claims_reviewed: boolean
          created_at: string
          description: string | null
          description_es: string | null
          discount_code: string | null
          hero_image_alt: string | null
          hero_image_key: string | null
          id: string
          measurements: string | null
          pillar: string | null
          price_cents: number | null
          seo_description: string | null
          seo_title: string | null
          shipping_returns_policy: string | null
          slug: string
          sort: number
          status: string
          title: string
          title_es: string | null
          updated_at: string
          url: string | null
          why_we_made_it: string | null
        }
        ComputedFields: never
        Insert: {
          care_instructions?: string | null
          characteristics?: NonNullable<Json>
          claims_reviewed?: boolean
          created_at?: string
          description?: string | null
          description_es?: string | null
          discount_code?: string | null
          hero_image_alt?: string | null
          hero_image_key?: string | null
          id?: string
          measurements?: string | null
          pillar?: string | null
          price_cents?: number | null
          seo_description?: string | null
          seo_title?: string | null
          shipping_returns_policy?: string | null
          slug: string
          sort?: number
          status?: string
          title: string
          title_es?: string | null
          updated_at?: string
          url?: string | null
          why_we_made_it?: string | null
        }
        Update: {
          care_instructions?: string | null
          characteristics?: NonNullable<Json>
          claims_reviewed?: boolean
          created_at?: string
          description?: string | null
          description_es?: string | null
          discount_code?: string | null
          hero_image_alt?: string | null
          hero_image_key?: string | null
          id?: string
          measurements?: string | null
          pillar?: string | null
          price_cents?: number | null
          seo_description?: string | null
          seo_title?: string | null
          shipping_returns_policy?: string | null
          slug?: string
          sort?: number
          status?: string
          title?: string
          title_es?: string | null
          updated_at?: string
          url?: string | null
          why_we_made_it?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bundles_pillar_fkey"
            columns: ["pillar"]
            isOneToOne: false
            referencedRelation: "pillars"
            referencedColumns: ["slug"]
          },
        ]
      }
      comment_bans: {
        Row: {
          banned_by: string | null
          created_at: string
          reason: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          banned_by?: string | null
          created_at?: string
          reason?: string | null
          user_id: string
        }
        Update: {
          banned_by?: string | null
          created_at?: string
          reason?: string | null
          user_id?: string
        }
        Relationships: []
      }
      comment_reports: {
        Row: {
          comment_id: string
          created_at: string
          id: string
          reason: string
          reporter_id: string
          resolved_at: string | null
          resolved_by: string | null
        }
        ComputedFields: never
        Insert: {
          comment_id: string
          created_at?: string
          id?: string
          reason: string
          reporter_id?: string
          resolved_at?: string | null
          resolved_by?: string | null
        }
        Update: {
          comment_id?: string
          created_at?: string
          id?: string
          reason?: string
          reporter_id?: string
          resolved_at?: string | null
          resolved_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "comment_reports_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "comments"
            referencedColumns: ["id"]
          },
        ]
      }
      comments: {
        Row: {
          body: string
          created_at: string
          id: string
          is_official_reply: boolean
          moderated_at: string | null
          moderated_by: string | null
          parent_id: string | null
          post_id: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          is_official_reply?: boolean
          moderated_at?: string | null
          moderated_by?: string | null
          parent_id?: string | null
          post_id: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          is_official_reply?: boolean
          moderated_at?: string | null
          moderated_by?: string | null
          parent_id?: string | null
          post_id?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comments_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_movements: {
        Row: {
          actor_id: string | null
          created_at: string
          id: string
          livemode: boolean
          order_id: string | null
          product_id: string
          quantity_delta: number
          reason: string | null
          sku: string | null
          stock_after: number
          type: string
          variant_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          id?: string
          livemode?: boolean
          order_id?: string | null
          product_id: string
          quantity_delta: number
          reason?: string | null
          sku?: string | null
          stock_after: number
          type: string
          variant_id: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          id?: string
          livemode?: boolean
          order_id?: string | null
          product_id?: string
          quantity_delta?: number
          reason?: string | null
          sku?: string | null
          stock_after?: number
          type?: string
          variant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_movements_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "store_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "store_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "store_product_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      outbound_clicks: {
        Row: {
          bundle_id: string | null
          created_at: string
          id: number
          platform: string
          product_id: string | null
          source: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          bundle_id?: string | null
          created_at?: string
          id?: never
          platform: string
          product_id?: string | null
          source: string
          user_id?: string | null
        }
        Update: {
          bundle_id?: string | null
          created_at?: string
          id?: never
          platform?: string
          product_id?: string | null
          source?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "outbound_clicks_bundle_id_fkey"
            columns: ["bundle_id"]
            isOneToOne: false
            referencedRelation: "bundles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outbound_clicks_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      partner_deals: {
        Row: {
          affiliate_base_url: string | null
          affiliate_network: string | null
          commission_type: string
          commission_value: number | null
          contact_email: string | null
          contact_name: string | null
          contract_url: string | null
          notes: string | null
          partner_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          affiliate_base_url?: string | null
          affiliate_network?: string | null
          commission_type?: string
          commission_value?: number | null
          contact_email?: string | null
          contact_name?: string | null
          contract_url?: string | null
          notes?: string | null
          partner_id: string
          updated_at?: string
        }
        Update: {
          affiliate_base_url?: string | null
          affiliate_network?: string | null
          commission_type?: string
          commission_value?: number | null
          contact_email?: string | null
          contact_name?: string | null
          contract_url?: string | null
          notes?: string | null
          partner_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "partner_deals_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: true
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      partners: {
        Row: {
          created_at: string
          id: string
          logo_key: string | null
          name: string
          status: string
          updated_at: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          logo_key?: string | null
          name: string
          status?: string
          updated_at?: string
          website?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          logo_key?: string | null
          name?: string
          status?: string
          updated_at?: string
          website?: string | null
        }
        Relationships: []
      }
      pillars: {
        Row: {
          description: string | null
          description_es: string | null
          icon: string | null
          slug: string
          sort: number
          title: string
          title_es: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          description?: string | null
          description_es?: string | null
          icon?: string | null
          slug: string
          sort?: number
          title: string
          title_es?: string | null
          updated_at?: string
        }
        Update: {
          description?: string | null
          description_es?: string | null
          icon?: string | null
          slug?: string
          sort?: number
          title?: string
          title_es?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      podcast_show: {
        Row: {
          draft_value: NonNullable<Json>
          has_unpublished_changes: boolean | null
          id: number
          published_at: string | null
          published_by: string | null
          published_value: Json | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          draft_value?: NonNullable<Json>
          has_unpublished_changes?: never
          id?: number
          published_at?: string | null
          published_by?: string | null
          published_value?: Json | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          draft_value?: NonNullable<Json>
          has_unpublished_changes?: never
          id?: number
          published_at?: string | null
          published_by?: string | null
          published_value?: Json | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      post_like_counts: {
        Row: {
          likes_count: number
          post_id: string
        }
        ComputedFields: never
        Insert: {
          likes_count?: number
          post_id: string
        }
        Update: {
          likes_count?: number
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_like_counts_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: true
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      post_likes: {
        Row: {
          created_at: string
          post_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_likes_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      posts: {
        Row: {
          access: string
          apple_podcasts_url: string | null
          audio_key: string | null
          body: NonNullable<Json>
          body_es: Json | null
          cover_key: string | null
          created_at: string
          created_by: string | null
          duration_seconds: number | null
          episode_number: number | null
          excerpt: string | null
          excerpt_es: string | null
          id: string
          media_key: string | null
          needs_medical_review: boolean
          pillar: string | null
          pinned_this_week: boolean
          published_at: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          seo_description: string | null
          seo_title: string | null
          slug: string
          spotify_url: string | null
          status: string
          title: string
          title_es: string | null
          transcript_cues: Json
          type: string
          updated_at: string
          updated_by: string | null
          video_id: string | null
          youtube_url: string | null
        }
        ComputedFields: never
        Insert: {
          access?: string
          apple_podcasts_url?: string | null
          body?: NonNullable<Json>
          body_es?: Json | null
          cover_key?: string | null
          created_at?: string
          created_by?: string | null
          duration_seconds?: number | null
          episode_number?: number | null
          excerpt?: string | null
          excerpt_es?: string | null
          id?: string
          media_key?: string | null
          needs_medical_review?: boolean
          pillar?: string | null
          pinned_this_week?: boolean
          published_at?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          seo_description?: string | null
          seo_title?: string | null
          slug: string
          spotify_url?: string | null
          status?: string
          title: string
          title_es?: string | null
          transcript_cues?: Json
          type: string
          updated_at?: string
          updated_by?: string | null
          video_id?: string | null
          youtube_url?: string | null
        }
        Update: {
          access?: string
          apple_podcasts_url?: string | null
          audio_key?: string | null
          body?: NonNullable<Json>
          body_es?: Json | null
          cover_key?: string | null
          created_at?: string
          created_by?: string | null
          duration_seconds?: number | null
          episode_number?: number | null
          excerpt?: string | null
          excerpt_es?: string | null
          id?: string
          media_key?: string | null
          needs_medical_review?: boolean
          pillar?: string | null
          pinned_this_week?: boolean
          published_at?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          seo_description?: string | null
          seo_title?: string | null
          slug?: string
          spotify_url?: string | null
          status?: string
          title?: string
          title_es?: string | null
          transcript_cues?: Json
          type?: string
          updated_at?: string
          updated_by?: string | null
          video_id?: string | null
          youtube_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "posts_pillar_fkey"
            columns: ["pillar"]
            isOneToOne: false
            referencedRelation: "pillars"
            referencedColumns: ["slug"]
          },
          {
            foreignKeyName: "posts_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      presales: {
        Row: {
          access_until: string | null
          amount_cents: number
          claimed_at: string | null
          claimed_by: string | null
          created_at: string
          disputed_at: string | null
          email: string
          refunded_at: string | null
          stripe_payment_intent_id: string | null
          stripe_session_id: string
          utm: Json | null
        }
        ComputedFields: never
        Insert: {
          access_until?: string | null
          amount_cents: number
          claimed_at?: string | null
          claimed_by?: string | null
          created_at?: string
          disputed_at?: string | null
          email: string
          refunded_at?: string | null
          stripe_payment_intent_id?: string | null
          stripe_session_id: string
          utm?: Json | null
        }
        Update: {
          access_until?: string | null
          amount_cents?: number
          claimed_at?: string | null
          claimed_by?: string | null
          created_at?: string
          disputed_at?: string | null
          email?: string
          refunded_at?: string | null
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string
          utm?: Json | null
        }
        Relationships: []
      }
      products: {
        Row: {
          claims_reviewed: boolean
          created_at: string
          currency: string
          description: string | null
          description_es: string | null
          id: string
          image_key: string | null
          name: string
          name_es: string | null
          partner_id: string
          pillar: string | null
          price_cents: number | null
          slug: string
          sort: number
          status: string
          updated_at: string
          url: string | null
        }
        ComputedFields: never
        Insert: {
          claims_reviewed?: boolean
          created_at?: string
          currency?: string
          description?: string | null
          description_es?: string | null
          id?: string
          image_key?: string | null
          name: string
          name_es?: string | null
          partner_id: string
          pillar?: string | null
          price_cents?: number | null
          slug: string
          sort?: number
          status?: string
          updated_at?: string
          url?: string | null
        }
        Update: {
          claims_reviewed?: boolean
          created_at?: string
          currency?: string
          description?: string | null
          description_es?: string | null
          id?: string
          image_key?: string | null
          name?: string
          name_es?: string | null
          partner_id?: string
          pillar?: string | null
          price_cents?: number | null
          slug?: string
          sort?: number
          status?: string
          updated_at?: string
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "products_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_pillar_fkey"
            columns: ["pillar"]
            isOneToOne: false
            referencedRelation: "pillars"
            referencedColumns: ["slug"]
          },
        ]
      }
      profiles: {
        Row: {
          country: string | null
          created_at: string
          display_name: string | null
          id: string
          locale: string
          marketing_opt_in: boolean
          onboarding_completed_at: string | null
          tags_sync_consent: boolean
          tags_sync_consent_at: string | null
          timezone: string | null
        }
        ComputedFields: never
        Insert: {
          country?: string | null
          created_at?: string
          display_name?: string | null
          id: string
          locale?: string
          marketing_opt_in?: boolean
          onboarding_completed_at?: string | null
          tags_sync_consent?: boolean
          tags_sync_consent_at?: string | null
          timezone?: string | null
        }
        Update: {
          country?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          locale?: string
          marketing_opt_in?: boolean
          onboarding_completed_at?: string | null
          tags_sync_consent?: boolean
          tags_sync_consent_at?: string | null
          timezone?: string | null
        }
        Relationships: []
      }
      recommendations: {
        Row: {
          bundle_id: string
          computed_at: string
          score: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bundle_id: string
          computed_at?: string
          score: number
          user_id: string
        }
        Update: {
          bundle_id?: string
          computed_at?: string
          score?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recommendations_bundle_id_fkey"
            columns: ["bundle_id"]
            isOneToOne: false
            referencedRelation: "bundles"
            referencedColumns: ["id"]
          },
        ]
      }
      series: {
        Row: {
          cover_key: string | null
          created_at: string
          description: string | null
          description_es: string | null
          id: string
          pillar: string
          position: number
          slug: string
          status: string
          title: string
          title_es: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          cover_key?: string | null
          created_at?: string
          description?: string | null
          description_es?: string | null
          id?: string
          pillar: string
          position?: number
          slug: string
          status?: string
          title: string
          title_es?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          cover_key?: string | null
          created_at?: string
          description?: string | null
          description_es?: string | null
          id?: string
          pillar?: string
          position?: number
          slug?: string
          status?: string
          title?: string
          title_es?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "series_pillar_fkey"
            columns: ["pillar"]
            isOneToOne: false
            referencedRelation: "pillars"
            referencedColumns: ["slug"]
          },
        ]
      }
      series_items: {
        Row: {
          created_at: string
          position: number
          series_id: string
          video_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          position?: number
          series_id: string
          video_id: string
        }
        Update: {
          created_at?: string
          position?: number
          series_id?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "series_items_series_id_fkey"
            columns: ["series_id"]
            isOneToOne: false
            referencedRelation: "series"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "series_items_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: true
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      site_content: {
        Row: {
          draft_value: NonNullable<Json>
          has_unpublished_changes: boolean | null
          is_legal: boolean | null
          key: string
          locale: string
          published_at: string | null
          published_by: string | null
          published_value: Json | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          draft_value?: NonNullable<Json>
          has_unpublished_changes?: never
          is_legal?: never
          key: string
          locale: string
          published_at?: string | null
          published_by?: string | null
          published_value?: Json | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          draft_value?: NonNullable<Json>
          has_unpublished_changes?: never
          is_legal?: never
          key?: string
          locale?: string
          published_at?: string | null
          published_by?: string | null
          published_value?: Json | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      store_orders: {
        Row: {
          amount: number
          carrier: string | null
          created_at: string
          currency: string
          delivered_at: string | null
          disputed_at: string | null
          email: string
          fulfillment_status: string
          id: string
          internal_notes: string | null
          livemode: boolean
          needs_manual_review: boolean
          ph_distinct_id: string | null
          price_id: string | null
          product_id: string | null
          quantity: number
          refunded_at: string | null
          return_reason: string | null
          return_status: string
          returned_at: string | null
          review_reason: string | null
          shipped_at: string | null
          shipping: Json | null
          status: string
          stripe_checkout_session_id: string
          stripe_payment_intent_id: string | null
          tracking_number: string | null
          updated_at: string
          user_id: string | null
          variant_id: string | null
          variant_sku: string | null
          variant_title: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          carrier?: string | null
          created_at?: string
          currency: string
          delivered_at?: string | null
          disputed_at?: string | null
          email: string
          fulfillment_status?: string
          id?: string
          internal_notes?: string | null
          livemode?: boolean
          needs_manual_review?: boolean
          ph_distinct_id?: string | null
          price_id?: string | null
          product_id?: string | null
          quantity?: number
          refunded_at?: string | null
          return_reason?: string | null
          return_status?: string
          returned_at?: string | null
          review_reason?: string | null
          shipped_at?: string | null
          shipping?: Json | null
          status: string
          stripe_checkout_session_id: string
          stripe_payment_intent_id?: string | null
          tracking_number?: string | null
          updated_at?: string
          user_id?: string | null
          variant_id?: string | null
          variant_sku?: string | null
          variant_title?: string | null
        }
        Update: {
          amount?: number
          carrier?: string | null
          created_at?: string
          currency?: string
          delivered_at?: string | null
          disputed_at?: string | null
          email?: string
          fulfillment_status?: string
          id?: string
          internal_notes?: string | null
          livemode?: boolean
          needs_manual_review?: boolean
          ph_distinct_id?: string | null
          price_id?: string | null
          product_id?: string | null
          quantity?: number
          refunded_at?: string | null
          return_reason?: string | null
          return_status?: string
          returned_at?: string | null
          review_reason?: string | null
          shipped_at?: string | null
          shipping?: Json | null
          status?: string
          stripe_checkout_session_id?: string
          stripe_payment_intent_id?: string | null
          tracking_number?: string | null
          updated_at?: string
          user_id?: string | null
          variant_id?: string | null
          variant_sku?: string | null
          variant_title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "store_orders_price_id_fkey"
            columns: ["price_id"]
            isOneToOne: false
            referencedRelation: "store_product_prices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_orders_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "store_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_orders_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "store_product_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      store_product_images: {
        Row: {
          alt: string
          created_at: string
          id: string
          product_id: string
          r2_key: string
          sort: number
        }
        ComputedFields: never
        Insert: {
          alt?: string
          created_at?: string
          id?: string
          product_id: string
          r2_key: string
          sort?: number
        }
        Update: {
          alt?: string
          created_at?: string
          id?: string
          product_id?: string
          r2_key?: string
          sort?: number
        }
        Relationships: [
          {
            foreignKeyName: "store_product_images_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "store_products"
            referencedColumns: ["id"]
          },
        ]
      }
      store_product_option_values: {
        Row: {
          created_at: string
          id: string
          option_id: string
          position: number
          swatch_hex: string | null
          value: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          option_id: string
          position?: number
          swatch_hex?: string | null
          value: string
        }
        Update: {
          created_at?: string
          id?: string
          option_id?: string
          position?: number
          swatch_hex?: string | null
          value?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_product_option_values_option_id_fkey"
            columns: ["option_id"]
            isOneToOne: false
            referencedRelation: "store_product_options"
            referencedColumns: ["id"]
          },
        ]
      }
      store_product_options: {
        Row: {
          created_at: string
          id: string
          name: string
          position: number
          product_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          position: number
          product_id: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          position?: number
          product_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_product_options_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "store_products"
            referencedColumns: ["id"]
          },
        ]
      }
      store_product_prices: {
        Row: {
          active: boolean
          amount: number
          created_at: string
          currency: string
          id: string
          interval: string | null
          livemode: boolean
          product_id: string
          stripe_price_id: string
          variant_id: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          amount: number
          created_at?: string
          currency: string
          id?: string
          interval?: string | null
          livemode?: boolean
          product_id: string
          stripe_price_id: string
          variant_id?: string | null
        }
        Update: {
          active?: boolean
          amount?: number
          created_at?: string
          currency?: string
          id?: string
          interval?: string | null
          livemode?: boolean
          product_id?: string
          stripe_price_id?: string
          variant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "store_product_prices_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "store_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_product_prices_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "store_product_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      store_product_variant_values: {
        Row: {
          option_value_id: string
          variant_id: string
        }
        ComputedFields: never
        Insert: {
          option_value_id: string
          variant_id: string
        }
        Update: {
          option_value_id?: string
          variant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_product_variant_values_option_value_id_fkey"
            columns: ["option_value_id"]
            isOneToOne: false
            referencedRelation: "store_product_option_values"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_product_variant_values_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "store_product_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      store_product_variants: {
        Row: {
          active: boolean
          allow_backorder: boolean
          created_at: string
          has_custom_price: boolean
          id: string
          image_id: string | null
          is_default: boolean
          livemode: boolean
          low_stock_threshold: number
          position: number
          product_id: string
          sku: string | null
          stock: number
          stripe_product_id: string | null
          title: string
          track_inventory: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          allow_backorder?: boolean
          created_at?: string
          has_custom_price?: boolean
          id?: string
          image_id?: string | null
          is_default?: boolean
          livemode?: boolean
          low_stock_threshold?: number
          position?: number
          product_id: string
          sku?: string | null
          stock?: number
          stripe_product_id?: string | null
          title: string
          track_inventory?: boolean
          updated_at?: string
        }
        Update: {
          active?: boolean
          allow_backorder?: boolean
          created_at?: string
          has_custom_price?: boolean
          id?: string
          image_id?: string | null
          is_default?: boolean
          livemode?: boolean
          low_stock_threshold?: number
          position?: number
          product_id?: string
          sku?: string | null
          stock?: number
          stripe_product_id?: string | null
          title?: string
          track_inventory?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_product_variants_image_id_fkey"
            columns: ["image_id"]
            isOneToOne: false
            referencedRelation: "store_product_images"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_product_variants_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "store_products"
            referencedColumns: ["id"]
          },
        ]
      }
      store_products: {
        Row: {
          access_months: number | null
          care_instructions: string | null
          characteristics: NonNullable<Json>
          created_at: string
          description: string | null
          id: string
          livemode: boolean
          measurements: string | null
          name: string
          requires_shipping: boolean
          seo_description: string | null
          seo_title: string | null
          shipping_returns_policy: string | null
          slug: string
          sort: number
          status: string
          stock: number | null
          stripe_product_id: string | null
          type: string
          updated_at: string
          updated_by: string | null
          weight_grams: number | null
          why_we_made_it: string | null
        }
        ComputedFields: never
        Insert: {
          access_months?: number | null
          care_instructions?: string | null
          characteristics?: NonNullable<Json>
          created_at?: string
          description?: string | null
          id?: string
          livemode?: boolean
          measurements?: string | null
          name: string
          requires_shipping?: boolean
          seo_description?: string | null
          seo_title?: string | null
          shipping_returns_policy?: string | null
          slug: string
          sort?: number
          status?: string
          stock?: number | null
          stripe_product_id?: string | null
          type: string
          updated_at?: string
          updated_by?: string | null
          weight_grams?: number | null
          why_we_made_it?: string | null
        }
        Update: {
          access_months?: number | null
          care_instructions?: string | null
          characteristics?: NonNullable<Json>
          created_at?: string
          description?: string | null
          id?: string
          livemode?: boolean
          measurements?: string | null
          name?: string
          requires_shipping?: boolean
          seo_description?: string | null
          seo_title?: string | null
          shipping_returns_policy?: string | null
          slug?: string
          sort?: number
          status?: string
          stock?: number | null
          stripe_product_id?: string | null
          type?: string
          updated_at?: string
          updated_by?: string | null
          weight_grams?: number | null
          why_we_made_it?: string | null
        }
        Relationships: []
      }
      store_restock_requests: {
        Row: {
          created_at: string
          email: string
          id: string
          livemode: boolean
          notified_at: string | null
          user_id: string | null
          variant_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          livemode?: boolean
          notified_at?: string | null
          user_id?: string | null
          variant_id: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          livemode?: boolean
          notified_at?: string | null
          user_id?: string | null
          variant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_restock_requests_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "store_product_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      stripe_events: {
        Row: {
          id: string
          processed_at: string | null
          received_at: string
          type: string
        }
        ComputedFields: never
        Insert: {
          id: string
          processed_at?: string | null
          received_at?: string
          type: string
        }
        Update: {
          id?: string
          processed_at?: string | null
          received_at?: string
          type?: string
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          cancel_at_period_end: boolean
          current_period_end: string | null
          price_id: string | null
          provider: string
          provider_customer_id: string | null
          provider_subscription_id: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cancel_at_period_end?: boolean
          current_period_end?: string | null
          price_id?: string | null
          provider: string
          provider_customer_id?: string | null
          provider_subscription_id?: string | null
          status: string
          updated_at?: string
          user_id: string
        }
        Update: {
          cancel_at_period_end?: boolean
          current_period_end?: string | null
          price_id?: string | null
          provider?: string
          provider_customer_id?: string | null
          provider_subscription_id?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      tag_events: {
        Row: {
          created_at: string
          id: number
          occurred_at: string
          tag_slug: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: never
          occurred_at: string
          tag_slug: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: never
          occurred_at?: string
          tag_slug?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tag_events_tag_slug_fkey"
            columns: ["tag_slug"]
            isOneToOne: false
            referencedRelation: "trigger_tags"
            referencedColumns: ["slug"]
          },
        ]
      }
      testimonials: {
        Row: {
          context_en: string
          context_es: string
          created_at: string
          id: string
          image_key: string | null
          name: string
          position: number
          quote_en: string
          quote_es: string
          status: string
          tone: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          context_en?: string
          context_es?: string
          created_at?: string
          id?: string
          image_key?: string | null
          name: string
          position?: number
          quote_en?: string
          quote_es: string
          status?: string
          tone?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          context_en?: string
          context_es?: string
          created_at?: string
          id?: string
          image_key?: string | null
          name?: string
          position?: number
          quote_en?: string
          quote_es?: string
          status?: string
          tone?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      trigger_tags: {
        Row: {
          active: boolean
          label: string
          label_es: string | null
          pillar: string
          slug: string
          sort: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          label: string
          label_es?: string | null
          pillar: string
          slug: string
          sort?: number
        }
        Update: {
          active?: boolean
          label?: string
          label_es?: string | null
          pillar?: string
          slug?: string
          sort?: number
        }
        Relationships: [
          {
            foreignKeyName: "trigger_tags_pillar_fk"
            columns: ["pillar"]
            isOneToOne: false
            referencedRelation: "pillars"
            referencedColumns: ["slug"]
          },
        ]
      }
      video_tags: {
        Row: {
          tag_slug: string
          video_id: string
        }
        ComputedFields: never
        Insert: {
          tag_slug: string
          video_id: string
        }
        Update: {
          tag_slug?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_tags_tag_slug_fkey"
            columns: ["tag_slug"]
            isOneToOne: false
            referencedRelation: "trigger_tags"
            referencedColumns: ["slug"]
          },
          {
            foreignKeyName: "video_tags_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      videos: {
        Row: {
          access: string
          captions_es_key: string | null
          captions_key: string | null
          created_at: string
          created_by: string | null
          duration_seconds: number | null
          id: string
          needs_medical_review: boolean
          pillar: string
          poster_key: string | null
          published_at: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          slug: string
          sort: number
          status: string
          summary: string | null
          summary_es: string | null
          title: string
          title_es: string | null
          transcript_cues: Json
          updated_at: string
          video_key: string | null
        }
        ComputedFields: never
        Insert: {
          access?: string
          captions_es_key?: string | null
          captions_key?: string | null
          created_at?: string
          created_by?: string | null
          duration_seconds?: number | null
          id?: string
          needs_medical_review?: boolean
          pillar: string
          poster_key?: string | null
          published_at?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          slug: string
          sort?: number
          status?: string
          summary?: string | null
          summary_es?: string | null
          title: string
          title_es?: string | null
          transcript_cues?: Json
          updated_at?: string
          video_key?: string | null
        }
        Update: {
          access?: string
          captions_es_key?: string | null
          captions_key?: string | null
          created_at?: string
          created_by?: string | null
          duration_seconds?: number | null
          id?: string
          needs_medical_review?: boolean
          pillar?: string
          poster_key?: string | null
          published_at?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          slug?: string
          sort?: number
          status?: string
          summary?: string | null
          summary_es?: string | null
          title?: string
          title_es?: string | null
          transcript_cues?: Json
          updated_at?: string
          video_key?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "videos_pillar_fkey"
            columns: ["pillar"]
            isOneToOne: false
            referencedRelation: "pillars"
            referencedColumns: ["slug"]
          },
        ]
      }
      waitlist: {
        Row: {
          created_at: string
          email: string
          id: string
          utm: Json | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          utm?: Json | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          utm?: Json | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_role: { Args: Record<PropertyKey, never>; Returns: string }
      approve_post: { Args: { p_post: string }; Returns: undefined }
      approve_video: { Args: { p_video: string }; Returns: undefined }
      auth_user_exists: { Args: { p_user_id: string }; Returns: boolean }
      can_edit: { Args: Record<PropertyKey, never>; Returns: boolean }
      can_participate: { Args: Record<PropertyKey, never>; Returns: boolean }
      claim_my_presale: {
        Args: Record<PropertyKey, never>
        Returns: {
          amount_cents: number
          claimed_at: string
          claimed_by: string
          created_at: string
          stripe_session_id: string
        }[]
      }
      claim_my_store_order: {
        Args: Record<PropertyKey, never>
        Returns: {
          amount: number
          created_at: string
          currency: string
          order_id: string
          user_id: string
        }[]
      }
      consume_ai_quota: {
        Args: {
          p_daily_limit?: number
          p_endpoint: string
          p_global_daily_limit?: number
          p_per_minute_limit?: number
        }
        Returns: Json
      }
      decrement_store_product_stock: {
        Args: { p_product_id: string; p_quantity?: number }
        Returns: string
      }
      decrement_store_variant_stock: {
        Args: { p_quantity?: number; p_variant_id: string }
        Returns: string
      }
      delete_my_comment: { Args: { p_comment_id: string }; Returns: boolean }
      discard_podcast_show_draft: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      discard_site_content_draft: {
        Args: { p_key: string; p_locale: string }
        Returns: undefined
      }
      get_my_claimable_presale: {
        Args: Record<PropertyKey, never>
        Returns: {
          amount_cents: number
          claimed_at: string
          claimed_by: string
          created_at: string
          stripe_session_id: string
        }[]
      }
      get_my_claimable_store_order: {
        Args: Record<PropertyKey, never>
        Returns: {
          access_months: number
          amount: number
          created_at: string
          currency: string
          order_id: string
          product_name: string
          product_type: string
          user_id: string
        }[]
      }
      get_podcast_show: {
        Args: Record<PropertyKey, never>
        Returns: {
          published_at: string
          value: Json
        }[]
      }
      get_site_content: {
        Args: { p_keys: string[]; p_locale?: string }
        Returns: {
          key: string
          locale: string
          published_at: string
          value: Json
        }[]
      }
      has_unclaimed_purchase: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      is_active_member: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_member: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_membership_enabled: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      list_post_comments: {
        Args: { p_before?: string; p_limit?: number; p_post_id: string }
        Returns: {
          author_first_name: string
          body: string
          created_at: string
          id: string
          is_mine: boolean
          is_official_reply: boolean
          parent_id: string
          post_id: string
        }[]
      }
      list_post_teasers: {
        Args: {
          p_limit?: number
          p_offset?: number
          p_pillar?: string
          p_pinned_only?: boolean
          p_type?: string
        }
        Returns: {
          access: string
          cover_key: string
          duration_seconds: number
          episode_number: number
          excerpt: string
          excerpt_es: string
          id: string
          likes_count: number
          pillar: string
          pinned_this_week: boolean
          published_at: string
          slug: string
          title: string
          title_es: string
          type: string
          video_id: string
        }[]
      }
      log_admin_audit: {
        Args: {
          p_action: string
          p_actor: string
          p_new_data?: Json
          p_old_data?: Json
          p_row_id: string
          p_table_name: string
        }
        Returns: undefined
      }
      log_stripe_product_audit: {
        Args: { p_new: Json; p_old: Json; p_row_id: string }
        Returns: undefined
      }
      publish_podcast_show: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      publish_site_content: {
        Args: { p_key: string; p_locale: string }
        Returns: undefined
      }
      recompute_recommendations: {
        Args: { p_user: string }
        Returns: undefined
      }
      set_presale_access_until: {
        Args: { p_session_ids: string[]; p_until: string }
        Returns: number
      }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
