import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/features/auth'
import {
  getContentLanguage,
  setContentLanguageLocal,
  type ContentLanguage,
} from '@/shared/lib/content-language'

const EVENT = 'cinedash:content-language'

function fromMetadata(meta: unknown): ContentLanguage | null {
  const v = (meta as { content_language?: string } | null)?.content_language
  return v === 'en-US' || v === 'pt-BR' ? v : null
}

/**
 * Aplica o idioma salvo na conta ao entrar (vale em qualquer dispositivo).
 * Usar uma vez, no layout das páginas logadas.
 */
export function useSyncContentLanguage() {
  const user = useAuthStore((s) => s.user)
  useEffect(() => {
    const saved = fromMetadata(user?.user_metadata)
    // Conta com outro idioma (ex.: primeiro acesso neste aparelho): recarrega
    // para a interface inteira sair no idioma certo.
    if (saved && setContentLanguageLocal(saved)) window.location.reload()
  }, [user?.id, user?.user_metadata])
}

/** Idioma de conteúdo atual + troca (salva na conta). */
export function useContentLanguage() {
  const [language, setLanguageState] = useState<ContentLanguage>(getContentLanguage())
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    const onChange = () => setLanguageState(getContentLanguage())
    window.addEventListener(EVENT, onChange)
    return () => window.removeEventListener(EVENT, onChange)
  }, [])

  const setLanguage = async (lang: ContentLanguage) => {
    if (lang === getContentLanguage()) return
    setSaving(true)
    try {
      await supabase.auth.updateUser({ data: { content_language: lang } })
    } finally {
      setSaving(false)
    }
    setContentLanguageLocal(lang)
    // Interface e conteúdo trocam juntos: recarrega uma vez (como a Netflix).
    window.location.reload()
  }

  return { language, setLanguage, saving }
}
