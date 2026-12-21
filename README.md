# Mesa de Orientação · RELIA Skills

Painel web estático para acompanhamento da tese entre o investigador e as orientadoras (Sílvia Araújo, Micaela Ramon e Dalila Durães). Os dados são gerados a partir do vault `11_CEREBRO/` e dos ficheiros de governação em `00_GOVERNO/` e `01_ORIENTACAO/`, sem incluir originais de `08_FONTES/` nem dados de participantes.

## 1. Atualizar os dados a partir do Obsidian

Na raiz do repositório, execute:

```powershell
python scripts/gerar_mesa_orientacao.py
```

O script lê apenas pastas de trabalho autorizadas (incluindo os pareceres e respostas em `11_CEREBRO/01_Projects/*/Feedback/`) e atualiza:

- `04_ARTEFACTOS/MESA_DE_ORIENTACAO/dist/data/painel.json`
- `04_ARTEFACTOS/MESA_DE_ORIENTACAO/dist/data/grafo.json`

Nenhum ficheiro em `11_CEREBRO/`, `08_FONTES/` ou `05_TESE_LATEX/` é alterado por este comando.

## 2. Pré-visualizar localmente

Na raiz do repositório, inicie um servidor local:

```powershell
python -m http.server 8000 --directory 04_ARTEFACTOS/MESA_DE_ORIENTACAO/dist
```

Abra `http://localhost:8000` no navegador. Em modo local, a Edge Function de login e o envio para o Netlify Forms não estão ativos, mas todos os restantes recursos — incluindo **Exportar (.md)**, **Copiar resumo** e **Enviar por email** — funcionam normalmente.

## 3. Publicar no Netlify com ecrã de login

1. No painel do Netlify, crie um site apontando para este repositório e defina **Base directory** como `04_ARTEFACTOS/MESA_DE_ORIENTACAO` (o `netlify.toml` já define `publish = "dist"` e `edge_functions = "netlify/edge-functions"`).
2. Em **Site configuration > Environment variables**, crie:
   - `PANEL_PASSWORD`: palavra-passe a partilhar apenas com as orientadoras (obrigatória; sem ela o site devolve HTTP `503` em vez de ficar aberto);
   - `AUTH_SECRET`: (opcional) segredo aleatório para assinar os cookies de sessão (`HttpOnly`, validade de 14 dias). Se omitido, é derivado de forma segura a partir de `PANEL_PASSWORD`.
3. Em **Forms**, clique em **Enable form detection**.
4. Faça um novo deploy para que o Netlify detete o formulário `parecer-orientacao` no HTML estático.
5. (Opcional) Configure notificações por email em **Forms > Form notifications** para receber cada parecer enviado.

O acesso é feito através de um ecrã de login HTML (`/login`) e pode ser encerrado pelo botão **Sair** (`/logout`). O cabeçalho `X-Robots-Tag: noindex, nofollow, noarchive` está ativo tanto para ficheiros estáticos (`netlify.toml`) quanto para respostas da Edge Function (`auth.ts`).

## 4. Ciclo completo de comunicação com pareceres

1. **Envio pela orientadora:** no painel web, a orientadora pode selecionar o seu perfil ativo no cabeçalho (*A consultar como*), clicar em **Comentar** em qualquer Decisão, item da Ata, Pergunta Q1–Q5, nó do Grafo ou ficha F01–F73, e enviar o parecer (ficando logo visível em *Enviados recentemente* no navegador dela).
2. **Sincronização para o Obsidian (investigador):** execute um dos modos abaixo na raiz do repositório:
   - **Modo automático (API do Netlify):** defina `NETLIFY_AUTH_TOKEN` e `NETLIFY_SITE_ID` (no ambiente ou em `.env.local` na raiz, nunca versionado no Git) e corra:
     ```powershell
     python scripts/sincronizar_pareceres.py --api
     ```
   - **Modo CSV manual:** descarregue o CSV em *Netlify → Forms → Download as CSV* e corra:
     ```powershell
     python scripts/sincronizar_pareceres.py --csv caminho\para\pareceres.csv
     ```
   *(Pode acrescentar `--dry-run` para pré-visualizar antes de gravar.)*
   O script é idempotente: cria ficheiros `.md` em `11_CEREBRO/01_Projects/<projeto>/Feedback/` e **nunca duplica nem sobrescreve** pareceres já existentes.
3. **Resposta e atualização do estado:** no Obsidian, abra o parecer em `Feedback/`, escreva a sua resposta em `## Resposta do investigador` e atualize o campo `estado` no frontmatter (`recebido`, `em-analise`, `para-reuniao`, `integrado` ou `arquivado`).
4. **Publicação de volta no painel:** execute `python scripts/gerar_mesa_orientacao.py` e faça deploy. Os pareceres, estados e respostas passam a aparecer no separador **Comunicação e pareceres** e nas respetivas notas.

## 5. Ver o grafo nativo no Obsidian

Para explorar o vault completo localmente com backlinks, `Leituras.base` e `RELIA.canvas`:

1. Abra o Obsidian.
2. Escolha **Abrir pasta como cofre** e selecione `11_CEREBRO/`.
3. Comece por `_index.md`, `03_Resources/Mapas/RELIA.canvas` e `03_Resources/Mapas/Leituras.base`.
