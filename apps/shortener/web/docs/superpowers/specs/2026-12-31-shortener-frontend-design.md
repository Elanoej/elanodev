# Design — Frontend do Encurtador de Links (`go.elanodev.com.br`)

- **Data:** 2026-12-31
- **Escopo:** Página principal visual e interativa (standalone, sem conexão com API por enquanto)
- **Referência de identidade:** `apps/web` (`elano.dev`) e ADR `0002-geracao-qrcode-client-side.md`

## Objetivo

Construir a interface frontend do encurtador `go.elanodev.com.br` com visual profissional, moderno e fiel ao sistema web principal (`elano.dev`), incluindo geração e personalização completa de QR Code no navegador (client-side) e transições consistentes baseadas nos tokens do **transitions.dev**.

## Não-objetivos (nesta etapa)

- Conexão real com API Go / DynamoDB (os links funcionam em memória + `localStorage`, isolados em uma camada de serviço fácil de substituir depois).
- Autenticação ou dashboard completo de analytics.

## Decisões de Design

### Paleta e Tipografia (herdadas de `apps/web`)
- Fundo principal: `#09090b` com glow radial sutil `rgba(88, 28, 135, 0.20)` no topo.
- Superfícies: `rgba(24, 24, 27, 0.45–0.72)` (`zinc-900`), bordas `rgba(39, 39, 42, 0.85)` (`zinc-800`) e `rgba(168, 85, 247, 0.42)` (`purple-500/42`) no foco/destaque.
- Texto: `#ffffff`, `#f4f4f5`, `#d4d4d8`, `#a1a1aa`, `#71717a`.
- Acento: `#9333ea` (`purple-600`) / `#a855f7` (`purple-500`) / `#c084fc` (`purple-400`) / `#d8b4fe` (`purple-300`).
- Sucesso / métricas: `#34d399` (`emerald-400`).
- Tipografia: `Inter` (interface) e `JetBrains Mono` (marca, domínio curto e códigos Base62), com fallback `system-ui` / `ui-monospace`.

### Layout — Modelo 2 (Palco Central) + Estúdio QR do Modelo 3
- Header mínimo com `elano.dev` à esquerda e chip `go.elanodev.com.br` à direita.
- Hero centralizado (`max-width: 860px`) com título direto e **barra de comando** (`input` de URL + apelido opcional expansível + botão `Encurtar`).
- Card de resultado logo abaixo em 2 colunas:
  - **Esquerda:** URL curta (`go.elanodev.com.br/{code}`), destino, contador de cliques (`emerald-400`), botão `Copiar link` (`text-states-swap`), botão `Ampliar QR` e downloads `SVG` / `PNG`.
  - **Direita (Estúdio QR):** prévia do QR Code com seletor rápido dos 3 temas (**Claro / Roxo / Escuro**) e gaveta recolhível `Personalizar QR` contendo:
    - **Formato dos pontos:** Quadrado (`square`), Arredondado (`rounded`), Bolinhas (`dots`), Classy (`classy-rounded`).
    - **Formato dos cantos:** Quadrado (`square`), Arredondado (`extra-rounded`), Ponto (`dot`).
    - **Ícone/Logo central:** Nenhum, `elano.dev` (SVG), Link (SVG), ou upload PNG/SVG do usuário (nível de correção `H` para preservar leitura).
- Modal ampliado do QR Code (`modal-open-close`) para leitura pela câmera e download rápido.
- Faixa compacta de **links recentes** em pills clicáveis abaixo do card principal (persistidos em `localStorage`).

### Abordagens Consideradas para QR Code
1. **`qr-code-styling` (escolhida):** suporta formatos variados de pontos e cantos, logo/imagem central com margem limpa (`hideBackgroundDots: true`) e exportação nativa em SVG e PNG. *Trade-off:* adiciona uma dependência no `package.json`.
2. **Apenas `qrcode.react` (já instalado):** suporta cores e logo central (`excavate: true`), sem alterar formato dos pontos/cantos. Rejeitada porque o usuário quer personalização visual dos desenhos do QR Code.

### Transições (`transitions.dev`)
Tokens centralizados em `src/styles/motion.css`:
- `--duration-stagger: 40ms`, `--duration-quick: 150ms`, `--duration-fast: 250ms`, `--duration-medium: 350ms`, `--duration-slow: 400ms`.
- `--ease-smooth-out: cubic-bezier(0.22, 1, 0.36, 1)`, `--ease-bounce: cubic-bezier(0.34, 1.36, 0.64, 1)`.
- `--blur-small: 2px`, `--blur-medium: 3px`.
- Micro-interações: `text-states-swap` (Copiar → Copiado), `card-resize` (gaveta de apelido e painel de personalização), `panel-reveal` (troca de link/tema/estilo do QR), `modal-open-close` (QR ampliado), `number-pop-in` (cliques/novo link), `error-shake` (URL inválida) e `prefers-reduced-motion: reduce`.

### Arquitetura de Arquivos
- `src/styles/motion.css`: tokens e classes de transição do `transitions.dev`.
- `src/styles/tokens.css`: paleta e tipografia herdadas de `apps/web`.
- `src/lib/links.ts`: tipos, validação de URL, geração Base62 e persistência em `localStorage` (fronteira pronta para trocar pela API Go).
- `src/lib/qrPresets.ts`: temas Claro/Roxo/Escuro, opções de pontos/cantos e ícones SVG data-URI para o centro do QR.
- `src/components/QrStudio.tsx`: wrapper do `qr-code-styling` com atualização fluida, download SVG/PNG e controles de personalização.
- `src/components/QrModal.tsx`: modal ampliado acessível (`Escape`, clique fora, foco).
- `src/App.tsx` e `src/App.css`: composição principal do Palco Central + links recentes + toast discreto.
