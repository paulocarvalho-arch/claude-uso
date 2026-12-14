# painel-de-uso

Mod para o Claude Code que mostra o seu uso do Claude enquanto você conversa:

- **Limite de 5 horas** e **limite semanal**: porcentagem usada e quanto falta para renovar.
- **Contexto da conversa**: quantos tokens a conversa atual ocupa.
- **Custo equivalente na API**: só uma estimativa; nos planos Pro e Max não é cobrado.

Onde aparece:

- Uma linha acima da caixa de mensagem (inclusive no app do celular), que fica vermelha acima de 90%.
- Um painel "Uso do Claude" ao lado da conversa, no app do computador e no terminal.
- O comando `/uso`, que responde com tudo detalhado.

Os números são os que o próprio Claude Code recebe a cada resposta, então aparecem depois da primeira resposta da conversa. Os limites só existem em planos de assinatura (Pro/Max). Saldo de créditos extras e data de renovação da assinatura não ficam disponíveis para o Claude Code: veja em Configurações → Uso no claude.ai.

## Instalação

No Claude Code, digite:

```
/plugin install painel-de-uso --marketplace paulocarvalho-arch/claude-uso
```

Responda `y` para adicionar o marketplace e escolha onde instalar (para você, em todos os projetos: `user`).
