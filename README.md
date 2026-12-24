# COLD CASE — Arquivo de Investigações Criminais

Plataforma editorial de dossiês criminais em PDF (edições de Angola e Internacionais) com encomenda direta via WhatsApp, gestão administrativa protegida e armazenamento na nuvem.

## Arquitetura (100% compatível com planos gratuitos)

- **Frontend & Servidor (`server.ts`):** React 19 + Vite + Tailwind CSS v4 + Express sobre Node.js 22+
- **Base de Dados & Login Admin:** Firebase Firestore + Firebase Authentication (Google Sign-In restrito a `egmanoficial@gmail.com`)
- **Fotos Permanentes:** Cloudinary (plano gratuito)

> **Importante:** O **GitHub Pages** aceita apenas páginas estáticas (sem servidor Node.js), por isso não executa upload de imagens nem avaliações. Para hospedar gratuitamente a partir do GitHub com tudo a funcionar, ligue o repositório ao **Render** (sem cartão de crédito; este projeto já inclui `render.yaml`).

---

## Passo 1 — Enviar para o GitHub

1. Crie um repositório vazio no GitHub (ex.: `cold-case`).
2. Na pasta do projeto, execute:
   ```bash
   git init
   git add .
   git commit -m "Versao inicial COLD CASE"
   git branch -M main
   git remote add origin https://github.com/SEU_USUARIO/cold-case.git
   git push -u origin main
   ```

---

## Passo 2 — Colocar online gratuitamente no Render

1. Crie conta em [render.com](https://render.com) entrando com o seu **GitHub**.
2. Clique em **New + → Blueprint** (ou **Web Service**) e selecione o repositório `cold-case`.
3. Se criar como **Web Service** manual, confirme:
   - **Instance Type:** `Free`
   - **Build Command:** `bun install --frozen-lockfile && bun run build`
   - **Start Command:** `NODE_ENV=production node server.ts`
   - **Health Check Path:** `/api/health`
4. Em **Environment Variables**, adicione:
   - `NODE_ENV` = `production`
   - `SESSION_SECRET` = qualquer texto longo e aleatório
   - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` (do painel Cloudinary)
   - `GEMINI_API_KEY` (necessária no Render para o chat e a voz do Inspetor-Chefe funcionarem no site publicado; crie uma chave em [aistudio.google.com/apikey](https://aistudio.google.com/apikey))
5. Aguarde o deploy concluir e abra o link gratuito gerado (ex.: `https://cold-case-dossier.onrender.com`).

---

## Passo 3 — Autorizar o novo endereço no Firebase (obrigatório)

1. Aceda ao [Firebase Console](https://console.firebase.google.com/project/industrious-byte-gcf5x/authentication/settings).
2. Em **Authentication → Settings → Authorized domains**, clique em **Add domain** e adicione o domínio gerado pelo Render (ex.: `cold-case-dossier.onrender.com`).
3. Confirme em **Firestore → Regras / Rules** que as regras do ficheiro `firestore.rules` estão publicadas.

*(Dica gratuita: o plano gratuito do Render entra em repouso após 15 minutos sem visitas e demora cerca de 30–50 segundos a acordar no primeiro acesso. Pode usar um monitor gratuito como o UptimeRobot a chamar `/api/health` a cada 5 minutos para mantê-lo sempre rápido.)*
