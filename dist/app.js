const CORES_TIPO = {
  pergunta: "#b45309",
  fonte: "#1e4e5f",
  conceito: "#7b3f52",
  sintese: "#6d28d9",
  projeto: "#3f6a4f",
  area: "#475569",
  relatorio: "#0f766e",
  entidade: "#9a3412",
  indice: "#111827",
  wiki: "#64748b",
};

const ROTULOS_TIPO = {
  pergunta: "Perguntas",
  fonte: "Fontes F01–F73",
  conceito: "Conceitos",
  sintese: "Sínteses",
  projeto: "Projetos",
  area: "Áreas",
  relatorio: "Relatórios",
};

const RASCUNHO_KEY = "relia_mesa_orientacao_rascunho_v1";
const PERFIL_KEY = "relia_mesa_orientacao_perfil_v1";
const ENVIADOS_SESSAO_KEY = "relia_mesa_orientacao_enviados_v1";

const ROTULOS_ESTADO_PARECER = {
  recebido: "Recebido",
  "em-analise": "Em análise",
  "para-reuniao": "Para reunião",
  integrado: "Integrado",
  arquivado: "Arquivado",
};

const ROTULOS_TIPO_PARECER = {
  ajuste: "Sugestão de ajuste",
  aprovacao: "Aprovação",
  objecao: "Objeção / risco",
  duvida: "Dúvida para reunião",
};

const estado = {
  painel: null,
  grafo: null,
  versoes: [],
  notasPorId: new Map(),
  abaAtiva: "geral",
  perfilOrientadora: "",
  orientadoraAtiva: "silvia",
  fichaSelecionada: null,
  noSelecionado: null,
  camera: { x: 0, y: 0, zoom: 1 },
  nosSim: [],
  arestasSim: [],
  animacaoId: null,
  iteracao: 0,
};

