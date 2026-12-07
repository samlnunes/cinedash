export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

/** Tipo da publicação: escrita pela pessoa ou criada pelo servidor (cinedash-ops/feed_bot.py). */
export type PostKind = 'manual' | 'watched' | 'request_ready' | 'digest'

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string
          display_name: string
          avatar_url: string | null
          role: 'user' | 'admin'
          jellyfin_username: string | null
          share_token: string | null
          created_at: string
        }
        Insert: {
          id: string
          display_name: string
          avatar_url?: string | null
          role?: 'user' | 'admin'
          jellyfin_username?: string | null
          share_token?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          display_name?: string
          avatar_url?: string | null
          role?: 'user' | 'admin'
          jellyfin_username?: string | null
          share_token?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'profiles_id_fkey'
            columns: ['id']
            isOneToOne: true
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
        ]
      }
      watchlist: {
        Row: {
          id: string
          user_id: string
          tmdb_id: number
          media_type: 'movie' | 'tv'
          title: string
          poster_path: string | null
          year: string | null
          vote_average: number | null
          added_at: string
        }
        Insert: {
          id?: string
          user_id: string
          tmdb_id: number
          media_type?: 'movie' | 'tv'
          title: string
          poster_path?: string | null
          year?: string | null
          vote_average?: number | null
          added_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          tmdb_id?: number
          media_type?: 'movie' | 'tv'
          title?: string
          poster_path?: string | null
          year?: string | null
          vote_average?: number | null
          added_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'watchlist_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      requests: {
        Row: {
          id: string
          user_id: string
          tmdb_id: number
          media_type: string
          title: string
          poster_path: string | null
          year: string | null
          vote_average: number | null
          note: string | null
          status: 'pending' | 'approved' | 'downloading' | 'done' | 'rejected'
          admin_note: string | null
          jellyseerr_request_id: number | null
          jellyseerr_media_status: number | null
          last_synced_at: string | null
          download_progress_pct: number | null
          download_eta: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          tmdb_id: number
          media_type?: string
          title: string
          poster_path?: string | null
          year?: string | null
          vote_average?: number | null
          note?: string | null
          status?: 'pending' | 'approved' | 'downloading' | 'done' | 'rejected'
          admin_note?: string | null
          jellyseerr_request_id?: number | null
          jellyseerr_media_status?: number | null
          last_synced_at?: string | null
          download_progress_pct?: number | null
          download_eta?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          tmdb_id?: number
          media_type?: string
          title?: string
          poster_path?: string | null
          year?: string | null
          vote_average?: number | null
          note?: string | null
          status?: 'pending' | 'approved' | 'downloading' | 'done' | 'rejected'
          admin_note?: string | null
          jellyseerr_request_id?: number | null
          jellyseerr_media_status?: number | null
          last_synced_at?: string | null
          download_progress_pct?: number | null
          download_eta?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'requests_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      posts: {
        Row: {
          id: string
          user_id: string
          tmdb_id: number | null
          media_type: string
          title: string
          poster_path: string | null
          rating: number | null
          body: string | null
          spoiler: boolean
          created_at: string
          kind: PostKind
          meta: Json | null
        }
        Insert: {
          id?: string
          user_id: string
          tmdb_id?: number | null
          media_type?: string
          title: string
          poster_path?: string | null
          rating?: number | null
          body?: string | null
          spoiler?: boolean
          created_at?: string
          kind?: PostKind
          meta?: Json | null
        }
        Update: {
          id?: string
          user_id?: string
          tmdb_id?: number | null
          media_type?: string
          title?: string
          poster_path?: string | null
          rating?: number | null
          body?: string | null
          spoiler?: boolean
          created_at?: string
          kind?: PostKind
          meta?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: 'posts_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      server_health: {
        Row: { id: number; ts: string; cpu_pct: number | null; load1: number | null; temp_c: number | null; ram_pct: number | null; disk_pct: number | null; streams: number; transcodes: number; sessions: Json }
        Insert: { id?: number; ts?: string; cpu_pct?: number | null; load1?: number | null; temp_c?: number | null; ram_pct?: number | null; disk_pct?: number | null; streams?: number; transcodes?: number; sessions?: Json }
        Update: { id?: number; ts?: string; cpu_pct?: number | null; load1?: number | null; temp_c?: number | null; ram_pct?: number | null; disk_pct?: number | null; streams?: number; transcodes?: number; sessions?: Json }
        Relationships: []
      }
      server_events: {
        Row: { id: number; ts: string; kind: string; severity: string; title: string; detail: string | null; meta: Json; key: string | null; last_seen: string; count: number; resolved_at: string | null }
        Insert: { id?: number; ts?: string; kind: string; severity?: string; title: string; detail?: string | null; meta?: Json; key?: string | null; last_seen?: string; count?: number; resolved_at?: string | null }
        Update: { id?: number; ts?: string; kind?: string; severity?: string; title?: string; detail?: string | null; meta?: Json; key?: string | null; last_seen?: string; count?: number; resolved_at?: string | null }
        Relationships: []
      }
      continue_watching: {
        Row: { user_id: string; items: Json; updated_at: string }
        Insert: { user_id: string; items?: Json; updated_at?: string }
        Update: { user_id?: string; items?: Json; updated_at?: string }
        Relationships: []
      }
      year_review: {
        Row: { id: number; year: number; user_id: string | null; data: Json; updated_at: string }
        Insert: { id?: number; year: number; user_id?: string | null; data: Json; updated_at?: string }
        Update: { id?: number; year?: number; user_id?: string | null; data?: Json; updated_at?: string }
        Relationships: []
      }
      library_items: {
        Row: {
          jellyfin_id: string
          media_type: 'movie' | 'tv'
          collection: string
          tmdb_id: number | null
          title: string
          year: number | null
          overview: string | null
          genres: string[]
          rating: number | null
          runtime_min: number | null
          seasons: number | null
          official_rating: string | null
          poster_path: string | null
          backdrop_path: string | null
          added_at: string
          viewers: number
          quality: Json | null
          synced_at: string
        }
        Insert: {
          jellyfin_id: string
          media_type: 'movie' | 'tv'
          collection: string
          tmdb_id?: number | null
          title: string
          year?: number | null
          overview?: string | null
          genres?: string[]
          rating?: number | null
          runtime_min?: number | null
          seasons?: number | null
          official_rating?: string | null
          poster_path?: string | null
          backdrop_path?: string | null
          added_at: string
          viewers?: number
          quality?: Json | null
          synced_at?: string
        }
        Update: {
          jellyfin_id?: string
          media_type?: 'movie' | 'tv'
          collection?: string
          tmdb_id?: number | null
          title?: string
          year?: number | null
          overview?: string | null
          genres?: string[]
          rating?: number | null
          runtime_min?: number | null
          seasons?: number | null
          official_rating?: string | null
          poster_path?: string | null
          backdrop_path?: string | null
          added_at?: string
          viewers?: number
          quality?: Json | null
          synced_at?: string
        }
        Relationships: []
      }
      post_reactions: {
        Row: {
          id: string
          post_id: string
          user_id: string
          emoji: string
          created_at: string
        }
        Insert: {
          id?: string
          post_id: string
          user_id: string
          emoji: string
          created_at?: string
        }
        Update: {
          post_id?: string
          user_id?: string
          emoji?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'post_reactions_post_id_fkey'
            columns: ['post_id']
            isOneToOne: false
            referencedRelation: 'posts'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'post_reactions_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      user_settings: {
        Row: {
          user_id: string
          auto_post: boolean
          whatsapp: string | null
          whatsapp_optin: boolean
          last_nudge_at: string | null
          updated_at: string
        }
        Insert: {
          user_id: string
          auto_post?: boolean
          whatsapp?: string | null
          whatsapp_optin?: boolean
          last_nudge_at?: string | null
          updated_at?: string
        }
        Update: {
          user_id?: string
          auto_post?: boolean
          whatsapp?: string | null
          whatsapp_optin?: boolean
          last_nudge_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      post_likes: {
        Row: {
          id: string
          post_id: string
          user_id: string
          created_at: string
        }
        Insert: {
          id?: string
          post_id: string
          user_id: string
          created_at?: string
        }
        Update: {
          id?: string
          post_id?: string
          user_id?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'post_likes_post_id_fkey'
            columns: ['post_id']
            isOneToOne: false
            referencedRelation: 'posts'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'post_likes_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      post_comments: {
        Row: {
          id: string
          post_id: string
          user_id: string
          body: string
          parent_id: string | null
          created_at: string
        }
        Insert: {
          id?: string
          post_id: string
          user_id: string
          body: string
          parent_id?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          post_id?: string
          user_id?: string
          body?: string
          parent_id?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'post_comments_post_id_fkey'
            columns: ['post_id']
            isOneToOne: false
            referencedRelation: 'posts'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'post_comments_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      reminders: {
        Row: {
          id: string
          user_id: string
          tmdb_id: number
          title: string
          poster_path: string | null
          remind_at: string
          notified: boolean
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          tmdb_id: number
          title: string
          poster_path?: string | null
          remind_at: string
          notified?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          tmdb_id?: number
          title?: string
          poster_path?: string | null
          remind_at?: string
          notified?: boolean
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'reminders_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      ratings: {
        Row: {
          id: string
          user_id: string
          tmdb_id: number
          rating: number
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          tmdb_id: number
          rating: number
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          tmdb_id?: number
          rating?: number
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'ratings_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      notifications: {
        Row: {
          id: string
          user_id: string
          title: string
          body: string | null
          link: string | null
          read: boolean
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          title: string
          body?: string | null
          link?: string | null
          read?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          title?: string
          body?: string | null
          link?: string | null
          read?: boolean
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'notifications_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
    }
    Views: {
      server_health_5m: {
        Row: { bucket: string; cpu_pct: number | null; temp_c: number | null; ram_pct: number | null; streams: number; transcodes: number }
        Relationships: []
      }
    }
    Functions: Record<string, never>
    Enums: Record<string, never>
    CompositeTypes: Record<string, never>
  }
}
