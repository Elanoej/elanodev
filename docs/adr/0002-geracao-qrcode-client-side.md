# 0002. Geração de QR Code no Client-Side

* **Status:** Aceito
* **Data:** 2026-12-30

## Contexto
O encurtador precisa oferecer um QR Code para cada link gerado. Avaliamos duas abordagens:
1. Gerar no backend (Lambda + S3 + CloudFront).
2. Gerar diretamente no navegador do usuário (frontend).

## Decisão
Gerar o QR Code inteiramente no **frontend (client-side)** apontando para a URL curta (`go.elanodev.com.br/{code}`).

## Consequências
* **Positivas:** Custo zero de armazenamento (S3) e computação (Lambda), geração instantânea na interface e suporte fácil a download em SVG/PNG e customização.
* **Negativas (Trade-off):** Não existe uma URL pública direta da imagem (ex: `/qr/code.png`) para embutir em e-mails ou consumir via API externa sem passar pelo painel.