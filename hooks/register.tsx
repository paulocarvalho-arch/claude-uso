import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, SessionUsage } from 'claude-code'

import type { Limite, Snapshot } from '../types'

const snap = atom({ plugin: 'painel-de-uso', key: 'snap' } as const, null, { shape: 'snap-1' })

const NOMES: Record<string, string> = {
  five_hour: 'Sessão (5 h)',
  seven_day: 'Semana (7 dias)',
  spend_limit: 'Limite de gasto',
}

function quando(iso?: string, agora = Date.now()): string {
  if (!iso) return ''
  const ms = new Date(iso).getTime() - agora
  if (!(ms > 0)) return 'renova agora'
  const h = Math.floor(ms / 3_600_000)
  const m = Math.floor((ms % 3_600_000) / 60_000)
  const d = Math.floor(h / 24)
  const resto = d > 0 ? `${d}d ${h % 24}h` : h > 0 ? `${h}h ${m}min` : `${m}min`
  return `renova em ${resto}`
}

function curto(iso?: string, agora = Date.now()): string {
  if (!iso) return ''
  const ms = new Date(iso).getTime() - agora
  if (!(ms > 0)) return 'agora'
  const h = Math.floor(ms / 3_600_000)
  const m = Math.floor((ms % 3_600_000) / 60_000)
  return h >= 24 ? `${Math.floor(h / 24)}d${h % 24}h` : h > 0 ? `${h}h${String(m).padStart(2, '0')}` : `${m}min`
}

function resumo(s: Snapshot, detalhado: boolean): string {
  const linhas = s.limites.map(l => {
    const nome = NOMES[l.kind] ?? l.kind
    const r = quando(l.resetsAt, s.atualizadoEm)
    return detalhado ? `${nome}: ${l.percentUsed.toFixed(0)}% usado${r ? ` (${r})` : ''}` : `${l.kind === 'five_hour' ? '5h' : l.kind === 'seven_day' ? '7d' : nome} ${Math.round(l.percentUsed)}%${r ? ` · ${r.replace('renova em ', '↻')}` : ''}`
  })
  if (s.contextoPct !== undefined)
    linhas.push(detalhado ? `Contexto desta conversa: ${s.contextoPct}% (${(s.contextoTokens ?? 0).toLocaleString('pt-BR')} de ${s.janela.toLocaleString('pt-BR')} tokens)` : `ctx ${s.contextoPct}%`)
  if (detalhado && s.custoUsd !== undefined)
    linhas.push(`Custo equivalente na API (estimativa, não cobrado no plano): US$ ${s.custoUsd.toFixed(2)}`)
  if (linhas.length === 0) return detalhado ? 'Ainda sem leitura de limites: aparece depois da próxima resposta do Claude.' : ''
  return linhas.join(detalhado ? '\n' : '  |  ')
}

async function guardar($: EngineInterface, u: Pick<SessionUsage, 'rateLimits' | 'context' | 'cost'>) {
  const s: Snapshot = {
    limites: u.rateLimits.map(l => ({ kind: l.kind, percentUsed: l.percentUsed, resetsAt: l.resetsAt })),
    contextoPct: u.context.percent,
    contextoTokens: u.context.tokens,
    janela: u.context.window,
    custoUsd: u.cost?.usd,
    atualizadoEm: await $.clock.now(),
  }
  await update($, snap, () => s)
}


export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'uso', description: 'Mostra o uso do Claude em detalhe' })
    await guardar($, await $.session.usage())
    return next(e)
  })

  on('command.run', { command: 'uso' }, async $ => {
    await guardar($, await $.session.usage())
    const s = await read($, snap)
    return { text: s ? resumo(s, true) : 'Ainda sem dados de uso.' }
  })

  // Garantia extra: relê os números ao fim de cada resposta, mesmo onde
  // session.measure não chega (ex.: sessões abertas pelo celular).
  on('turn.complete', async ($, e, next) => {
    const r = await next(e)
    await guardar($, await $.session.usage())
    return r
  })

  on('session.measure', async ($, e, next) => {
    await guardar($, e)
    for (const l of e.rateLimits) {
      if (l.percentUsed >= 90 && e.changed.includes('rateLimits'))
        $.ui.toast(`${NOMES[l.kind] ?? l.kind}: ${Math.round(l.percentUsed)}% usado`)
    }
    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const s = await read($, snap)
    if (!s || e.props.hasSurvey) return next(e)

    type Item = { rotulo: string; pct: number; extra: string }
    const itens: Item[] = s.limites.map(l => ({
      rotulo: l.kind === 'five_hour' ? '5h' : l.kind === 'seven_day' ? '7d' : 'gasto',
      pct: l.percentUsed,
      extra: curto(l.resetsAt, s.atualizadoEm),
    }))
    if (s.contextoPct !== undefined) itens.push({ rotulo: 'ctx', pct: s.contextoPct, extra: '' })
    if (itens.length === 0) return next(e)

    const { Box, Text } = $.ui.resolve(e)
    // Sempre numa linha: o que sobra depois dos textos vai para as barras.
    const textos = itens.reduce((n, it) => n + it.rotulo.length + 6 + (it.extra ? it.extra.length + 2 : 0) + 3, 0)
    const barra = Math.max(4, Math.min(16, Math.floor((e.props.bodyColumns - textos) / itens.length)))

    return (
      <Box flexDirection="row" flexWrap="nowrap">
        {itens.map((it, i) => {
          const cor = it.pct >= 90 ? 'red' : it.pct >= 70 ? 'yellow' : 'green'
          const cheio = Math.max(it.pct > 0 ? 1 : 0, Math.round((Math.min(it.pct, 100) / 100) * barra))
          return (
            <Text size="footnote" wrap="truncate">
              {i > 0 ? '   ' : ''}
              <Text bold>{it.rotulo} </Text>
              <Text color={cor}>{'━'.repeat(cheio)}</Text>
              <Text color="gray">{'━'.repeat(barra - cheio)}</Text>
              <Text color={it.pct >= 90 ? 'red' : undefined}> {it.pct.toFixed(0)}%</Text>
              {it.extra !== '' && <Text dimColor> ↻{it.extra}</Text>}
            </Text>
          )
        })}
      </Box>
    )
  })
}
