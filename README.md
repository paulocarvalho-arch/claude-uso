# painel-de-uso

Mod para o Claude Code que mostra o seu uso do Claude enquanto você conversa:

- **Limite de 5 horas** e **limite semanal**: porcentagem usada e quanto falta para renovar.
- **Contexto da conversa**: quantos tokens a conversa atual ocupa.
- **Custo equivalente na API**: só uma estimativa; nos planos Pro e Max não é cobrado.

Onde aparece:

- Barras coloridas acima da caixa de mensagem (verde, amarelo a partir de 70%, vermelho a partir de 90%), numa única linha quando cabe, ou empilhadas num pequeno painel em telas estreitas (app do computador e terminal).
- O comando `/uso`, que responde com tudo detalhado, em qualquer lugar, inclusive no app do celular.

No app do celular, hoje, só o `/uso` aparece: o app não desenha as barras.

Os números são os que o próprio Claude Code recebe a cada resposta, então aparecem depois da primeira resposta da conversa. Os limites só existem em planos de assinatura (Pro/Max). Saldo de créditos extras e data de renovação da assinatura não ficam disponíveis para o Claude Code: veja em Configurações → Uso no claude.ai.

## Instalação

No Claude Code, digite:

```
/plugin install painel-de-uso --marketplace paulocarvalho-arch/claude-uso
```

Responda `y` para adicionar o marketplace e escolha onde instalar (para você, em todos os projetos: `user`).