function escaparHtml(valor) {
  return String(valor ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function mostrarErro(mensagem) {
  const banner = document.getElementById("banner-erro");
  banner.textContent = mensagem;
  banner.hidden = false;
}

function obterNomeOrientadora(id) {
  const item = estado.painel.orientadoras.find((o) => o.id === id);
  return item ? item.nome : id;
}

function renderizarSelosOrientadoras(ids) {
  return (ids || [])
    .map((id) => {
      const rotulo = id === "silvia" ? "Sílvia" : id === "micaela" ? "Micaela" : id === "dalila" ? "Dalila" : id;
      return `<span class="selo selo-${escaparHtml(id)}">${escaparHtml(rotulo)}</span>`;
    })
    .join("");
}

function alternarAba(nomeAba) {
  estado.abaAtiva = nomeAba;
  document.querySelectorAll(".aba").forEach((btn) => {
    btn.classList.toggle("ativa", btn.dataset.aba === nomeAba);
  });
  document.querySelectorAll(".vista").forEach((sec) => {
    sec.classList.toggle("ativa", sec.id === `vista-${nomeAba}`);
  });
  if (nomeAba === "grafo") {
    redimensionarCanvas();
    desenharGrafo();
  }
}

function renderizarVisaoGeral() {
  const { painel } = estado;
  document.getElementById("subtitulo-tese").textContent = painel.subtitulo;
  document.getElementById("meta-atualizacao").textContent = `Atualizado: ${painel.gerado_em}`;

  document.getElementById("aviso-governanca").innerHTML =
    `<strong>Estado ético e de dados:</strong> ${escaparHtml(painel.orientacao.aviso)}`;

  const c = painel.resumo_contagens;
  const kpis = [
    { valor: c.fichas_catalogo, rotulo: "Fichas catalogadas (F01–F73)" },
    { valor: c.total_notas, rotulo: "Notas indexadas no vault" },
    { valor: c.projetos, rotulo: "Projetos em 01_Projects" },
    { valor: c.nos_grafo, rotulo: "Nós no grafo" },
    { valor: c.arestas_grafo, rotulo: "Ligações entre notas" },
    {
      valor: c.pareceres_total ?? (painel.pareceres ? painel.pareceres.length : 0),
      rotulo: `Pareceres registados (${c.pareceres_pendentes ?? 0} em aberto)`,
    },
  ];
  document.getElementById("grade-kpi").innerHTML = kpis
    .map(
      (k) => `
      <div class="kpi">
        <div class="kpi-valor">${escaparHtml(k.valor)}</div>
        <div class="kpi-rotulo">${escaparHtml(k.rotulo)}</div>
      </div>`
    )
    .join("");

  document.getElementById("resumo-orientacao").textContent = painel.orientacao.resumo;
  const listaDecisoes = document.getElementById("lista-decisoes");
  listaDecisoes.innerHTML = painel.orientacao.decisoes
    .map(
      (d, idx) => `
      <li>
        <div class="item-com-acao">
          <span>${escaparHtml(d)}</span>
          <button
            type="button"
            class="botao-comentar-inline"
            data-comentar-alvo="Decisão #${idx + 1}"
            data-comentar-projeto="Tese-RELIA"
          >Comentar</button>
        </div>
      </li>`
    )
    .join("");

  const dataAta = painel.ata_recente.data || "recente";
  document.getElementById("titulo-ata").textContent = painel.ata_recente.titulo || "Ata recente";
  const listaAta = document.getElementById("lista-ata-tese");
  listaAta.innerHTML = painel.ata_recente.itens_tese
    .map(
      (item, idx) => `
      <li>
        <div class="item-com-acao">
          <span>${escaparHtml(item)}</span>
          <button
            type="button"
            class="botao-comentar-inline"
            data-comentar-alvo="Ata ${escaparHtml(dataAta)} · #${idx + 1}"
            data-comentar-projeto="Tese-RELIA"
          >Comentar</button>
        </div>
      </li>`
    )
    .join("");
  if (painel.ata_recente.frentes_separadas.length > 0) {
    document.getElementById("bloco-frentes").innerHTML =
      `<strong>Frentes separadas da tese:</strong> ${painel.ata_recente.frentes_separadas.map(escaparHtml).join(" · ")}`;
  }

  document.querySelector("#tabela-fila tbody").innerHTML = painel.fila
    .map(
      (f) => `
      <tr>
        <td>${escaparHtml(f.entrega)}</td>
        <td>${escaparHtml(f.responsavel)}</td>
        <td>${escaparHtml(f.revisor)}</td>
        <td>${escaparHtml(f.estado)}</td>
      </tr>`
    )
    .join("");

  const tbodyPerguntas = document.querySelector("#tabela-perguntas tbody");
  tbodyPerguntas.innerHTML = painel.perguntas
    .map(
      (q) => `
      <tr>
        <td><strong>${escaparHtml(q.rotulo)}</strong><br>${renderizarSelosOrientadoras(q.orientadoras)}</td>
        <td>${escaparHtml(q.dados)}</td>
        <td>${escaparHtml(q.metodo)}</td>
        <td>${escaparHtml(q.indicadores)}</td>
        <td>${escaparHtml(q.capitulos)}</td>
        <td>
          <button
            type="button"
            class="botao-comentar-inline"
            data-comentar-alvo="${escaparHtml(q.id)}"
            data-comentar-projeto="Tese-RELIA"
          >Comentar</button>
        </td>
      </tr>`
    )
    .join("");

  document.querySelectorAll("#vista-geral [data-comentar-alvo]").forEach((btn) => {
    btn.addEventListener("click", () => {
      abrirFormularioParecer({
        alvo: btn.dataset.comentarAlvo,
        projeto: btn.dataset.comentarProjeto || "Tese-RELIA",
      });
    });
  });
}

function renderizarOrientadoras() {
  const seletor = document.getElementById("seletor-orientadoras");
  seletor.innerHTML = estado.painel.orientadoras
    .map(
      (o) => `
      <button
        type="button"
        class="card-orientadora-btn ${o.id === estado.orientadoraAtiva ? "ativa" : ""}"
        style="--cor-orientadora: ${o.cor}"
        data-orientadora="${escaparHtml(o.id)}"
      >
        <strong>${escaparHtml(o.nome)}</strong>
        <span>${escaparHtml(o.papel)} · ${escaparHtml(o.perguntas.join(", "))}</span>
      </button>`
    )
    .join("");

  seletor.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("click", () => {
      estado.orientadoraAtiva = btn.dataset.orientadora;
      renderizarOrientadoras();
    });
  });

  const o = estado.painel.orientadoras.find((x) => x.id === estado.orientadoraAtiva);
  const perguntas = estado.painel.perguntas.filter((q) => o.perguntas.includes(q.id));
  const notasEixo = estado.painel.notas.filter((n) => n.orientadoras.includes(o.id));
  const nucleares = notasEixo.filter((n) => n.prioridade === "nuclear");

  const painelDiv = document.getElementById("painel-orientadora");
  painelDiv.innerHTML = `
    <article class="cartao">
      <h2 style="color:${o.cor}">${escaparHtml(o.nome)}</h2>
      <p>${escaparHtml(o.eixo_resumo)}</p>
      <p class="texto-suave">
        Projetos ligados: ${o.projetos.map((p) => `<code>${escaparHtml(p)}</code>`).join(" ")} ·
        Total de notas neste eixo: <strong>${notasEixo.length}</strong> (${nucleares.length} nucleares)
      </p>
      <div class="acoes-form">
        <button type="button" class="botao-secundario" id="btn-ver-no-grafo">Ver este eixo no grafo</button>
        <button type="button" class="botao-primario" id="btn-registar-parecer-o">Registar parecer como ${escaparHtml(o.nome)}</button>
      </div>
    </article>

    <div class="grade-dupla espaco-topo">
      <article class="cartao">
        <h3>Perguntas de investigação deste eixo</h3>
        <ul class="lista-simples">
          ${perguntas.map((q) => `<li><strong>${escaparHtml(q.id)}:</strong> ${escaparHtml(q.enunciado)}</li>`).join("")}
        </ul>
      </article>
      <article class="cartao">
        <h3>Notas nucleares para revisão</h3>
        <ul class="lista-simples">
          ${
            nucleares.slice(0, 12).map((n) => `<li><strong>${escaparHtml(n.id)}</strong> · ${escaparHtml(n.titulo)}</li>`).join("") ||
            "<li>Nenhuma nota marcada como nuclear neste eixo.</li>"
          }
        </ul>
      </article>
    </div>
  `;

  document.getElementById("btn-ver-no-grafo").addEventListener("click", () => {
    document.getElementById("filtro-orientadora-grafo").value = o.id;
    alternarAba("grafo");
    desenharGrafo();
  });
  document.getElementById("btn-registar-parecer-o").addEventListener("click", () => {
    abrirFormularioParecer({ orientadora: o.nome });
  });
}

