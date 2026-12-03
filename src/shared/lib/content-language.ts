/**
 * Idioma do conteúdo (títulos, sinopses, gêneros, logos e trailers vindos do
 * TMDB). A interface continua em português.
 *
 * Fica salvo na conta (user_metadata do Supabase Auth) e espelhado no
 * navegador, para a primeira carga já sair no idioma certo.
 */
export type ContentLanguage = "pt-BR" | "en-US";

export const CONTENT_LANGUAGES: { value: ContentLanguage; label: string }[] = [
  { value: "pt-BR", label: "Português" },
  { value: "en-US", label: "English" },
];

const KEY = "cinedash:content-language";

function readLocal(): ContentLanguage {
  try {
    return localStorage.getItem(KEY) === "en-US" ? "en-US" : "pt-BR";
  } catch {
    return "pt-BR";
  }
}

let current: ContentLanguage = typeof window === "undefined" ? "pt-BR" : readLocal();

export function getContentLanguage(): ContentLanguage {
  return current;
}

export function isEnglish() {
  return current === "en-US";
}

/** Troca o idioma localmente (não salva na conta). Retorna true se mudou. */
export function setContentLanguageLocal(lang: ContentLanguage): boolean {
  if (lang === current) return false;
  current = lang;
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    /* sem storage */
  }
  return true;
}

/** Parâmetros de idioma do TMDB para o idioma atual. */
export function tmdbLanguageParams() {
  return isEnglish()
    ? { language: "en-US", include_image_language: "en,null", include_video_language: "en,null" }
    : {
        language: "pt-BR",
        include_image_language: "pt,en,null",
        // trailers brasileiros só vêm com "pt-BR" explícito
        include_video_language: "pt-BR,pt,en,null",
      };
}

/** Parâmetros do player do YouTube (idioma da interface e legenda). */
export function youtubeLanguageParams(): Record<string, string> {
  return isEnglish()
    ? { hl: "en" }
    : { hl: "pt-BR", cc_load_policy: "1", cc_lang_pref: "pt" };
}
