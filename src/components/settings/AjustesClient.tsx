'use client'

import { useState, type ReactNode } from 'react'
import { Database, Heart, SlidersHorizontal, Smartphone, Trash2, Tv, Users, Wifi } from 'lucide-react'
import { useApp } from '@/components/AppProvider'
import { StreamingPicker } from '@/components/StreamingPicker'
import { PersonAvatar, WhoPicker } from '@/components/sync/People'
import { SyncCard } from '@/components/sync/SyncCard'
import { Toggle } from '@/components/Toggle'
import { buttonClasses } from '@/components/ui'
import { couple, useCoupleState } from '@/lib/client/couple'
import { clearAllLocalData, DEFAULT_STREAMINGS, usePrefs, useStreamings } from '@/lib/client/stores'
import type { Who } from '@/lib/sync/types'
import { cn } from '@/lib/utils'

function Section({ id, icon, title, subtitle, children }: { id?: string; icon: ReactNode; title: string; subtitle?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} className="glass scroll-mt-24 rounded-3xl p-5 sm:p-6">
      <h2 className="flex items-center gap-2 font-display text-2xl">
        {icon} {title}
      </h2>
      {subtitle && <p className="mt-1 text-sm text-subtle">{subtitle}</p>}
      <div className="mt-5">{children}</div>
    </section>
  )
}

/** Campo de nome que só salva ao sair (na sala sincronizada vira uma mudança só). */
function NameField({ who, value }: { who: Who; value: string }) {
  const [draft, setDraft] = useState<string | null>(null)
  return (
    <label className="block">
      <span className={cn('flex items-center gap-2 text-xs font-semibold', who === 'a' ? 'text-side-a' : 'text-side-b')}>
        <PersonAvatar who={who} name={draft ?? value} size="xs" /> {who === 'a' ? 'Pessoa 1' : 'Pessoa 2'}
      </span>
      <input
        value={draft ?? value}
        maxLength={24}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => {
          if (draft !== null && draft.trim()) couple.setNames({ [who]: draft.trim() })
          setDraft(null)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
        }}
        className="mt-1.5 h-11 w-full rounded-full border border-white/12 bg-white/[0.06] px-4 text-sm outline-none focus:border-rose-soft/60"
      />
    </label>
  )
}