function popularFiltrosCatalogo() {
  const eixos = [...new Set(estado.painel.catalogo.map((f) => f.eixo).filter(Boolean))].sort();
  const selectEixo = document.getElementById("filtro-eixo");
  selectEixo.innerHTML =
    '<option value="">Todos os eixos</option>' +
    eixos.map((e) => `<option value="${escaparHtml(e)}">${escaparHtml(e)}</option>`).join("");
}

function renderizarCatalogo() {
  const termo = document.getElementById("busca-catalogo").value.trim().toLowerCase();
  const eixo = document.getElementById("filtro-eixo").value;
  const pergunta = document.getElementById("filtro-pergunta").value;
  const orientadora = document.getElementById("filtro-orientadora-cat").value;

  const filtradas = estado.painel.catalogo.filter((f) => {
    if (eixo && f.eixo !== eixo) return false;
    if (pergunta && !f.perguntas.includes(pergunta)) return false;
    if (orientadora && !f.orientadoras.includes(orientadora)) return false;
    if (termo) {
      const alvo = `${f.id} ${f.titulo} ${f.eixo} ${f.resumo}`.toLowerCase();
      if (!alvo.includes(termo)) return false;
    }
    return true;
  });

  document.getElementById("contagem-catalogo").textContent =
    `A mostrar ${filtradas.length} de ${estado.painel.catalogo.length} fichas.`;

  const tbody = document.querySelector("#tabela-catalogo tbody");
  tbody.innerHTML = filtradas
    .map(
      (f) => `
      <tr data-id="${escaparHtml(f.id)}" class="${estado.fichaSelecionada === f.id ? "selecionada" : ""}">
        <td><strong>${escaparHtml(f.id)}</strong></td>
        <td>${escaparHtml(f.titulo)}</td>
        <td>${escaparHtml(f.eixo)}</td>
        <td>${escaparHtml(f.perguntas.join(", ") || "-")}</td>
        <td>${escaparHtml(f.estado || "-")}</td>
      </tr>`
    )
    .join("");

  tbody.querySelectorAll("tr").forEach((tr) => {
    tr.addEventListener("click", () => {
      estado.fichaSelecionada = tr.dataset.id;
      tbody.querySelectorAll("tr").forEach((r) => r.classList.remove("selecionada"));
      tr.classList.add("selecionada");
      renderizarDetalheNota(tr.dataset.id, "detalhe-ficha");
    });
  });
}

function renderizarDetalheNota(id, containerId) {
  const container = document.getElementById(containerId);
  const nota = estado.notasPorId.get(id);
  if (!nota) {
    const pergunta = estado.painel.perguntas.find((q) => q.id === id);
    if (pergunta) {
      container.innerHTML = `
        <h3>${escaparHtml(pergunta.rotulo)}</h3>
        <p>${escaparHtml(pergunta.enunciado)}</p>
        <p class="texto-suave"><strong>Método:</strong> ${escaparHtml(pergunta.metodo)}</p>
        <p class="texto-suave"><strong>Capítulos:</strong> ${escaparHtml(pergunta.capitulos)}</p>
        <div>${renderizarSelosOrientadoras(pergunta.orientadoras)}</div>
      `;
      return;
    }
    container.innerHTML = `<p class="texto-suave">Nota não encontrada.</p>`;
    return;
  }

  const vizinhos = estado.arestasSim
    .filter((e) => e.origem === id || e.destino === id)
    .map((e) => (e.origem === id ? e.destino : e.origem));
  const unicos = [...new Set(vizinhos)].slice(0, 14);

  const pareceresAssociados = (estado.painel.pareceres || []).filter(
    (p) => p.alvo.toLowerCase() === nota.id.toLowerCase()
  );

  container.innerHTML = `
    <h3>${escaparHtml(nota.id)} · ${escaparHtml(nota.titulo)}</h3>
    <p class="texto-suave">
      Tipo: <strong>${escaparHtml(nota.tipo)}</strong> ·
      Estado: <strong>${escaparHtml(nota.estado || "em trabalho")}</strong>
      ${nota.prioridade ? ` · Prioridade: <strong>${escaparHtml(nota.prioridade)}</strong>` : ""}
    </p>
    <p>${escaparHtml(nota.resumo || "Sem resumo textual extraído.")}</p>
    <p class="texto-suave"><strong>Verificação:</strong> ${escaparHtml(nota.verificacao || "não indicada")}</p>
    <div>${renderizarSelosOrientadoras(nota.orientadoras)}</div>
    <p class="texto-suave espaco-topo"><strong>Caminho no vault:</strong> <code>${escaparHtml(nota.caminho)}</code></p>
    ${
      unicos.length > 0
        ? `<div><strong class="texto-suave">Ligações diretas (${vizinhos.length}):</strong>
           <div class="lista-links-chips">
             ${unicos.map((v) => `<button type="button" class="chip-link" data-link="${escaparHtml(v)}">${escaparHtml(v)}</button>`).join("")}
           </div></div>`
        : ""
    }
    ${
      pareceresAssociados.length > 0
        ? `<div class="bloco-pareceres-nota">
             <strong>Pareceres registados (${pareceresAssociados.length}):</strong>
             <ul class="lista-simples">
               ${pareceresAssociados
                 .slice(0, 3)
                 .map(
                   (p) =>
                     `<li><strong>${escaparHtml(p.orientadora)}</strong> (${escaparHtml(p.data || "sem data")}) · ${escaparHtml(ROTULOS_ESTADO_PARECER[p.estado] || p.estado)}</li>`
                 )
                 .join("")}
             </ul>
             <button type="button" class="botao-texto" id="btn-ver-hist-${containerId}">Ver no histórico</button>
           </div>`
        : ""
    }
    <div class="espaco-topo">
      <button type="button" class="botao-secundario" id="btn-parecer-${containerId}">Comentar esta nota</button>
    </div>
  `;

  container.querySelectorAll(".chip-link").forEach((btn) => {
    btn.addEventListener("click", () => {
      const alvo = btn.dataset.link;
      if (containerId === "detalhe-no") {
        estado.noSelecionado = alvo;
        desenharGrafo();
      }
      renderizarDetalheNota(alvo, containerId);
    });
  });

  const btnVerHist = document.getElementById(`btn-ver-hist-${containerId}`);
  if (btnVerHist) {
    btnVerHist.addEventListener("click", () => {
      document.getElementById("busca-historico").value = nota.id;
      renderizarHistoricoPareceres();
      alternarAba("parecer");
    });
  }

  document.getElementById(`btn-parecer-${containerId}`).addEventListener("click", () => {
    abrirFormularioParecer({ alvo: nota.id, projeto: nota.projeto || "Tese-RELIA" });
  });
}

