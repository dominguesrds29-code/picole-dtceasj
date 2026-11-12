# 🚀 Como Publicar o Picolé da Firma no Cloudflare (Passo a Passo)

A ferramenta foi construída pensando em rodar 100% no plano gratuito do **Cloudflare Pages** com **Cloudflare D1** (banco de dados SQLite serverless).

---

## 1. Pré-requisitos
- Ter uma conta no [Cloudflare](https://dash.cloudflare.com/)
- Ter o Node.js instalado (já configurado no seu computador)

---

## 2. Opção A: Deploy pelo Dashboard do Cloudflare (Mais Fácil via GitHub/GitLab)

Se o seu projeto estiver em um repositório no GitHub ou GitLab:

1. Acesse o painel da Cloudflare: **Compute (Workers) > D1 SQL Database**.
2. Clique em **Create Database**, dê o nome de `picoles-db` e clique em **Create**.
3. Na aba **Console** do seu banco `picoles-db` recém-criado, copie e cole o conteúdo do arquivo `schema.sql` e execute para criar as tabelas iniciais.
4. Agora vá em **Workers & Pages > Create application > Pages > Connect to Git**.
5. Selecione seu repositório `picoles`.
6. Nas configurações de build:
   - **Framework preset**: `Vite`
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
7. Clique em **Save and Deploy**.
8. Após o primeiro deploy:
   - Vá nas configurações do projeto Pages: **Settings > Functions > D1 Database Bindings**.
   - Adicione uma vinculação:
     - **Variable name**: `DB`
     - **D1 Database**: selecione `picoles-db`
   - Salve e faça um novo deploy (ou clique em **Retry deployment**). Pronto!

---

## 3. Opção B: Deploy direto via Terminal (Wrangler CLI)

Se preferir fazer tudo pelo terminal:

### 1. Fazer login no Cloudflare:
```powershell
npx wrangler login
```
*(Uma aba do navegador será aberta para autorizar o acesso)*

### 2. Criar o Banco de Dados D1:
```powershell
npx wrangler d1 create picoles-db
```
O terminal retornará algo como:
```text
database_id = "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
```
Copie esse `database_id` e cole dentro do arquivo `wrangler.jsonc` no campo `database_id`.

### 3. Rodar as migrações (criar tabelas na nuvem):
```powershell
npx wrangler d1 execute picoles-db --remote --file=./schema.sql
```

### 4. Compilar e Publicar o Site:
```powershell
npm.cmd run deploy
```
*(Ou `npm.cmd run build` seguido de `npx wrangler pages deploy dist --project-name=picoles`)*

O terminal vai fornecer a URL pública do seu projeto, por exemplo:
👉 `https://picoles.pages.dev`

---

## 4. Colocando o QR Code na Porta da Geladeira

1. Com o site publicado (ex: `https://picoles.pages.dev`), acesse um gerador de QR code gratuito (ou use o painel).
2. Gere um QR Code apontando para a sua URL `https://picoles.pages.dev`.
3. Imprima e cole na porta da geladeira!

### Vantagens do App:
- **No celular de cada colega:** Na primeira vez que a pessoa escolhe o nome dela, o navegador lembra. Nas próximas vezes, ela só abre, aperta **"Anotar na Conta"** ou **"Pagar Agora no Pix"** em 5 segundos!
- **Para o Gestor:** Acesse o ícone de cadeado no canto superior, digite o PIN (padrão `1234`), e use o botão **"WhatsApp"** para enviar a cobrança formatada e pronta com o Pix para cada devedor!
