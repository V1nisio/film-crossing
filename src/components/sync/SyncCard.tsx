'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState, type FormEvent } from 'react'
import { Copy, KeyRound, Link2, LogOut, QrCode as QrIcon, RefreshCw, Share2, Trash2, Wifi, WifiOff } from 'lucide-react'
import { useApp } from '@/components/AppProvider'
import { buttonClasses } from '@/components/ui'
import { couple, useCoupleState, type CoupleState } from '@/lib/client/couple'
import { formatRoomCode, isRoomCode, normalizeRoomCode } from '@/lib/sync/code'
import { otherOf, type Who } from '@/lib/sync/types'
import { cn, timeAgo } from '@/lib/utils'
import { PersonAvatar, WhoPicker } from './People'
import { QrCode } from './QrCode'

/** Re-renderiza de tempos em tempos (para o "atualizado há 5 s"). */
function useNow(ms: number) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), ms)
    return () => window.clearInterval(t)
  }, [ms])
  return now
}

export function inviteUrl(code: string) {
  return `${window.location.origin}/conectar?codigo=${formatRoomCode(code)}`
}

/** Bolinha + texto do estado da conexão. */
export function SyncStatusLine({ state, className }: { state: CoupleState; className?: string }) {
  const now = useNow(5000)
  const { status, lastSync, pending, error } = state
  const live = status === 'ao-vivo'
  return (
    <p className={cn('flex flex-wrap items-center gap-x-2 gap-y-1 text-xs', className)} role="status">
      <span className="relative flex h-2.5 w-2.5">
        {live && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-mint opacity-60" />}
        <span
          className={cn(
            'relative inline-flex h-2.5 w-2.5 rounded-full',
            live ? 'bg-mint' : status === 'offline' ? 'bg-gold' : status === 'erro' ? 'bg-rose-brand' : 'bg-subtle',
          )}
        />
      </span>
      <span className={cn('font-semibold', live ? 'text-mint' : status === 'erro' ? 'text-rose-soft' : 'text-muted')}>
        {live ? 'Ao vivo' : status === 'conectando' ? 'Conectando…' : status === 'offline' ? 'Sem internet' : status === 'erro' ? 'Falha na conexão' : 'Só neste aparelho'}
      </span>
      {lastSync && live && <span className="text-subtle">· atualizado {timeAgo(lastSync, now)}</span>}
      {pending > 0 && <span className="text-subtle">· enviando {pending}…</span>}
      {status === 'offline' && <span className="text-subtle">· as mudanças vão quando a internet voltar</span>}
      {status === 'erro' && error && <span className="text-subtle">· {error}</span>}
    </p>
  )
}

/** Convite: link para o outro celular (compartilhar, WhatsApp, copiar) + código. */
function InvitePanel({ code, inviter, partner }: { code: string; inviter: string; partner: string }) {
  const [msg, setMsg] = useState<string | null>(null)
  const [showQr, setShowQr] = useState(true)
  const url = inviteUrl(code)
  const text = `${inviter} te chamou pra sala de filmes de vocês 💞 Abre o link e escolhe “Sou ${partner}”:`

  async function share() {
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Nossa sala de filmes 💞', text, url })
        return
      }
      await navigator.clipboard.writeText(url)
      setMsg('Link copiado! Mandem pelo WhatsApp. 💌')
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      setMsg(`Copiem este link: ${url}`)
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setMsg('Link copiado! 💌')
    } catch {
      setMsg(`Copiem este link: ${url}`)
    }
  }

  return (
    <div className="rounded-2xl border border-gold/30 bg-gold/[0.07] p-4">
      <p className="text-sm">
        Agora mandem o convite para o celular de <strong className="text-side-b">{partner}</strong>:
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={share} className={buttonClasses('gold', 'sm')}>
          <Share2 className="h-4 w-4" /> Enviar convite
        </button>
        <a
          href={`https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}`}
          target="_blank"
          rel="noreferrer"
          className={buttonClasses('glass', 'sm')}
        >
          WhatsApp
        </a>
        <button type="button" onClick={copy} className={buttonClasses('ghost', 'sm')}>
          <Copy className="h-4 w-4" /> Copiar link
        </button>
        <button type="button" onClick={() => setShowQr((v) => !v)} aria-expanded={showQr} className={buttonClasses('ghost', 'sm')}>
          <QrIcon className="h-4 w-4" /> {showQr ? 'Esconder QR code' : 'QR code'}
        </button>
      </div>
      {showQr && (
        <div className="mt-4 flex flex-col items-center gap-3 sm:flex-row sm:items-center">
          <QrCode value={url} label={`QR code do convite da sala para ${partner}`} className="h-44 w-44 shrink-0 rounded-2xl bg-white p-2 shadow-lg" />
          <p className="text-center text-sm text-muted sm:text-left">
            Estão juntinhos? <strong className="text-ink">{partner}</strong>, aponta a câmera do seu celular para este código e toca no link que aparecer. 📷💞
          </p>
        </div>
      )}
      <p className="mt-3 text-xs text-subtle">
        Ou digitem o código em <em>Nossa lista → Tenho um código</em>:{' '}
        <code className="rounded-md bg-white/10 px-1.5 py-0.5 font-mono text-sm tracking-wider text-ink">{formatRoomCode(code)}</code>
      </p>
      {msg && (
        <p className="mt-2 break-all text-xs text-mint" role="status">
          {msg}
        </p>
      )}
    </div>
  )
}

