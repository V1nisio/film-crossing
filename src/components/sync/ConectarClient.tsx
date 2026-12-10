'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { ArrowRight, Info } from 'lucide-react'
import { useApp } from '@/components/AppProvider'
import { buttonClasses, ButtonLink, ErrorBox, HeartSpinner } from '@/components/ui'
import { couple, useCoupleState } from '@/lib/client/couple'
import { useApi } from '@/lib/client/useApi'
import { formatRoomCode, isRoomCode, normalizeRoomCode } from '@/lib/sync/code'
import { countMovies } from '@/lib/sync/ops'
import type { CoupleDoc, Who } from '@/lib/sync/types'
import { PersonAvatar, WhoPicker } from './People'
import { CodeForm } from './SyncCard'

/** Página do convite: o outro celular abre o link, diz quem é e entra na sala. */
export function ConectarClient() {
  const sp = useSearchParams()
  const router = useRouter()
  const { sync } = useApp()
  const state = useCoupleState()
  const raw = sp.get('codigo') ?? ''
  const code = normalizeRoomCode(raw)
  const valid = isRoomCode(code)
  const { data, error, loading, reload } = useApi<{ v: number; doc: CoupleDoc }>(valid && sync ? `/api/sala/${code}` : null)
  const [picked, setPicked] = useState<Who | null>(null)
  const [busy, setBusy] = useState(false)
  const [joinError, setJoinError] = useState<string | null>(null)

  if (!sync) {
    return (
      <div className="glass mx-auto max-w-xl rounded-3xl p-6 text-sm text-muted">
        <p className="font-semibold text-gold">A sincronização ao vivo ainda não foi ligada neste site.</p>
        <p className="mt-2">
          Quem cuida do site precisa conectar o banco gratuito (Upstash) na Vercel — o passo a passo está em{' '}
          <Link href="/ajustes#sala" className="text-rose-soft underline-offset-2 hover:underline">
            Ajustes
          </Link>
          .
        </p>
      </div>
    )
  }

  if (!valid) {
    return (
      <div className="glass mx-auto max-w-xl space-y-4 rounded-3xl p-6">
        <p className="text-sm text-muted">
          {raw ? 'Esse código não parece certo. ' : ''}Digitem o código da sala (12 letras e números, como{' '}
          <code className="font-mono text-ink">abcd-efgh-jkmn</code>):
        </p>
        <CodeForm />
        <p className="text-xs text-subtle">
          Ainda não têm uma sala?{' '}
          <Link href="/lista" className="text-rose-soft underline-offset-2 hover:underline">
            Criem em Nossa lista
          </Link>
          .
        </p>
      </div>
    )
  }

  if (state.ready && state.room?.code === code) {
    return (
      <div className="glass mx-auto flex max-w-xl flex-col items-center gap-4 rounded-3xl p-8 text-center">
        <span className="text-5xl" aria-hidden="true">
          💞
        </span>
        <h2 className="font-display text-3xl">Este celular já está na sala</h2>
        <ButtonLink href="/lista">
          Ver nossa lista <ArrowRight className="h-4 w-4" />
        </ButtonLink>
      </div>
    )
  }

  if (loading || !state.ready) return <HeartSpinner label="Abrindo a sala…" />
  if (error || !data) return <ErrorBox message={error ?? 'Não achamos essa sala.'} onRetry={reload} />

  const { doc } = data
  const names = doc.names
  const joinedA = Boolean(doc.joined.a)
  const joinedB = Boolean(doc.joined.b)
  const suggested: Who | null = joinedA && !joinedB ? 'b' : joinedB && !joinedA ? 'a' : null
  const who = picked ?? suggested
  const localCount = countMovies(state.doc)
  const inviter = joinedA && !joinedB ? names.a : joinedB && !joinedA ? names.b : null

  async function join() {
    if (!who) return
    setBusy(true)
    setJoinError(null)
    try {
      await couple.joinRoom(code, who)
      router.push('/lista')
    } catch (err) {
      setJoinError(err instanceof Error ? err.message : 'Não deu para entrar na sala.')
      setBusy(false)
    }
  }

  return (
    <div className="glass-strong relative mx-auto max-w-xl overflow-hidden rounded-[2rem] p-6 sm:p-8">
      <div className="absolute -left-16 -top-16 h-48 w-48 rounded-full bg-side-a/20 blur-3xl" aria-hidden="true" />
      <div className="absolute -bottom-16 -right-16 h-48 w-48 rounded-full bg-side-b/20 blur-3xl" aria-hidden="true" />
      <div className="relative space-y-6">
        <div className="flex items-center gap-4">
          <div className="flex -space-x-3">
            <PersonAvatar who="a" name={names.a} active={joinedA} size="md" className="ring-2 ring-wine-900" />
            <PersonAvatar who="b" name={names.b} active={joinedB} size="md" className="ring-2 ring-wine-900" />
          </div>
          <div>
            <p className="text-xs font-semibold text-gold">
              <span className="uppercase tracking-[0.2em]">Sala</span> <span className="font-mono tracking-wider">{formatRoomCode(code)}</span>
            </p>
            <h2 className="font-display text-2xl leading-tight sm:text-3xl">
              {inviter ? `${inviter} chamou pra sala de vocês 💞` : `Sala de ${names.a} e ${names.b} 💞`}
            </h2>
          </div>
        </div>

        <p className="text-sm text-muted">
          {countMovies(doc) > 0
            ? `${countMovies(doc)} ${countMovies(doc) === 1 ? 'filme' : 'filmes'} em ${doc.lists.length} ${doc.lists.length === 1 ? 'lista' : 'listas'}. `
            : 'A sala ainda está vazia. '}
          Depois de entrar, tudo que um adiciona aparece no celular do outro em segundos.
        </p>

        <div>
          <p className="mb-2 text-sm font-semibold">Quem é você?</p>
          <WhoPicker names={names} value={who} onChange={setPicked} disabledWho={joinedA && joinedB ? null : joinedA ? 'a' : joinedB ? 'b' : null} />
        </div>

        {localCount > 0 && (
          <p className="flex gap-2 rounded-2xl bg-white/5 px-3 py-2.5 text-xs text-muted">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-rose-soft" />
            Os {localCount} {localCount === 1 ? 'filme salvo' : 'filmes salvos'} neste celular entram junto, sem duplicar.
          </p>
        )}
        {state.room && state.room.code !== code && (
          <p className="text-xs text-gold">Este celular está em outra sala — entrar nesta troca a conexão.</p>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={join} disabled={!who || busy} className={buttonClasses('love', 'lg')}>
            {busy ? 'Entrando…' : 'Entrar na sala'} <ArrowRight className="h-5 w-5" />
          </button>
          <Link href="/" className={buttonClasses('ghost', 'md')}>
            Agora não
          </Link>
        </div>
        {joinError && <p className="text-sm text-rose-soft">{joinError}</p>}
      </div>
    </div>
  )
}
