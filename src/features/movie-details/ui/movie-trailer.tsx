import { useCallback, useEffect, useRef, useState } from 'react'
import { Dialog as DialogPrimitive } from 'radix-ui'
import { RotateCcw, Volume2, VolumeX, X } from 'lucide-react'

const START_DELAY_MS = 2500

function ytSrc(key: string, extra: Record<string, string>) {
  const params = new URLSearchParams({
    autoplay: '1',
    rel: '0',
    playsinline: '1',
    modestbranding: '1',
    iv_load_policy: '3',
    enablejsapi: '1',
    origin: typeof window !== 'undefined' ? window.location.origin : '',
    ...extra,
  })
  return `https://www.youtube-nocookie.com/embed/${key}?${params}`
}

/**
 * Trailer tocando mudo no fundo do hero (estilo Netflix). Só aparece quando o
 * vídeo de fato começa — antes disso fica a arte estática. Ao terminar, volta
 * para a arte e oferece "rever".
 */
export function HeroTrailer({ trailerKey }: { trailerKey: string }) {
  const boxRef = useRef<HTMLDivElement>(null)
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const [armed, setArmed] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [ended, setEnded] = useState(false)
  const [muted, setMuted] = useState(true)
  const [size, setSize] = useState({ w: 0, h: 0 })

  const command = useCallback((func: string) => {
    iframeRef.current?.contentWindow?.postMessage(
      JSON.stringify({ event: 'command', func, args: [] }),
      '*',
    )
  }, [])

  // Vídeo 16:9 cobrindo o hero inteiro (corta as bordas, nunca deixa faixa).
  useEffect(() => {
    const el = boxRef.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => {
      const { width, height } = e.contentRect
      setSize({ w: Math.max(width, (height * 16) / 9), h: Math.max(height, (width * 9) / 16) })
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    setArmed(false)
    setPlaying(false)
    setEnded(false)
    setMuted(true)
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const t = setTimeout(() => setArmed(true), START_DELAY_MS)
    return () => clearTimeout(t)
  }, [trailerKey])

  useEffect(() => {
    if (!armed) return
    const onMessage = (e: MessageEvent) => {
      if (e.source !== iframeRef.current?.contentWindow) return
      let msg: { event?: string; info?: unknown }
      try {
        msg = typeof e.data === 'string' ? JSON.parse(e.data) : e.data
      } catch {
        return
      }
      const info = msg?.info as { playerState?: number } | number | undefined
      const state =
        msg?.event === 'onStateChange'
          ? (info as number)
          : msg?.event === 'infoDelivery' && typeof info === 'object'
            ? info?.playerState
            : undefined
      if (state === 1) setPlaying(true)
      if (state === 0) {
        setPlaying(false)
        setArmed(false)
        setEnded(true)
      }
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [armed])

  // Pausa quando o hero sai da tela.
  useEffect(() => {
    const el = boxRef.current
    if (!el || !armed) return
    const io = new IntersectionObserver(([e]) => command(e.isIntersecting ? 'playVideo' : 'pauseVideo'), {
      threshold: 0.25,
    })
    io.observe(el)
    return () => io.disconnect()
  }, [armed, command])

  const toggleMute = () => {
    command(muted ? 'unMute' : 'mute')
    setMuted(!muted)
  }

  return (
    <>
      <div ref={boxRef} aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        {armed && size.w > 0 && (
          <iframe
            ref={iframeRef}
            key={trailerKey}
            src={ytSrc(trailerKey, { mute: '1', controls: '0', disablekb: '1' })}
            title="Trailer"
            allow="autoplay; encrypted-media"
            tabIndex={-1}
            onLoad={() =>
              iframeRef.current?.contentWindow?.postMessage(
                JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }),
                '*',
              )
            }
            style={{ width: size.w, height: size.h }}
            className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 scale-[1.35] transition-opacity duration-1000 ${
              playing ? 'opacity-100' : 'opacity-0'
            }`}
          />
        )}
      </div>

      {(playing || ended) && (
        <button
          type="button"
          onClick={ended ? () => { setEnded(false); setArmed(true) } : toggleMute}
          aria-label={ended ? 'Rever trailer' : muted ? 'Ativar som do trailer' : 'Desativar som do trailer'}
          className="absolute bottom-24 right-4 z-20 flex size-11 items-center justify-center rounded-full border border-white/60 bg-black/30 text-white backdrop-blur-sm transition hover:bg-white/20 sm:right-[4%] md:bottom-32"
        >
          {ended ? <RotateCcw className="size-5" /> : muted ? <VolumeX className="size-5" /> : <Volume2 className="size-5" />}
        </button>
      )}
    </>
  )
}

/** Trailer em tela cheia, com som e controles, sobre um fundo escuro. */
export function TrailerModal({
  trailerKey,
  title,
  open,
  onOpenChange,
}: {
  trailerKey: string
  title: string
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 outline-none sm:p-10 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 duration-300"
          onClick={(e) => {
            if (e.target === e.currentTarget) onOpenChange(false)
          }}
        >
          <DialogPrimitive.Title className="sr-only">Trailer de {title}</DialogPrimitive.Title>
          <div className="relative aspect-video w-full max-w-[min(100%,calc((100svh-5rem)*16/9))] overflow-hidden rounded-xl bg-black shadow-[0_40px_120px_-20px_rgba(0,0,0,1)] ring-1 ring-white/10">
            {open && (
              <iframe
                src={ytSrc(trailerKey, { controls: '1' })}
                title={`Trailer de ${title}`}
                allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
                allowFullScreen
                className="size-full"
              />
            )}
          </div>
          <DialogPrimitive.Close
            aria-label="Fechar trailer"
            className="absolute right-4 top-4 flex size-11 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-sm transition hover:bg-white/20 sm:right-6 sm:top-6"
          >
            <X className="size-6" />
          </DialogPrimitive.Close>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