/* Grafo interativo em Canvas 2D */
function inicializarGrafo() {
  const legenda = document.getElementById("legenda-grafo");
  legenda.innerHTML = Object.entries(ROTULOS_TIPO)
    .map(
      ([tipo, rotulo]) =>
        `<span><i class="ponto-legenda" style="background:${CORES_TIPO[tipo]}"></i>${escaparHtml(rotulo)}</span>`
    )
    .join("");

  const total = estado.grafo.nos.length;
  estado.nosSim = estado.grafo.nos.map((n, i) => {
    const angulo = (i / Math.max(1, total)) * Math.PI * 2;
    const raio = n.tipo === "pergunta" ? 95 : n.tipo === "sintese" || n.tipo === "conceito" ? 150 : 240;
    return {
      ...n,
      x: Math.cos(angulo) * raio + (i % 7) * 9 - 27,
      y: Math.sin(angulo) * raio + (i % 5) * 9 - 18,
      vx: 0,
      vy: 0,
      raio: Math.min(18, 5 + Math.sqrt(n.grau + 1) * 1.9),
    };
  });

  const porId = new Map(estado.nosSim.map((n) => [n.id, n]));
  estado.arestasSim = estado.grafo.arestas
    .filter((e) => porId.has(e.origem) && porId.has(e.destino))
    .map((e) => ({ ...e, a: porId.get(e.origem), b: porId.get(e.destino) }));

  configurarInteracoesGrafo();
  executarSimulacaoForcas();
}

