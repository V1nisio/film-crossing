'use client'

import { Database, Heart, SlidersHorizontal, Trash2, Tv, Users } from 'lucide-react'
import type { ReactNode } from 'react'
import { useApp } from '@/components/AppProvider'
import { StreamingPicker } from '@/components/StreamingPicker'
import { Toggle } from '@/components/Toggle'
import { buttonClasses } from '@/components/ui'
import { clearAllLocalData, useCouple, usePrefs, useStreamings } from '@/lib/client/stores'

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

export function AjustesClient() {
  const { mode, region } = useApp()
  const { ids, toggle, set } = useStreamings()
  const { names, update } = useCouple()
  const { prefs, update: updatePrefs } = usePrefs()

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Section
        icon={<Tv className="h-6 w-6 text-rose-soft" />}
        title="Nossos streamings"
        subtitle={`Marquem os serviços que vocês assinam (${region}). Eles ganham destaque e viram o filtro “Só nos nossos streamings”.`}
      >
        <StreamingPicker selected={ids} onToggle={toggle} initialCount={16} />
        {ids.length > 0 && (
          <button type="button" onClick={() => set([])} className="mt-4 text-xs text-subtle hover:text-rose-soft">
            Desmarcar todos
          </button>
        )}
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

      <Section icon={<Users className="h-6 w-6 text-rose-soft" />} title="O casal" subtitle="Nomes usados no Modo Match.">
        <div className="grid gap-3 sm:grid-cols-2">
          {(['a', 'b'] as const).map((k) => (
            <label key={k} className="block">
              <span className={k === 'a' ? 'text-xs font-semibold text-side-a' : 'text-xs font-semibold text-side-b'}>
                {k === 'a' ? 'Pessoa 1' : 'Pessoa 2'}
              </span>
              <input
                value={names[k]}
                maxLength={20}
                onChange={(e) => update({ [k]: e.target.value })}
                className="mt-1.5 h-11 w-full rounded-full border border-white/12 bg-white/[0.06] px-4 text-sm outline-none focus:border-rose-soft/60"
              />
            </label>
          ))}
        </div>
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
            </a>
            .
          </li>
          <li>
            Em <em>Configurações → API</em>, peçam uma chave (uso pessoal/não comercial) e copiem o{' '}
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
          Lista, notas, streamings e nomes ficam salvos <strong className="text-ink">só neste navegador</strong> (não há login).
          Para levar a lista para o outro celular, usem “Enviar lista pro amor” na página <em>Nossa lista</em>.
        </p>
        <button
          type="button"
          onClick={() => {
            if (window.confirm('Apagar lista, notas, streamings e nomes deste aparelho?')) clearAllLocalData()
          }}
          className={buttonClasses('outline', 'sm', 'mt-4 text-rose-soft')}
        >
          <Trash2 className="h-4 w-4" /> Apagar todos os dados deste aparelho
        </button>
      </Section>
    </div>
  )
}
