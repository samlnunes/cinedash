import { useState, type FormEvent } from 'react'
import { t, uiLocale } from '@/shared/i18n'
import { ExternalLink, KeyRound, Server } from 'lucide-react'
import { Button } from '@/shared/ui/button'
import { useChangeMyServerPassword, useMyServerAccount } from '../hooks/use-server-account'
import { PasswordInput } from './password-input'

/** Perfil: a conta da pessoa no Jellyfin, com troca de senha sem depender do admin. */
export function ServerAccountSection() {
  const { data, isLoading, isError } = useMyServerAccount()
  const change = useChangeMyServerPassword()
  const [editing, setEditing] = useState(false)
  const [password, setPassword] = useState('')
  const [done, setDone] = useState(false)

  const account = data?.account
  const host = data?.server_url?.replace(/^https?:\/\//, '')

  const submit = (e: FormEvent) => {
    e.preventDefault()
    change.mutate(password, {
      onSuccess: () => {
        setEditing(false)
        setPassword('')
        setDone(true)
      },
    })
  }

  return (
    <section className="mt-10 min-w-0">
      <h2 className="mb-3 text-xl font-semibold tracking-tight">{t('Conta no servidor')}</h2>

      {isLoading ? (
        <div className="flex flex-wrap gap-x-10 gap-y-3" aria-hidden>
          {[20, 36, 24].map((w, i) => (
            <div key={i} className="space-y-2 py-0.5">
              <div className="h-3 w-14 animate-pulse rounded bg-muted/70" />
              <div className="h-5 animate-pulse rounded bg-muted" style={{ width: `${w * 0.25}rem` }} />
            </div>
          ))}
        </div>
      ) : isError ? (
        <p className="text-sm text-muted-foreground">{t('Não foi possível carregar sua conta do servidor.')}</p>
      ) : !account ? (
        <p className="max-w-xl text-sm text-muted-foreground">
          {t('Sua conta do CineDash ainda não está ligada a um usuário do servidor. Peça para o admin ligar.')}
        </p>
      ) : (
        <div className="max-w-2xl rounded-xl border bg-card/40">
          <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:gap-5 sm:p-5">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-muted">
              <Server className="size-5 text-muted-foreground" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{account.name}</p>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
                {host && (
                  <a
                    href={data?.server_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-w-0 items-center gap-1 text-foreground underline-offset-4 hover:underline"
                  >
                    <span className="truncate">{host}</span>
                    <ExternalLink className="size-3.5 shrink-0 text-muted-foreground" />
                  </a>
                )}
                {host && account.last_login && <span aria-hidden>·</span>}
                {account.last_login && (
                  <span>
                    {t('Último acesso')}{' '}
                    {new Date(account.last_login).toLocaleDateString(uiLocale(), { day: 'numeric', month: 'short' })}
                  </span>
                )}
              </p>
            </div>
            {!editing && (
              <Button variant="outline" size="sm" className="w-fit shrink-0" onClick={() => { setEditing(true); setDone(false) }}>
                <KeyRound className="size-4" />
                {t('Trocar senha')}
              </Button>
            )}
          </div>

          {account.disabled && (
            <p className="border-t px-4 py-3 text-sm text-amber-400 sm:px-5">{t('Sua conta está desativada no servidor. Fale com o admin.')}</p>
          )}

          {editing && (
            <form onSubmit={submit} className="flex flex-wrap items-start gap-2 border-t p-4 sm:px-5">
              <PasswordInput value={password} onChange={setPassword} autoFocus className="w-full sm:w-64" />
              <Button type="submit" disabled={password.length < 6 || change.isPending}>
                {change.isPending ? t('Salvando…') : t('Salvar senha')}
              </Button>
              <Button type="button" variant="ghost" onClick={() => { setEditing(false); setPassword(''); change.reset() }}>
                {t('Cancelar')}
              </Button>
              <p className="w-full text-sm text-muted-foreground">
                {change.isError ? <span className="text-destructive">{change.error.message}</span> : t('Mínimo de 6 caracteres.')}
              </p>
            </form>
          )}

          {done && !editing && (
            <p className="border-t px-4 py-3 text-sm text-emerald-400 sm:px-5">{t('Senha trocada. Use a nova para entrar no Jellyfin.')}</p>
          )}
        </div>
      )}
    </section>
  )
}
