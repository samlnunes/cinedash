/**
 * Vercel Routing Middleware: prévia de link (Open Graph) por filme/série.
 *
 * O site é SPA: quem gera a prévia (WhatsApp, Telegram, Discord...) não roda JS
 * e só via as tags padrão do index.html. Aqui, só para esses robôs, buscamos o
 * título no TMDB e devolvemos o index.html com título, sinopse e imagem dele.
 * Gente de verdade passa direto (sem custo extra). Qualquer erro também passa
 * direto, caindo na prévia padrão.
 */

declare const process: { env: Record<string, string | undefined> }

export const config = { matcher: ['/movie/:id*', '/tv/:id*'] }

const BOTS =
  /bot|crawler|spider|facebookexternalhit|facebookcatalog|whatsapp|telegram|slack|discord|linkedin|embedly|skype|pinterest|vkshare|iframely|mastodon|signal|preview|meta-externalagent/i

const SITE = 'https://cine.slntech.com.br'

function esc(s: string) {
  return s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function clip(s: string, max: number) {
  const t = s.replace(/\s+/g, ' ').trim()
  return t.length <= max ? t : t.slice(0, max - 1).replace(/\s+\S*$/, '') + '…'
}

/** Troca o content de uma meta tag (property= ou name=). */
function setMeta(html: string, attr: 'property' | 'name', key: string, value: string) {
  const re = new RegExp(`(<meta\\s+${attr}="${key.replace(/[.:]/g, '\\$&')}"\\s+content=")[^"]*(")`)
  return html.replace(re, `$1${esc(value)}$2`)
}

interface TmdbTitle {
  title?: string
  name?: string
  overview?: string
  release_date?: string
  first_air_date?: string
  backdrop_path?: string | null
  poster_path?: string | null
}

export default async function middleware(request: Request): Promise<Response | undefined> {
  if (!BOTS.test(request.headers.get('user-agent') ?? '')) return undefined

  const url = new URL(request.url)
  const m = url.pathname.match(/^\/(movie|tv)\/(\d+)\/?$/)
  const token = process.env.VITE_TMDB_API_TOKEN ?? process.env.TMDB_API_TOKEN
  if (!m || !token) return undefined
  const [, kind, id] = m

  try {
    const [page, tmdb] = await Promise.all([
      fetch(new URL('/index.html', url)),
      fetch(`https://api.themoviedb.org/3/${kind}/${id}?language=pt-BR`, {
        headers: { Authorization: `Bearer ${token}` },
      }),
    ])
    if (!page.ok || !tmdb.ok) return undefined
    const d = (await tmdb.json()) as TmdbTitle

    const name = d.title ?? d.name ?? 'CineDash'
    const year = (d.release_date ?? d.first_air_date ?? '').slice(0, 4)
    const title = year ? `${name} (${year})` : name
    const description = d.overview ? clip(d.overview, 200) : kind === 'tv' ? 'Série no CineDash.' : 'Filme no CineDash.'
    // Arte horizontal combina com o card grande do WhatsApp; sem ela, pôster.
    const image = d.backdrop_path
      ? `https://image.tmdb.org/t/p/w1280${d.backdrop_path}`
      : d.poster_path
        ? `https://image.tmdb.org/t/p/w780${d.poster_path}`
        : `${SITE}/og-image.jpg`

    let html = await page.text()
    html = html.replace(/<title>[^<]*<\/title>/, `<title>${esc(title)} · CineDash</title>`)
    html = setMeta(html, 'name', 'description', description)
    html = setMeta(html, 'property', 'og:title', title)
    html = setMeta(html, 'property', 'og:description', description)
    html = setMeta(html, 'property', 'og:image', image)
    html = setMeta(html, 'property', 'og:image:alt', name)
    html = setMeta(html, 'property', 'og:type', kind === 'tv' ? 'video.tv_show' : 'video.movie')
    html = setMeta(html, 'property', 'og:url', `${SITE}${url.pathname}`)
    html = setMeta(html, 'name', 'twitter:title', title)
    html = setMeta(html, 'name', 'twitter:description', description)
    html = setMeta(html, 'name', 'twitter:image', image)
    // Tamanho/tipo fixos do og-image.jpg não valem para a arte do TMDB.
    html = html.replace(/\s*<meta property="og:image:(type|width|height)" content="[^"]*" \/>/g, '')

    return new Response(html, {
      headers: {
        'content-type': 'text/html; charset=utf-8',
        'cache-control': 'public, max-age=0, s-maxage=3600',
      },
    })
  } catch {
    return undefined
  }
}