export function AjustesClient() {
  const { mode, region } = useApp()
  const { ids, toggle, set } = useStreamings()
  const { prefs, update: updatePrefs } = usePrefs()
  const { doc, me, room } = useCoupleState()
  const names = doc.names
  const sameAsDefault = ids.length === DEFAULT_STREAMINGS.length && DEFAULT_STREAMINGS.every((id) => ids.includes(id))

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Section
        icon={<Tv className="h-6 w-6 text-rose-soft" />}
        title="Nossos streamings"
        subtitle={`Marquem os serviços que vocês assinam (${region}). Eles ganham destaque e viram o filtro “Só nos nossos streamings”.`}
      >
        <StreamingPicker selected={ids} onToggle={toggle} initialCount={16} />
        <div className="mt-4 flex flex-wrap gap-4 text-xs">
          {ids.length > 0 && (
            <button type="button" onClick={() => set([])} className="text-subtle hover:text-rose-soft">
              Desmarcar todos
            </button>
          )}
          {!sameAsDefault && (
            <button type="button" onClick={() => set(DEFAULT_STREAMINGS)} className="text-subtle hover:text-rose-soft">
              Voltar para Netflix, Disney+ e Prime Video
            </button>
          )}
        </div>
      </Section>

      <Section icon={<SlidersHorizontal className="h-6 w-6 text-rose-soft" />} title="Preferências">
        <div className="space-y-4">
          <Toggle
            checked={prefs.onlyMine}
            onChange={(v) => updatePrefs({ onlyMine: v })}
            label="Só nos nossos streamings (padrão)"
            hint="Recomendações e Explorar mostram primeiro o que dá pra ver agora. Dá pra desligar em cada tela."
          />
          <Toggle
            checked={prefs.hideSeen}
            onChange={(v) => updatePrefs({ hideSeen: v })}
            label="Esconder os que já vimos"
            hint="Filmes marcados como “Já vimos” somem das sugestões."
          />
        </div>
      </Section>

      <Section
        icon={<Users className="h-6 w-6 text-rose-soft" />}
        title="O casal"
        subtitle={room ? 'Os nomes ficam iguais nos dois celulares.' : 'Nomes usados nas listas, no Match e nas recomendações.'}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <NameField who="a" value={names.a} />
          <NameField who="b" value={names.b} />
        </div>
        <div className="mt-6">
          <p className="mb-2 flex items-center gap-2 text-sm font-semibold">
            <Smartphone className="h-4 w-4 text-rose-soft" /> Quem usa este aparelho?
          </p>
          <WhoPicker names={names} value={me} onChange={(w) => couple.setMe(w)} size="sm" />
          {!room && (
            <button
              type="button"
              onClick={() => couple.setMe(null)}
              aria-pressed={me === null}
              className={cn(
                'mt-2 w-full rounded-2xl border px-3 py-2 text-left text-sm transition',
                me === null ? 'border-gold/60 bg-gold/10 text-ink' : 'border-white/10 text-muted hover:border-white/25',
              )}
            >
              📺 Aparelho dos dois (ex.: a TV ou um celular só)
            </button>
          )}
          <p className="mt-2 text-xs text-subtle">
            Assim o coração de “quero ver” fica com o nome certo e o algoritmo aprende o gosto de cada um.
          </p>
        </div>
      </Section>

      <Section
        id="sala"
        icon={<Wifi className="h-6 w-6 text-rose-soft" />}
        title="Sala do casal (ao vivo)"
        subtitle="Os dois celulares com as mesmas listas, atualizando sozinhas."
      >
        <SyncCard variant="full" />
      </Section>

      <Section
        id="dados-reais"
        icon={<Database className="h-6 w-6 text-rose-soft" />}
        title="Dados dos filmes"
        subtitle={
          mode === 'tmdb' ? (
            <span className="text-mint">✓ Conectado ao TMDB: catálogo completo, pôsteres e streamings reais do Brasil.</span>
          ) : (
            <span className="text-gold">Modo demonstração: catálogo de exemplo, sem pôsteres e com streamings fictícios.</span>
          )
        }
      >
        <ol className="list-decimal space-y-2 pl-5 text-sm text-muted marker:text-rose-soft">
          <li>
            Criem uma conta grátis em{' '}
            <a href="https://www.themoviedb.org/signup" target="_blank" rel="noreferrer" className="text-rose-soft underline-offset-2 hover:underline">
              themoviedb.org
            </a>{' '}
            (não pede cartão; a chave é gratuita para uso pessoal).
          </li>
          <li>
            Em <em>Configurações → API</em>, peçam uma chave do tipo <strong className="text-ink">Developer</strong> e copiem o{' '}
            <strong className="text-ink">Token de leitura da API</strong> (começa com <code>eyJ</code>).
          </li>
          <li>
            No computador: criem o arquivo <code className="text-ink">.env.local</code> na pasta do projeto com{' '}
            <code className="text-ink">TMDB_ACCESS_TOKEN=seu_token</code> e reiniciem o <code>npm run dev</code>.
          </li>
          <li>
            Na Vercel: <em>Project → Settings → Environment Variables</em>, adicionem <code className="text-ink">TMDB_ACCESS_TOKEN</code> e
            façam um novo deploy.
          </li>
        </ol>
      </Section>

      <Section icon={<Heart className="h-6 w-6 text-rose-soft" />} title="Onde ficam os dados de vocês?">
        <p className="text-sm text-muted">
          {room ? (
            <>
              As listas, notas e votos ficam na <strong className="text-ink">sala de vocês no servidor</strong> e numa cópia em cada
              celular (funciona até sem internet e sincroniza quando ela volta). Streamings e preferências ficam só neste aparelho.
            </>
          ) : (
            <>
              Por enquanto, tudo fica <strong className="text-ink">só neste navegador</strong> (não há login). Conectem a sala do casal
              acima para ter as listas iguais nos dois celulares.
            </>
          )}
        </p>
        <button
          type="button"
          onClick={() => {
            if (window.confirm('Apagar listas, notas, nomes, streamings e preferências DESTE aparelho? (A sala no servidor continua.)')) clearAllLocalData()
          }}
          className={buttonClasses('outline', 'sm', 'mt-4 text-rose-soft')}
        >
          <Trash2 className="h-4 w-4" /> Apagar todos os dados deste aparelho
        </button>
      </Section>
    </div>
  )
}