export function CodeForm({ onCancel }: { onCancel?: () => void }) {
  const router = useRouter()
  const [code, setCode] = useState('')
  const valid = isRoomCode(normalizeRoomCode(code))
  function submit(e: FormEvent) {
    e.preventDefault()
    if (valid) router.push(`/conectar?codigo=${formatRoomCode(normalizeRoomCode(code))}`)
  }
  return (
    <form onSubmit={submit} className="flex flex-wrap items-center gap-2">
      <label className="sr-only" htmlFor="codigo-sala">
        Código da sala
      </label>
      <input
        id="codigo-sala"
        value={code}
        onChange={(e) => setCode(e.target.value)}
        placeholder="abcd-efgh-jkmn"
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        className="h-10 w-44 rounded-full border border-white/12 bg-white/[0.06] px-4 font-mono text-sm tracking-wider outline-none focus:border-rose-soft/60"
      />
      <button type="submit" disabled={!valid} className={buttonClasses('love', 'sm')}>
        Entrar
      </button>
      {onCancel && (
        <button type="button" onClick={onCancel} className={buttonClasses('ghost', 'sm')}>
          Cancelar
        </button>
      )}
    </form>
  )
}

/**
 * Cartão da sala do casal.
 * - compact: faixa no topo de "Nossa lista"
 * - full: seção em Ajustes (com desconectar/apagar e o passo a passo do banco)
 */
