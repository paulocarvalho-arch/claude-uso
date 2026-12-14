import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, SessionUsage } from 'claude-code'

import type { Limite, Snapshot } from '../types'

const PANE = 'painel-de-uso'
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
  const cinco = s.limites.find(l => l.kind === 'five_hour')
  const sete = s.limites.find(l => l.kind === 'seven_day')
  const partes = [
    cinco && `5h ${Math.round(cinco.percentUsed)}%`,
    sete && `7d ${Math.round(sete.percentUsed)}%`,
    s.contextoPct !== undefined && `ctx ${s.contextoPct}%`,
  ].filter(Boolean)
  $.ui.status(partes.length ? partes.join(' · ') : undefined)
}


export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'uso', description: 'Abre o painel de uso do Claude' })
    void $.ui.open({ id: PANE, title: 'Uso do Claude' })
    await guardar($, await $.session.usage())
    return next(e)
  })

  on('command.run', { command: 'uso' }, async $ => {
    await guardar($, await $.session.usage())
    void $.ui.open({ id: PANE, title: 'Uso do Claude' })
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

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text } = $.ui.resolve(e)
    const s = await read($, snap)
    const largura = Math.max(10, Math.min(30, (e.viewport?.columns ?? 40) - 8))

    const barra = (pct: number) => {
      const cor = pct >= 90 ? 'red' : pct >= 70 ? 'yellow' : 'green'
      const cheio = Math.round((Math.min(pct, 100) / 100) * largura)
      return (
        <Box flexDirection="row">
          <Box width={cheio} height={1} backgroundColor={cor} />
          <Box width={largura - cheio} height={1} backgroundColor="gray" />
          <Text> {pct.toFixed(0)}%</Text>
        </Box>
      )
    }

    if (!s) return <Text dimColor>Aguardando a primeira resposta do Claude…</Text>

    return (
      <Box flexDirection="column" gap={1}>
        {s.limites.length === 0 && (
          <Text dimColor>Sem leitura de limites ainda (aparece após uma resposta, em planos Pro/Max).</Text>
        )}
        {s.limites.map(l => (
          <Box flexDirection="column">
            <Text bold>{NOMES[l.kind] ?? l.kind}</Text>
            {barra(l.percentUsed)}
            <Text dimColor>{quando(l.resetsAt, s.atualizadoEm)}</Text>
          </Box>
        ))}
        {s.contextoPct !== undefined && (
          <Box flexDirection="column">
            <Text bold>Contexto desta conversa</Text>
            {barra(s.contextoPct)}
            <Text dimColor>
              {(s.contextoTokens ?? 0).toLocaleString('pt-BR')} de {s.janela.toLocaleString('pt-BR')} tokens
            </Text>
          </Box>
        )}
        {s.custoUsd !== undefined && (
          <Text dimColor>Custo equivalente na API (estimativa): US$ {s.custoUsd.toFixed(2)}</Text>
        )}
      </Box>
    )
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const s = await read($, snap)
    if (!s || e.props.hasSurvey) return next(e)
    const texto = resumo(s, false)
    if (!texto) return next(e)
    const { Box, Text } = $.ui.resolve(e)
    const alto = s.limites.some(l => l.percentUsed >= 90)
    return (
      <Box>
        <Text color={alto ? 'red' : undefined} dimColor={!alto}>Uso: {texto}</Text>
      </Box>
    )
  })
}
