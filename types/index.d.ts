export type Limite = { kind: string; percentUsed: number; resetsAt?: string }
export type Snapshot = {
  limites: Limite[]
  contextoPct?: number
  contextoTokens?: number
  janela: number
  custoUsd?: number
  atualizadoEm: number
}

declare module 'claude-code' {
  interface PluginState {
    'painel-de-uso': { snap: Shaped<Snapshot | null> }
  }
}