export function SyncCard({ variant = 'compact' }: { variant?: 'compact' | 'full' }) {
  const { sync } = useApp()
  const state = useCoupleState()
  const { doc, me, room, ready } = state
  const [picked, setPicked] = useState<Who | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [codeOpen, setCodeOpen] = useState(false)
  const [open, setOpen] = useState(variant === 'full')

  if (!ready) return <div className="skeleton h-24 rounded-3xl" />

  const names = doc.names

  /* --------------------------- Conectados --------------------------- */
  if (room) {
    const self = me ?? 'a'
    const partner = otherOf(self)
    const partnerIn = Boolean(doc.joined[partner])
    return (
      <section className={variant === 'full' ? 'space-y-4' : 'glass rounded-3xl p-4 sm:p-5'}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex -space-x-2">
              <PersonAvatar who="a" name={names.a} active={Boolean(doc.joined.a)} size="md" className="ring-2 ring-wine-900" />
              <PersonAvatar who="b" name={names.b} active={Boolean(doc.joined.b)} size="md" className="ring-2 ring-wine-900" />
            </div>
            <div className="min-w-0">
              <p className="truncate font-semibold">
                {partnerIn ? (
                  <>
                    Conectados: {names.a} e {names.b} 💞
                  </>
                ) : (
                  <>Esperando {names[partner]} entrar…</>
                )}
              </p>
              <SyncStatusLine state={state} />
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => couple.syncNow()}
              className="grid h-9 w-9 place-items-center rounded-full text-subtle hover:bg-white/5 hover:text-ink"
              aria-label="Atualizar agora"
              title="Atualizar agora"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
            {partnerIn && variant === 'compact' && (
              <button type="button" onClick={() => setOpen((v) => !v)} className={buttonClasses('ghost', 'sm')}>
                <Link2 className="h-4 w-4" /> Convite
              </button>
            )}
          </div>
        </div>

        {(!partnerIn || open) && (
          <div className={cn(variant === 'compact' && 'mt-4')}>
            <InvitePanel code={room.code} inviter={names[self]} partner={names[partner]} />
          </div>
        )}

        {variant === 'full' && (
          <div className="space-y-3 border-t border-white/10 pt-4 text-sm text-muted">
            <p>
              Este celular é de <strong className={self === 'a' ? 'text-side-a' : 'text-side-b'}>{names[self]}</strong> · sala{' '}
              <code className="font-mono text-ink">{formatRoomCode(room.code)}</code>
              {sync === 'memoria' && <span className="text-gold"> · modo de teste (a sala vive só neste computador)</span>}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  if (window.confirm('Desconectar este celular? As listas continuam salvas aqui, mas param de sincronizar.')) couple.disconnect()
                }}
                className={buttonClasses('outline', 'sm')}
              >
                <LogOut className="h-4 w-4" /> Desconectar este celular
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  if (!window.confirm('Apagar a sala do servidor? Os dois celulares desconectam (cada um fica com a sua cópia).')) return
                  setBusy(true)
                  try {
                    await couple.deleteRoom()
                  } catch (err) {
                    setError(err instanceof Error ? err.message : 'Não deu para apagar.')
                  } finally {
                    setBusy(false)
                  }
                }}
                className={buttonClasses('ghost', 'sm', 'text-rose-soft')}
              >
                <Trash2 className="h-4 w-4" /> Apagar a sala
              </button>
            </div>
            {error && <p className="text-rose-soft">{error}</p>}
          </div>
        )}
      </section>
    )
  }

  /* ---------------------- Sem banco no servidor ---------------------- */
  if (!sync) {
    if (variant === 'compact') return null
    return (
      <section className="space-y-3 text-sm text-muted">
        <p className="flex items-center gap-2 font-semibold text-gold">
          <WifiOff className="h-4 w-4" /> A sincronização ao vivo ainda não foi ligada neste site
        </p>
        <p>
          Para os dois celulares verem a mesma lista ao vivo, o site precisa de um banco gratuito (Upstash Redis). Leva 2
          minutos:
        </p>
        <ol className="list-decimal space-y-1.5 pl-5 marker:text-rose-soft">
          <li>
            Na Vercel, abram o projeto → aba <strong className="text-ink">Storage</strong> →{' '}
            <strong className="text-ink">Create Database</strong> → <strong className="text-ink">Upstash for Redis</strong> → plano{' '}
            <strong className="text-ink">Free</strong>.
          </li>
          <li>Conectem o banco ao projeto (a Vercel cria as variáveis KV_REST_API_URL e KV_REST_API_TOKEN sozinha).</li>
          <li>
            Façam um novo deploy (<em>Deployments → … → Redeploy</em>). Pronto: aparece o botão “Conectar os dois celulares”.
          </li>
        </ol>
        <p className="text-xs text-subtle">Enquanto isso, dá pra mandar a lista por link em Nossa lista.</p>
      </section>
    )
  }

  /* ---------------------------- Só local ---------------------------- */
  const who = picked ?? me

  async function create() {
    if (!who) return
    setBusy(true)
    setError(null)
    try {
      await couple.createRoom(who)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não deu para criar a sala.')
    } finally {
      setBusy(false)
    }
  }

  const full = variant === 'full'

  return (
    <section className={full ? '' : 'glass relative overflow-hidden rounded-3xl p-5 sm:p-6'}>
      {!full && <div className="absolute -right-12 -top-12 h-40 w-40 rounded-full bg-side-b/15 blur-3xl" aria-hidden="true" />}
      {!full && (
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-xl">
            <h2 className="flex items-center gap-2 font-display text-2xl">
              <Wifi className="h-5 w-5 text-mint" /> Conectem os dois celulares
            </h2>
            <p className="mt-1 text-sm text-muted">
              As listas ficam iguais nos dois e se atualizam sozinhas: o que {names.a} adiciona aparece no celular de{' '}
              {names.b} em segundos (e vice-versa).
            </p>
          </div>
          {!open && (
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setOpen(true)} className={buttonClasses('love', 'sm')}>
                Conectar
              </button>
              <button type="button" onClick={() => setCodeOpen((v) => !v)} className={buttonClasses('glass', 'sm')}>
                <KeyRound className="h-4 w-4" /> Tenho um código
              </button>
            </div>
          )}
        </div>
      )}

      {codeOpen && !open && (
        <div className="relative mt-4">
          <CodeForm onCancel={() => setCodeOpen(false)} />
        </div>
      )}

      {open && (
        <div className={cn('relative space-y-4', !full && 'mt-5')}>
          <div>
            <p className="mb-2 text-sm font-semibold">Quem está com este celular?</p>
            <WhoPicker names={names} value={who} onChange={setPicked} />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={create} disabled={!who || busy} className={buttonClasses('love', 'md')}>
              {busy ? 'Criando…' : 'Criar a sala de vocês 💞'}
            </button>
            <button type="button" onClick={() => setCodeOpen((v) => !v)} className={buttonClasses('ghost', 'md')}>
              <KeyRound className="h-4 w-4" /> Já tenho um código
            </button>
            {variant === 'compact' && (
              <button type="button" onClick={() => setOpen(false)} className={buttonClasses('ghost', 'md')}>
                Agora não
              </button>
            )}
          </div>
          {codeOpen && <CodeForm />}
          <p className="text-xs text-subtle">
            O que já está salvo neste celular vai junto. Depois é só mandar o convite para o outro celular.
            {sync === 'memoria' && ' (Modo de teste: a sala vive só neste computador enquanto o npm run dev estiver ligado.)'}
          </p>
          {error && <p className="text-sm text-rose-soft">{error}</p>}
        </div>
      )}
    </section>
  )
}
