import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { t } from '@/shared/i18n'

/** Campo de senha com botão de mostrar/ocultar. */
export function PasswordInput({
  value,
  onChange,
  placeholder,
  autoFocus,
  className = '',
}: {
  value: string
  onChange: (v: string) => void
  placeholder?: string
  autoFocus?: boolean
  className?: string
}) {
  const [show, setShow] = useState(false)
  return (
    <div className={`relative ${className}`}>
      <input
        type={show ? 'text' : 'password'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder ?? t('Nova senha')}
        autoFocus={autoFocus}
        autoComplete="new-password"
        minLength={6}
        className="h-10 w-full rounded-md border bg-transparent pl-3 pr-10 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-foreground/40"
      />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        aria-label={show ? t('Ocultar senha') : t('Mostrar senha')}
        className="absolute right-1 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded text-muted-foreground hover:text-foreground"
      >
        {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  )
}
