import type { Config, Context } from "@netlify/edge-functions";

const COOKIE_NOME = "relia_session";
const DURACAO_SESSAO_SEG = 60 * 60 * 24 * 14; // 14 dias

const CABECALHOS_SEGURANCA: Record<string, string> = {
  "X-Robots-Tag": "noindex, nofollow, noarchive",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "X-Frame-Options": "DENY",
};

function comparacaoSegura(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const ba = enc.encode(a);
  const bb = enc.encode(b);
  if (ba.length !== bb.length) return false;
  let diff = 0;
  for (let i = 0; i < ba.length; i += 1) {
    diff |= ba[i] ^ bb[i];
  }
  return diff === 0;
}

function bytesParaBase64Url(bytes: Uint8Array): string {
  let binario = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binario += String.fromCharCode(bytes[i]);
  }
  return btoa(binario).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function assinarTexto(mensagem: string, segredo: string): Promise<string> {
  const enc = new TextEncoder();
  const chave = await crypto.subtle.importKey(
    "raw",
    enc.encode(segredo),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const assinatura = await crypto.subtle.sign("HMAC", chave, enc.encode(mensagem));
  return bytesParaBase64Url(new Uint8Array(assinatura));
}

async function gerarTokenSessao(segredo: string): Promise<string> {
  const exp = Math.floor(Date.now() / 1000) + DURACAO_SESSAO_SEG;
  const payload = String(exp);
  const assinatura = await assinarTexto(payload, segredo);
  return `${payload}.${assinatura}`;
}

function lerCookie(request: Request, nome: string): string | null {
  const header = request.headers.get("cookie") || "";
  const partes = header.split(";");
  for (const parte of partes) {
    const idx = parte.indexOf("=");
    if (idx === -1) continue;
    const chave = parte.slice(0, idx).trim();
    if (chave === nome) {
      return parte.slice(idx + 1).trim();
    }
  }
  return null;
}

async function sessaoValida(request: Request, segredo: string): Promise<boolean> {
  const token = lerCookie(request, COOKIE_NOME);
  if (!token) return false;

  const ponto = token.indexOf(".");
  if (ponto === -1) return false;

  const payload = token.slice(0, ponto);
  const assinaturaRecebida = token.slice(ponto + 1);
  const exp = Number(payload);

  if (!Number.isFinite(exp) || exp <= Math.floor(Date.now() / 1000)) {
    return false;
  }

  const assinaturaEsperada = await assinarTexto(payload, segredo);
  return comparacaoSegura(assinaturaRecebida, assinaturaEsperada);
}

function construirCookie(valor: string, maxAge: number, seguro: boolean): string {
  const atributos = [
    `${COOKIE_NOME}=${valor}`,
    "HttpOnly",
    "SameSite=Lax",
    "Path=/",
    `Max-Age=${maxAge}`,
  ];
  if (seguro) {
    atributos.push("Secure");
  }
  return atributos.join("; ");
}

function renderizarPaginaLogin(comErro: boolean): string {
  const blocoErro = comErro
    ? `<div class="erro" role="alert">Palavra-passe incorreta. Verifique com o investigador e tente novamente.</div>`
    : "";

  return `<!DOCTYPE html>
<html lang="pt-PT">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="robots" content="noindex, nofollow, noarchive" />
  <title>Acesso · Mesa de Orientação · RELIA Skills</title>
  <style>
    :root {
      --fundo: #faf9f6;
      --superficie: #ffffff;
      --borda: #e3dfd7;
      --texto: #1b2228;
      --texto-suave: #52606d;
      --primaria: #1e4e5f;
      --erro-fundo: #fbeeee;
      --erro-borda: #c86464;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      display: grid;
      place-items: center;
      padding: 1.5rem;
      background: var(--fundo);
      color: var(--texto);
      font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
      line-height: 1.5;
    }
    .caixa {
      width: 100%;
      max-width: 420px;
      background: var(--superficie);
      border: 1px solid var(--borda);
      border-radius: 12px;
      padding: 2rem;
      box-shadow: 0 4px 18px rgba(27, 34, 40, 0.06);
    }
    .sobretitulo {
      margin: 0 0 0.35rem;
      font-size: 0.78rem;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: var(--primaria);
      font-weight: 600;
    }
    h1 {
      font-family: Georgia, "Times New Roman", serif;
      font-size: 1.45rem;
      font-weight: 600;
      margin: 0 0 0.5rem;
    }
    p.desc {
      margin: 0 0 1.25rem;
      color: var(--texto-suave);
      font-size: 0.92rem;
    }
    .erro {
      background: var(--erro-fundo);
      border: 1px solid var(--erro-borda);
      border-radius: 8px;
      padding: 0.7rem 0.9rem;
      margin-bottom: 1rem;
      font-size: 0.88rem;
    }
    label {
      display: block;
      font-size: 0.9rem;
      font-weight: 500;
      margin-bottom: 0.4rem;
    }
    input[type="password"] {
      width: 100%;
      font: inherit;
      padding: 0.65rem 0.8rem;
      border: 1px solid var(--borda);
      border-radius: 7px;
      margin-bottom: 1rem;
    }
    input[type="password"]:focus {
      outline: 2px solid var(--primaria);
      outline-offset: 1px;
    }
    button {
      width: 100%;
      font: inherit;
      font-weight: 600;
      padding: 0.7rem 1rem;
      border-radius: 7px;
      border: 1px solid var(--primaria);
      background: var(--primaria);
      color: #ffffff;
      cursor: pointer;
    }
    button:hover {
      filter: brightness(1.08);
    }
    .nota {
      margin-top: 1.25rem;
      padding-top: 0.9rem;
      border-top: 1px solid var(--borda);
      font-size: 0.8rem;
      color: var(--texto-suave);
    }
  </style>
</head>
<body>
  <main class="caixa">
    <p class="sobretitulo">Doutoramento em Ciências da Linguagem · RELIA 2.3</p>
    <h1>Mesa de Orientação</h1>
    <p class="desc">Acesso restrito à equipa de orientação. Introduza a palavra-passe fornecida pelo investigador.</p>
    ${blocoErro}
    <form method="POST" action="/login">
      <label for="campo-password">Palavra-passe</label>
      <input
        id="campo-password"
        name="password"
        type="password"
        autocomplete="current-password"
        required
        autofocus
      />
      <button type="submit">Entrar no painel</button>
    </form>
    <p class="nota">
      Sem dados pessoais de participantes. Página não indexada por motores de busca.
    </p>
  </main>
</body>
</html>`;
}

function redirecionar(destino: string, cookie?: string): Response {
  const headers = new Headers({
    ...CABECALHOS_SEGURANCA,
    Location: destino,
  });
  if (cookie) {
    headers.set("Set-Cookie", cookie);
  }
  return new Response(null, { status: 303, headers });
}

export default async function handler(request: Request, context: Context): Promise<Response> {
  const senhaConfigurada = Netlify.env.get("PANEL_PASSWORD");
  if (!senhaConfigurada) {
    return new Response(
      "Configuração incompleta: defina a variável de ambiente PANEL_PASSWORD no Netlify antes de abrir o painel.",
      {
        status: 503,
        headers: {
          ...CABECALHOS_SEGURANCA,
          "Content-Type": "text/plain; charset=utf-8",
        },
      }
    );
  }

  const segredoAssinatura =
    Netlify.env.get("AUTH_SECRET") || `relia-session-secret:${senhaConfigurada}`;
  const url = new URL(request.url);
  const emHttps = url.protocol === "https:";
  const caminho = url.pathname;

  if (caminho === "/logout") {
    return redirecionar("/login", construirCookie("", 0, emHttps));
  }

  if (caminho === "/login") {
    if (request.method === "POST") {
      try {
        const dados = await request.formData();
        const senhaEnviada = String(dados.get("password") ?? "");
        if (comparacaoSegura(senhaEnviada, senhaConfigurada)) {
          const token = await gerarTokenSessao(segredoAssinatura);
          return redirecionar("/", construirCookie(token, DURACAO_SESSAO_SEG, emHttps));
        }
      } catch {
        // Corpo inválido: redirecionar com erro genérico.
      }
      return redirecionar("/login?erro=1");
    }

    if (await sessaoValida(request, segredoAssinatura)) {
      return redirecionar("/");
    }

    const comErro = url.searchParams.get("erro") === "1";
    return new Response(renderizarPaginaLogin(comErro), {
      status: 200,
      headers: {
        ...CABECALHOS_SEGURANCA,
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  }

  if (await sessaoValida(request, segredoAssinatura)) {
    return context.next();
  }

  const aceitaHtml = (request.headers.get("accept") || "").includes("text/html");
  if (request.method === "GET" && aceitaHtml) {
    return redirecionar("/login");
  }

  return new Response("Sessão expirada ou não autenticada. Aceda a /login.", {
    status: 401,
    headers: {
      ...CABECALHOS_SEGURANCA,
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

export const config: Config = { path: "/*" };
