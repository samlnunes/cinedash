/**
 * Tradução da interface. O texto em português É a chave:
 *
 *   t('Pedir filme')                      → "Request movie" em English
 *   t('{n} temporadas', { n: 3 })         → "3 seasons"
 *
 * Em português devolve o próprio texto (com as variáveis aplicadas).
 * Os dicionários ficam em ./en/<área>.ts, um por área do site.
 * Trocar o idioma recarrega a página, então ler o idioma na renderização basta.
 */
import { isEnglish } from '@/shared/lib/content-language'
import { EN } from './en'

type Vars = Record<string, string | number>

function fill(text: string, vars?: Vars) {
  if (!vars) return text
  return text.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m))
}

export function t(pt: string, vars?: Vars): string {
  if (!isEnglish()) return fill(pt, vars)
  const en = EN[pt]
  if (en === undefined && import.meta.env.DEV) console.warn('[i18n] sem tradução:', pt)
  return fill(en ?? pt, vars)
}

/** Locale para datas e números (toLocaleDateString etc.). */
export function uiLocale(): 'pt-BR' | 'en-US' {
  return isEnglish() ? 'en-US' : 'pt-BR'
}
