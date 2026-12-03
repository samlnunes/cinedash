import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Dialog as DialogPrimitive } from 'radix-ui'
import { RotateCcw, Volume2, VolumeX, X } from 'lucide-react'

const START_DELAY_MS = 2500

/**
 * Sincronia entre o trailer de fundo e o modal: o fundo publica onde está; o
 * modal começa dali e, ao fechar, devolve o ponto para o fundo retomar.
 */
let heroTime = 0
const MODAL_EVENT = 'cinedash:trailer-modal'
type ModalEventDetail = { open: boolean; time: number }

function readPlayer(e: MessageEvent, frame: HTMLIFrameElement | null) {
  if (!frame || e.source !== frame.contentWindow) return null
  try {
    const msg = typeof e.data === 'string' ? JSON.parse(e.data) : e.data
    return msg as { event?: string; info?: any }
  } catch {
    return null
  }
}

function postToPlayer(frame: HTMLIFrameElement | null, func: string, args: unknown[] = []) {
  frame?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args }), '*')
}

function listen(frame: HTMLIFrameElement | null) {
  frame?.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), '*')
}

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

  const command = useCallback(
    (func: string, args: unknown[] = []) => postToPlayer(iframeRef.current, func, args),
    [],
  )
  const modalOpenRef = useRef(false)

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
      const msg = readPlayer(e, iframeRef.current)
      if (!msg) return
      if (typeof msg.info?.currentTime === 'number') heroTime = msg.info.currentTime
      const state =
        msg.event === 'onStateChange'
          ? (msg.info as number)
          : msg.event === 'infoDelivery'
            ? msg.info?.playerState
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

  // Modal aberto: pausa o fundo; ao fechar, retoma do ponto em que o modal parou.
  useEffect(() => {
    const onModal = (e: Event) => {
      const { open, time } = (e as CustomEvent<ModalEventDetail>).detail
      modalOpenRef.current = open
      if (open) {
        command('pauseVideo')
      } else if (iframeRef.current) {
        command('seekTo', [time, true])
        command('playVideo')
      }
    }
    window.addEventListener(MODAL_EVENT, onModal)
    return () => window.removeEventListener(MODAL_EVENT, onModal)
  }, [command])

  // Pausa quando o hero sai da tela.
  useEffect(() => {
    const el = boxRef.current
    if (!el || !armed) return
    const io = new IntersectionObserver(([e]) => {
      if (modalOpenRef.current) return
      command(e.isIntersecting ? 'playVideo' : 'pauseVideo')
    }, {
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
            onLoad={() => listen(iframeRef.current)}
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
          onClick={ended ? () => { heroTime = 0; setEnded(false); setArmed(true) } : toggleMute}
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
  const frameRef = useRef<HTMLIFrameElement>(null)
  const timeRef = useRef(0)
  const wasOpen = useRef(false)

  // Começa de onde o trailer de fundo estava (fixado no momento de abrir).
  const src = useMemo(() => {
    if (!open) return null
    timeRef.current = heroTime
    return ytSrc(trailerKey, { controls: '1', start: String(Math.floor(heroTime)) })
  }, [open, trailerKey])

  useEffect(() => {
    if (open === wasOpen.current) return
    wasOpen.current = open
    window.dispatchEvent(
      new CustomEvent<ModalEventDetail>(MODAL_EVENT, { detail: { open, time: timeRef.current } }),
    )
  }, [open])

  useEffect(() => {
    if (!open) return
    const onMessage = (e: MessageEvent) => {
      const msg = readPlayer(e, frameRef.current)
      if (typeof msg?.info?.currentTime === 'number') timeRef.current = msg.info.currentTime
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [open])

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
            {src && (
              <iframe
                ref={frameRef}
                onLoad={() => listen(frameRef.current)}
                src={src}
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