function redimensionarCanvas() {
  const canvas = document.getElementById("canvas-grafo");
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  const w = Math.max(300, Math.round(rect.width));
  const h = 580;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function executarSimulacaoForcas() {
  const maxIteracoes = 110;
  estado.iteracao = 0;

  function passo() {
    if (estado.iteracao < maxIteracoes) {
      const nos = estado.nosSim;
      for (let i = 0; i < nos.length; i += 1) {
        const a = nos[i];
        a.vx += -a.x * 0.0025;
        a.vy += -a.y * 0.0025;
        for (let j = i + 1; j < nos.length; j += 1) {
          const b = nos[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist2 = dx * dx + dy * dy + 16;
          const forca = 480 / dist2;
          const fx = dx * forca;
          const fy = dy * forca;
          a.vx -= fx;
          a.vy -= fy;
          b.vx += fx;
          b.vy += fy;
        }
      }
      for (const e of estado.arestasSim) {
        const dx = e.b.x - e.a.x;
        const dy = e.b.y - e.a.y;
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        const alvo = e.tipo === "canvas" ? 95 : 135;
        const forca = (dist - alvo) * 0.0035;
        const fx = (dx / dist) * forca;
        const fy = (dy / dist) * forca;
        e.a.vx += fx;
        e.a.vy += fy;
        e.b.vx -= fx;
        e.b.vy -= fy;
      }
      for (const n of nos) {
        n.vx *= 0.84;
        n.vy *= 0.84;
        n.x += n.vx;
        n.y += n.vy;
      }
      estado.iteracao += 1;
      if (estado.abaAtiva === "grafo") desenharGrafo();
      estado.animacaoId = requestAnimationFrame(passo);
    } else if (estado.abaAtiva === "grafo") {
      desenharGrafo();
    }
  }
  passo();
}

function obterFiltrosGrafo() {
  return {
    termo: document.getElementById("busca-grafo").value.trim().toLowerCase(),
    tipo: document.getElementById("filtro-tipo-grafo").value,
    orientadora: document.getElementById("filtro-orientadora-grafo").value,
  };
}

function noPassaFiltro(n, f) {
  if (f.tipo && n.tipo !== f.tipo) return false;
  if (f.orientadora && !n.orientadoras.includes(f.orientadora)) return false;
  if (f.termo && !`${n.id} ${n.titulo}`.toLowerCase().includes(f.termo)) return false;
  return true;
}

function desenharGrafo() {
  const canvas = document.getElementById("canvas-grafo");
  const ctx = canvas.getContext("2d");
  const w = canvas.clientWidth || 900;
  const h = 580;
  const filtros = obterFiltrosGrafo();

  ctx.clearRect(0, 0, w, h);
  ctx.save();
  ctx.translate(w / 2 + estado.camera.x, h / 2 + estado.camera.y);
  ctx.scale(estado.camera.zoom, estado.camera.zoom);

  const selecionados = new Set();
  if (estado.noSelecionado) {
    selecionados.add(estado.noSelecionado);
    for (const e of estado.arestasSim) {
      if (e.origem === estado.noSelecionado) selecionados.add(e.destino);
      if (e.destino === estado.noSelecionado) selecionados.add(e.origem);
    }
  }

  for (const e of estado.arestasSim) {
    const ativo = estado.noSelecionado && (e.origem === estado.noSelecionado || e.destino === estado.noSelecionado);
    const visivel = noPassaFiltro(e.a, filtros) && noPassaFiltro(e.b, filtros);
    if (!visivel && !ativo) continue;
    ctx.beginPath();
    ctx.moveTo(e.a.x, e.a.y);
    ctx.lineTo(e.b.x, e.b.y);
    ctx.strokeStyle = ativo
      ? "#1e4e5f"
      : e.tipo === "canvas"
      ? "rgba(109, 40, 217, 0.45)"
      : "rgba(100, 116, 139, 0.22)";
    ctx.lineWidth = ativo ? 1.8 : 0.9;
    ctx.stroke();
  }

  ctx.font = "11px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";

  for (const n of estado.nosSim) {
    const visivel = noPassaFiltro(n, filtros);
    const destaque = selecionados.has(n.id);
    const opacidade = !visivel && !destaque ? 0.12 : estado.noSelecionado && !destaque ? 0.25 : 1;

    ctx.globalAlpha = opacidade;
    ctx.beginPath();
    ctx.arc(n.x, n.y, n.raio, 0, Math.PI * 2);
    ctx.fillStyle = CORES_TIPO[n.tipo] || "#64748b";
    ctx.fill();
    if (n.id === estado.noSelecionado || n.fonte_canvas) {
      ctx.lineWidth = n.id === estado.noSelecionado ? 2.5 : 1.5;
      ctx.strokeStyle = "#111827";
      ctx.stroke();
    }
    if (estado.camera.zoom > 0.72 || n.grau >= 6 || destaque || filtros.termo) {
      ctx.fillStyle = "#1b2228";
      ctx.fillText(n.id, n.x, n.y + n.raio + 3);
    }
  }
  ctx.restore();
}

function configurarInteracoesGrafo() {
  const canvas = document.getElementById("canvas-grafo");
  let arrastando = false;
  let moveu = false;
  let inicioX = 0;
  let inicioY = 0;

  function telaParaMundo(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    return {
      x: (sx - rect.width / 2 - estado.camera.x) / estado.camera.zoom,
      y: (sy - rect.height / 2 - estado.camera.y) / estado.camera.zoom,
    };
  }

  canvas.addEventListener("pointerdown", (ev) => {
    arrastando = true;
    moveu = false;
    inicioX = ev.clientX;
    inicioY = ev.clientY;
  });

  window.addEventListener("pointermove", (ev) => {
    if (!arrastando) return;
    const dx = ev.clientX - inicioX;
    const dy = ev.clientY - inicioY;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) moveu = true;
    estado.camera.x += dx;
    estado.camera.y += dy;
    inicioX = ev.clientX;
    inicioY = ev.clientY;
    desenharGrafo();
  });

  window.addEventListener("pointerup", (ev) => {
    if (!arrastando) return;
    arrastando = false;
    if (!moveu) {
      const p = telaParaMundo(ev.clientX, ev.clientY);
      const atingido = estado.nosSim.find((n) => Math.hypot(n.x - p.x, n.y - p.y) <= n.raio + 5);
      estado.noSelecionado = atingido ? atingido.id : null;
      desenharGrafo();
      if (atingido) {
        renderizarDetalheNota(atingido.id, "detalhe-no");
      }
    }
  });

  canvas.addEventListener(
    "wheel",
    (ev) => {
      ev.preventDefault();
      const fator = ev.deltaY < 0 ? 1.12 : 0.89;
      estado.camera.zoom = Math.max(0.35, Math.min(3, estado.camera.zoom * fator));
      desenharGrafo();
    },
    { passive: false }
  );

  ["busca-grafo", "filtro-tipo-grafo", "filtro-orientadora-grafo"].forEach((id) => {
    document.getElementById(id).addEventListener("input", desenharGrafo);
    document.getElementById(id).addEventListener("change", desenharGrafo);
  });

  document.getElementById("btn-resetar-grafo").addEventListener("click", () => {
    estado.camera = { x: 0, y: 0, zoom: 1 };
    estado.noSelecionado = null;
    desenharGrafo();
  });

  window.addEventListener("resize", () => {
    if (estado.abaAtiva === "grafo") {
      redimensionarCanvas();
      desenharGrafo();
    }
  });
}

/* Perfil ativo da orientadora */
function aplicarPerfilAtivo(idPerfil) {
  estado.perfilOrientadora = idPerfil || "";
  const selectPerfil = document.getElementById("perfil-orientadora");
  if (selectPerfil && selectPerfil.value !== estado.perfilOrientadora) {
    selectPerfil.value = estado.perfilOrientadora;
  }

  if (estado.perfilOrientadora && estado.painel) {
    const nome = obterNomeOrientadora(estado.perfilOrientadora);
    const campoOrientadora = document.getElementById("campo-orientadora");
    if (campoOrientadora && nome) {
      campoOrientadora.value = nome;
    }
    estado.orientadoraAtiva = estado.perfilOrientadora;
    renderizarOrientadoras();
  }
}

function configurarPerfilAtivo() {
  const selectPerfil = document.getElementById("perfil-orientadora");
  if (!selectPerfil) return;

  try {
    const salvo = localStorage.getItem(PERFIL_KEY) || "";
    if (salvo) aplicarPerfilAtivo(salvo);
  } catch {
    // Ignorar falha de armazenamento local.
  }

  selectPerfil.addEventListener("change", () => {
    const valor = selectPerfil.value;
    try {
      localStorage.setItem(PERFIL_KEY, valor);
    } catch {
      // Ignorar.
    }
    aplicarPerfilAtivo(valor);
  });
}

function abrirFormularioParecer({ alvo = "", projeto = "", tipo = "", orientadora = "" } = {}) {
  if (orientadora) {
    document.getElementById("campo-orientadora").value = orientadora;
  } else if (estado.perfilOrientadora) {
    document.getElementById("campo-orientadora").value = obterNomeOrientadora(estado.perfilOrientadora);
  }
  if (projeto) document.getElementById("campo-projeto").value = projeto;
  if (tipo) document.getElementById("campo-tipo").value = tipo;
  if (alvo) document.getElementById("campo-alvo").value = alvo;

  alternarAba("parecer");
  const campoMsg = document.getElementById("campo-mensagem");
  if (campoMsg) {
    campoMsg.focus();
  }
}

/* Enviados recentemente (neste navegador) */
function lerEnviadosSessao() {
  try {
    const bruto = JSON.parse(localStorage.getItem(ENVIADOS_SESSAO_KEY) || "[]");
    return Array.isArray(bruto) ? bruto : [];
  } catch {
    return [];
  }
}

function guardarEnviadosSessao(lista) {
  try {
    localStorage.setItem(ENVIADOS_SESSAO_KEY, JSON.stringify(lista.slice(0, 20)));
  } catch {
    // Ignorar quota excedida.
  }
}

function renderizarEnviadosSessao() {
  const bloco = document.getElementById("bloco-enviados-sessao");
  const listaDiv = document.getElementById("lista-enviados-sessao");
  const sincronizados = estado.painel?.pareceres || [];

  // Remove automaticamente itens que já constam no painel sincronizado.
  const pendentes = lerEnviadosSessao().filter((item) => {
    return !sincronizados.some(
      (s) =>
        s.data === item.data &&
        s.alvo.toLowerCase() === item.alvo.toLowerCase() &&
        s.orientadora === item.orientadora
    );
  });

  if (pendentes.length === 0) {
    bloco.hidden = true;
    listaDiv.innerHTML = "";
    return;
  }

  bloco.hidden = false;
  listaDiv.innerHTML = pendentes
    .map(
      (p) => `
      <div class="card-parecer card-parecer-sessao">
        <div class="card-parecer-topo">
          <strong>${escaparHtml(p.alvo)}</strong>
          <span class="selo-estado estado-pendente-sync">A aguardar sincronização</span>
        </div>
        <div class="card-parecer-meta">
          ${escaparHtml(p.orientadora)} · <code>${escaparHtml(p.projeto)}</code> ·
          ${escaparHtml(ROTULOS_TIPO_PARECER[p.tipo] || p.tipo)} · ${escaparHtml(p.data)}
        </div>
        <p class="card-parecer-texto">${escaparHtml(p.mensagem)}</p>
      </div>`
    )
    .join("");
}

/* Histórico de pareceres e respostas (sincronizado do Obsidian) */
function renderizarHistoricoPareceres() {
  const todos = estado.painel?.pareceres || [];
  const abaBtn = document.getElementById("aba-parecer");
  if (abaBtn) {
    abaBtn.textContent = todos.length > 0 ? `Comunicação (${todos.length})` : "Comunicação e pareceres";
  }

  const termo = document.getElementById("busca-historico").value.trim().toLowerCase();
  const orientadora = document.getElementById("filtro-hist-orientadora").value;
  const projeto = document.getElementById("filtro-hist-projeto").value;
  const estadoFiltro = document.getElementById("filtro-hist-estado").value;

  const filtrados = todos.filter((p) => {
    if (orientadora && p.orientadora_id !== orientadora) return false;
    if (projeto && p.projeto !== projeto) return false;
    if (estadoFiltro && p.estado !== estadoFiltro) return false;
    if (termo) {
      const texto = `${p.alvo} ${p.orientadora} ${p.projeto} ${p.comentario} ${p.resposta}`.toLowerCase();
      if (!texto.includes(termo)) return false;
    }
    return true;
  });

  document.getElementById("contagem-historico").textContent =
    todos.length === 0
      ? "Sem pareceres sincronizados ainda."
      : `A mostrar ${filtrados.length} de ${todos.length} pareceres.`;

  const container = document.getElementById("lista-historico-pareceres");
  if (filtrados.length === 0) {
    container.innerHTML = `<p class="texto-suave">${
      todos.length === 0
        ? "Os pareceres enviados e arquivados em Feedback/ aparecerão aqui após a próxima atualização do painel."
        : "Nenhum parecer corresponde aos filtros selecionados."
    }</p>`;
    return;
  }

  container.innerHTML = filtrados
    .map((p) => {
      const classeEstado = `estado-${escaparHtml(p.estado || "recebido")}`;
      const rotuloEstado = ROTULOS_ESTADO_PARECER[p.estado] || p.estado || "Recebido";
      const blocoResposta = p.resposta
        ? `<div class="resposta-investigador">
             <strong>Resposta do investigador</strong>
             <div>${escaparHtml(p.resposta).replace(/\n/g, "<br>")}</div>
           </div>`
        : `<p class="texto-suave" style="margin-bottom:0"><em>A aguardar resposta do investigador.</em></p>`;

      return `
        <article class="card-parecer">
          <div class="card-parecer-topo">
            <strong>${escaparHtml(p.alvo)}</strong>
            <span class="selo-estado ${classeEstado}">${escaparHtml(rotuloEstado)}</span>
          </div>
          <div class="card-parecer-meta">
            ${escaparHtml(p.orientadora)} · <code>${escaparHtml(p.projeto)}</code> ·
            ${escaparHtml(ROTULOS_TIPO_PARECER[p.tipo] || p.tipo)} · ${escaparHtml(p.data || "sem data")}
          </div>
          <p class="card-parecer-texto">${escaparHtml(p.comentario)}</p>
          ${blocoResposta}
        </article>`;
    })
    .join("");
}

/* Formulário de parecer, exportação Markdown, cópia e email */
function obterDadosFormulario() {
  return {
    orientadora: document.getElementById("campo-orientadora").value,
    projeto: document.getElementById("campo-projeto").value,
    tipo: document.getElementById("campo-tipo").value,
    alvo: document.getElementById("campo-alvo").value.trim() || "geral",
    mensagem: document.getElementById("campo-mensagem").value.trim(),
    data: new Date().toISOString().slice(0, 10),
  };
}

function formatarResumoTexto(d) {
  return [
    `Parecer · ${d.alvo}`,
    `Data: ${d.data}`,
    `Autor: ${d.orientadora}`,
    `Projeto: ${d.projeto}`,
    `Tipo: ${ROTULOS_TIPO_PARECER[d.tipo] || d.tipo}`,
    "",
    d.mensagem,
  ].join("\n");
}

function configurarFormulario() {
  const form = document.getElementById("form-parecer");
  const status = document.getElementById("status-parecer");
  const campos = ["campo-orientadora", "campo-projeto", "campo-tipo", "campo-alvo", "campo-mensagem"];

  try {
    const salvo = JSON.parse(localStorage.getItem(RASCUNHO_KEY) || "null");
    if (salvo) {
      campos.forEach((id) => {
        if (salvo[id]) document.getElementById(id).value = salvo[id];
      });
    }
  } catch {
    // Ignorar falha de armazenamento local.
  }

  campos.forEach((id) => {
    document.getElementById(id).addEventListener("input", () => {
      const dados = {};
      campos.forEach((k) => {
        dados[k] = document.getElementById(k).value;
      });
      try {
        localStorage.setItem(RASCUNHO_KEY, JSON.stringify(dados));
      } catch {
        // Ignorar quota excedida.
      }
    });
  });

  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const dadosEnviados = obterDadosFormulario();
    if (!dadosEnviados.mensagem) {
      status.textContent = "Escreva o texto do parecer antes de enviar.";
      return;
    }

    status.textContent = "A enviar parecer...";
    try {
      const body = new URLSearchParams(new FormData(form)).toString();
      const resp = await fetch("/", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body,
      });
      if (!resp.ok) {
        throw new Error(`HTTP ${resp.status}`);
      }

      const anteriores = lerEnviadosSessao();
      anteriores.unshift(dadosEnviados);
      guardarEnviadosSessao(anteriores);
      renderizarEnviadosSessao();

      document.getElementById("campo-alvo").value = "";
      document.getElementById("campo-mensagem").value = "";
      status.textContent =
        "Parecer registado com sucesso no Netlify Forms. Ficou visível abaixo em 'Enviados recentemente' até à próxima sincronização.";
      try {
        localStorage.removeItem(RASCUNHO_KEY);
      } catch {
        // Ignorar.
      }
    } catch (err) {
      status.textContent =
        `Não foi possível enviar ao servidor (${err.message}). Se estiver a abrir localmente, use "Exportar (.md)", "Copiar resumo" ou "Enviar por email".`;
    }
  });

  document.getElementById("btn-exportar-md").addEventListener("click", exportarParecerMarkdown);

  document.getElementById("btn-copiar-parecer").addEventListener("click", async () => {
    const d = obterDadosFormulario();
    if (!d.mensagem) {
      status.textContent = "Escreva o texto do parecer antes de copiar.";
      return;
    }
    try {
      await navigator.clipboard.writeText(formatarResumoTexto(d));
      status.textContent = "Resumo do parecer copiado para a área de transferência.";
    } catch {
      status.textContent = "Não foi possível copiar automaticamente. Use 'Exportar (.md)'.";
    }
  });

  document.getElementById("btn-email-parecer").addEventListener("click", () => {
    const d = obterDadosFormulario();
    if (!d.mensagem) {
      status.textContent = "Escreva o texto do parecer antes de abrir o email.";
      return;
    }
    const assunto = `[RELIA · Parecer] ${d.alvo} (${d.projeto})`;
    const corpo = formatarResumoTexto(d);
    const mailto = `mailto:?subject=${encodeURIComponent(assunto)}&body=${encodeURIComponent(corpo)}`;
    window.location.href = mailto;
    status.textContent = "A abrir o cliente de email com o parecer pré-preenchido.";
  });

  document.getElementById("btn-limpar-sessao").addEventListener("click", () => {
    guardarEnviadosSessao([]);
    renderizarEnviadosSessao();
  });

  ["busca-historico", "filtro-hist-orientadora", "filtro-hist-projeto", "filtro-hist-estado"].forEach((id) => {
    document.getElementById(id).addEventListener("input", renderizarHistoricoPareceres);
    document.getElementById(id).addEventListener("change", renderizarHistoricoPareceres);
  });
}

function exportarParecerMarkdown() {
  const d = obterDadosFormulario();

  if (!d.mensagem) {
    document.getElementById("status-parecer").textContent = "Escreva o texto do parecer antes de exportar.";
    return;
  }

  const slug = d.alvo.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "nota";
  const conteudo = [
    "---",
    `id_origem: 'export-${d.data}-${slug}'`,
    `data: '${d.data}'`,
    `orientadora: '${d.orientadora}'`,
    `projeto: '${d.projeto}'`,
    `tipo: '${d.tipo}'`,
    `alvo: '${d.alvo}'`,
    "estado: 'recebido'",
    "---",
    "",
    `# Parecer · ${d.alvo}`,
    "",
    `**Autor:** ${d.orientadora}  `,
    `**Projeto:** \`${d.projeto}\`  `,
    `**Tipo:** ${d.tipo}`,
    "",
    "## Comentário da orientação",
    "",
    d.mensagem,
    "",
    "## Resposta do investigador",
    "",
    "<!-- Escreva aqui a sua resposta e atualize o estado no frontmatter -->",
    "",
  ].join("\n");

  const blob = new Blob([conteudo], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `parecer-${d.data}-${slug}.md`;
  a.click();
  URL.revokeObjectURL(url);
  document.getElementById("status-parecer").textContent =
    `Ficheiro descarregado: parecer-${d.data}-${slug}.md`;
}

/* Guia de ajuda e registo de versões */
const ROTULOS_TIPO_VERSAO = {
  melhoria: "Melhoria",
  funcionalidade: "Nova funcionalidade",
  correcao: "Correção",
  lancamento: "Lançamento",
};

function renderizarVersoes() {
  const versoes = estado.versoes || [];
  const badge = document.getElementById("badge-versao");
  if (badge && versoes.length > 0) {
    badge.textContent = versoes[0].versao;
  }

  const contagem = document.getElementById("contagem-versoes");
  if (contagem) {
    contagem.textContent =
      versoes.length > 0 ? `${versoes.length} versões registadas.` : "Sem versões registadas.";
  }

  const lista = document.getElementById("lista-versoes");
  if (!lista) return;
  if (versoes.length === 0) {
    lista.innerHTML = `<p class="texto-suave">O registo de versões não está disponível neste momento.</p>`;
    return;
  }

  lista.innerHTML = versoes
    .map(
      (v) => `
      <article class="item-versao ${v.destaque ? "destaque" : ""}">
        <div class="item-versao-topo">
          <span class="tag-versao">${escaparHtml(v.versao)}</span>
          <span class="selo">${escaparHtml(ROTULOS_TIPO_VERSAO[v.tipo] || v.tipo || "Atualização")}</span>
          <span class="item-versao-data">${escaparHtml(v.data || "")}</span>
        </div>
        <h3>${escaparHtml(v.titulo || "")}</h3>
        <ul>
          ${(v.itens || []).map((item) => `<li>${escaparHtml(item)}</li>`).join("")}
        </ul>
      </article>`
    )
    .join("");
}

function configurarNavegacaoAjuda() {
  const abrirVersoes = () => {
    alternarAba("ajuda");
    const secao = document.getElementById("secao-versoes");
    if (secao) secao.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const badge = document.getElementById("badge-versao");
  if (badge) badge.addEventListener("click", abrirVersoes);

  const linkRodape = document.getElementById("link-rodape-versoes");
  if (linkRodape) linkRodape.addEventListener("click", () => alternarAba("ajuda"));

  document.querySelectorAll("[data-ir-aba]").forEach((btn) => {
    btn.addEventListener("click", () => {
      alternarAba(btn.dataset.irAba);
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  });
}

async function iniciar() {
  document.querySelectorAll(".aba").forEach((btn) => {
    btn.addEventListener("click", () => alternarAba(btn.dataset.aba));
  });
  configurarNavegacaoAjuda();

  try {
    const [respPainel, respGrafo, respVersoes] = await Promise.all([
      fetch("data/painel.json"),
      fetch("data/grafo.json"),
      fetch("data/versoes.json").catch(() => null),
    ]);
    if (!respPainel.ok || !respGrafo.ok) {
      throw new Error("Ficheiros data/painel.json ou data/grafo.json indisponíveis.");
    }
    estado.painel = await respPainel.json();
    estado.grafo = await respGrafo.json();
    if (respVersoes && respVersoes.ok) {
      estado.versoes = await respVersoes.json();
    }
    estado.painel.notas.forEach((n) => estado.notasPorId.set(n.id, n));

    renderizarVisaoGeral();
    renderizarOrientadoras();
    popularFiltrosCatalogo();
    renderizarCatalogo();
    inicializarGrafo();
    configurarFormulario();
    configurarPerfilAtivo();
    renderizarEnviadosSessao();
    renderizarHistoricoPareceres();
    renderizarVersoes();

    ["busca-catalogo", "filtro-eixo", "filtro-pergunta", "filtro-orientadora-cat"].forEach((id) => {
      document.getElementById(id).addEventListener("input", renderizarCatalogo);
      document.getElementById(id).addEventListener("change", renderizarCatalogo);
    });
  } catch (err) {
    mostrarErro(
      `Erro ao carregar os dados da Mesa de Orientação: ${err.message}. ` +
      "Execute python scripts/gerar_mesa_orientacao.py e abra a pasta dist/ através de um servidor HTTP local."
    );
  }
}

iniciar();
