// Admin: aba Jogos (cadastro, resultados, exclusão e escudos).
import { escapeHtml } from "../../core/dom.js";
import { formatDataHora, dataHoraMs } from "../../core/date.js";
import { excluirJogo, salvarJogo, listarJogos, excluirJogos, excluirTodosJogos, cadastrarJogo } from "../../services/jogos.js";
import { lerRodada } from "../../features/planilha.js";
import { slugTime, corTime, iniciaisTime, arquivoEscudo, urlEscudo } from "../../features/teams.js";
import { mostrarCarregando } from "../../core/loading.js";
import { showGlobalMessage, lerPlacar } from "./comum.js";

// ---------- Jogos ----------
export const formJogo = document.getElementById("formJogo");
const listaJogosProximos = document.getElementById("listaJogosProximos");
const listaJogosAguardando = document.getElementById("listaJogosAguardando");
const listaJogosFinalizados = document.getElementById("listaJogosFinalizados");
const jogosProximosEmptyMsg = document.getElementById("jogosProximosEmptyMsg");
const jogosAguardandoEmptyMsg = document.getElementById("jogosAguardandoEmptyMsg");
const jogosFinalizadosEmptyMsg = document.getElementById("jogosFinalizadosEmptyMsg");
const contagemJogosProximos = document.getElementById("contagemJogosProximos");
const contagemJogosAguardando = document.getElementById("contagemJogosAguardando");
const contagemJogosFinalizados = document.getElementById("contagemJogosFinalizados");

export function toDatetimeLocalValue(value) {
  const dt = typeof value?.toDate === "function" ? value.toDate() : new Date(value);
  if (isNaN(dt.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
}

// Salvar/lançar resultado: salvarJogo() em js/services/jogos.js
// (marca como finalizado e grava os pontos de cada palpite).

function criarLinhaJogo(docId, data, editing) {
  const tr = document.createElement("tr");
  const placar = data.finalizado
    ? `${escapeHtml(data.placarCasa)} x ${escapeHtml(data.placarFora)}`
    : "Pendente";

  if (!editing) {
    tr.innerHTML = `
      <td><input type="checkbox" class="jogo-checkbox" data-id="${docId}"></td>
      <td>${data.rodada ? escapeHtml(data.rodada) : "-"}</td>
      <td>${escapeHtml(data.timeCasa)}</td>
      <td>${escapeHtml(data.timeFora)}</td>
      <td>${formatDataHora(data.dataHora)}</td>
      <td>${placar}</td>
      <td>
        <button type="button" class="edit-jogo-btn">Editar</button>
        <button type="button" class="delete-jogo-btn">Excluir</button>
      </td>
    `;

    tr.querySelector(".edit-jogo-btn").addEventListener("click", () => {
      tr.replaceWith(criarLinhaJogo(docId, data, true));
    });

    const deleteBtn = tr.querySelector(".delete-jogo-btn");
    deleteBtn.addEventListener("click", async () => {
      const confirmado = confirm(
        `Excluir o jogo ${data.timeCasa} x ${data.timeFora}? Os palpites já feitos para esse jogo também serão excluídos. Essa ação não pode ser desfeita.`
      );
      if (!confirmado) return;

      deleteBtn.disabled = true;
      try {
        await excluirJogo(docId);
        showGlobalMessage("Jogo e palpites relacionados excluídos com sucesso.", "success");
        loadJogos();
      } catch (err) {
        console.error(err);
        showGlobalMessage("Erro ao excluir jogo: " + err.message, "error");
        deleteBtn.disabled = false;
      }
    });

    return tr;
  }

  tr.innerHTML = `
    <td></td>
    <td><input type="number" min="1" max="99" step="1" class="placar-input" data-campo="rodada" value="${data.rodada ? escapeHtml(data.rodada) : ""}"></td>
    <td><input type="text" class="edit-input" data-campo="timeCasa" value="${escapeHtml(data.timeCasa)}"></td>
    <td><input type="text" class="edit-input" data-campo="timeFora" value="${escapeHtml(data.timeFora)}"></td>
    <td><input type="datetime-local" class="edit-input" data-campo="dataHora" value="${toDatetimeLocalValue(data.dataHora)}"></td>
    <td>
      <input type="number" min="0" max="99" step="1" class="placar-input" data-placar-casa value="${data.finalizado ? escapeHtml(data.placarCasa) : ""}">
      x
      <input type="number" min="0" max="99" step="1" class="placar-input" data-placar-fora value="${data.finalizado ? escapeHtml(data.placarFora) : ""}">
    </td>
    <td>
      <button type="button" class="save-edit-btn">Salvar</button>
      <button type="button" class="cancel-edit-btn">Cancelar</button>
    </td>
  `;

  const inputCasa = tr.querySelector('[data-campo="timeCasa"]');
  const inputFora = tr.querySelector('[data-campo="timeFora"]');
  const inputDataHora = tr.querySelector('[data-campo="dataHora"]');
  const inputRodada = tr.querySelector('[data-campo="rodada"]');
  const inputPlacarCasa = tr.querySelector('[data-placar-casa]');
  const inputPlacarFora = tr.querySelector('[data-placar-fora]');
  const saveBtn = tr.querySelector(".save-edit-btn");
  const cancelBtn = tr.querySelector(".cancel-edit-btn");

  cancelBtn.addEventListener("click", () => {
    tr.replaceWith(criarLinhaJogo(docId, data, false));
  });

  saveBtn.addEventListener("click", async () => {
    const timeCasa = inputCasa.value.trim();
    const timeFora = inputFora.value.trim();
    const dataHoraValor = inputDataHora.value;

    if (!timeCasa || !timeFora || !dataHoraValor) {
      showGlobalMessage("Preencha time da casa, visitante e data/hora.", "error");
      return;
    }

    const dataHoraDate = new Date(dataHoraValor);
    if (isNaN(dataHoraDate.getTime())) {
      showGlobalMessage("Data/hora inválida.", "error");
      return;
    }

    const rodada = lerRodada(inputRodada.value);
    if (rodada === undefined) {
      showGlobalMessage("Rodada inválida: use um número de 1 a 99 ou deixe em branco.", "error");
      return;
    }

    const placarCasaVal = inputPlacarCasa.value;
    const placarForaVal = inputPlacarFora.value;
    const algumPlacarPreenchido = placarCasaVal !== "" || placarForaVal !== "";
    const ambosPlacaresPreenchidos = placarCasaVal !== "" && placarForaVal !== "";

    if (algumPlacarPreenchido && !ambosPlacaresPreenchidos) {
      showGlobalMessage("Preencha o placar dos dois times ou deixe os dois em branco.", "error");
      return;
    }

    let placarCasa = null;
    let placarFora = null;
    if (ambosPlacaresPreenchidos) {
      placarCasa = lerPlacar(placarCasaVal);
      placarFora = lerPlacar(placarForaVal);
      if (placarCasa === null || placarFora === null) {
        showGlobalMessage("Placar inválido: use números inteiros de 0 a 99.", "error");
        return;
      }
    }

    saveBtn.disabled = true;
    try {
      await salvarJogo(docId, {
        timeCasa,
        timeFora,
        dataHora: dataHoraDate,
        rodada,
        placarCasa,
        placarFora
      });
      showGlobalMessage(
        ambosPlacaresPreenchidos ? "Jogo e resultado salvos com sucesso." : "Jogo atualizado com sucesso.",
        "success"
      );
      loadJogos();
    } catch (err) {
      console.error(err);
      showGlobalMessage("Erro ao atualizar jogo: " + err.message, "error");
      saveBtn.disabled = false;
    }
  });

  return tr;
}

export async function loadJogos() {
  // Já vem em ordem de data. O formato { id, data() } mantém o resto da função como era.
  const docsOrdenados = (await listarJogos()).map(({ id, data }) => ({ id, data: () => data }));

  const agoraMs = Date.now();
  const docsProximos = docsOrdenados.filter(
    (docSnap) => !docSnap.data().finalizado && dataHoraMs(docSnap.data().dataHora) >= agoraMs
  );
  const docsAguardando = docsOrdenados
    .filter((docSnap) => !docSnap.data().finalizado && dataHoraMs(docSnap.data().dataHora) < agoraMs)
    .reverse();
  const docsFinalizados = docsOrdenados.filter((docSnap) => docSnap.data().finalizado).reverse();

  listaJogosProximos.innerHTML = "";
  listaJogosAguardando.innerHTML = "";
  listaJogosFinalizados.innerHTML = "";
  jogosProximosEmptyMsg.style.display = docsProximos.length === 0 ? "block" : "none";
  jogosAguardandoEmptyMsg.style.display = docsAguardando.length === 0 ? "block" : "none";
  jogosFinalizadosEmptyMsg.style.display = docsFinalizados.length === 0 ? "block" : "none";
  contagemJogosProximos.textContent = `(${docsProximos.length})`;
  contagemJogosAguardando.textContent = `(${docsAguardando.length})`;
  contagemJogosFinalizados.textContent = `(${docsFinalizados.length})`;

  const selecionarTodosJogosCb = document.getElementById("selecionarTodosJogos");
  if (selecionarTodosJogosCb) selecionarTodosJogosCb.checked = false;

  docsProximos.forEach((docSnap) => {
    listaJogosProximos.appendChild(criarLinhaJogo(docSnap.id, docSnap.data(), false));
  });
  docsAguardando.forEach((docSnap) => {
    listaJogosAguardando.appendChild(criarLinhaJogo(docSnap.id, docSnap.data(), false));
  });
  docsFinalizados.forEach((docSnap) => {
    listaJogosFinalizados.appendChild(criarLinhaJogo(docSnap.id, docSnap.data(), false));
  });

  renderEscudos(docsOrdenados.map((d) => d.data()));
}

// ---------- Escudos ----------
// Regra do nome do arquivo em js/features/teams.js: "São Paulo" → assets/escudos/sao-paulo.png
function renderEscudos(jogos) {
  const lista = document.getElementById("listaEscudos");
  const porSlug = new Map();
  jogos.forEach((j) => {
    [j.timeCasa, j.timeFora].forEach((nome) => {
      const slug = slugTime(nome);
      if (slug && !porSlug.has(slug)) porSlug.set(slug, nome);
    });
  });
  const times = [...porSlug.entries()].sort((a, b) => a[1].localeCompare(b[1], "pt-BR"));

  document.getElementById("escudosEmptyMsg").style.display = times.length === 0 ? "block" : "none";
  lista.innerHTML = "";
  let encontrados = 0;
  const contagem = document.getElementById("contagemEscudos");
  const atualizarContagem = () => { contagem.textContent = `(${encontrados} de ${times.length})`; };
  atualizarContagem();

  times.forEach(([slug, nome]) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><span class="escudo" style="background:${corTime(nome)}">${escapeHtml(iniciaisTime(nome))}</span></td>
      <td>${escapeHtml(nome)}</td>
      <td><code class="arquivo-escudo">${escapeHtml(arquivoEscudo(nome))}</code></td>
      <td><span class="badge pending">Verificando…</span></td>
    `;
    const img = new Image();
    img.alt = "";
    img.onload = () => {
      tr.querySelector(".escudo").appendChild(img);
      tr.lastElementChild.innerHTML = '<span class="badge ok">Encontrado</span>';
      encontrados++;
      atualizarContagem();
    };
    img.onerror = () => {
      tr.lastElementChild.innerHTML = '<span class="badge pending">Faltando</span>';
    };
    img.src = urlEscudo(nome);
    lista.appendChild(tr);
  });
}

const selecionarTodosJogos = document.getElementById("selecionarTodosJogos");
selecionarTodosJogos.addEventListener("change", () => {
  document.querySelectorAll(".jogo-checkbox").forEach((cb) => {
    cb.checked = selecionarTodosJogos.checked;
  });
});

const excluirSelecionadosJogosBtn = document.getElementById("excluirSelecionadosJogosBtn");
excluirSelecionadosJogosBtn.addEventListener("click", async () => {
  const idsSelecionados = Array.from(document.querySelectorAll(".jogo-checkbox:checked")).map(
    (cb) => cb.dataset.id
  );

  if (idsSelecionados.length === 0) {
    showGlobalMessage("Selecione ao menos um jogo para excluir.", "error");
    return;
  }

  const confirmado = confirm(
    `Excluir ${idsSelecionados.length} jogo(s) selecionado(s)? Os palpites relacionados também serão excluídos. Essa ação não pode ser desfeita.`
  );
  if (!confirmado) return;

  const pararCarregando = mostrarCarregando(excluirSelecionadosJogosBtn, "Excluindo…");
  try {
    await excluirJogos(idsSelecionados);

    showGlobalMessage(`${idsSelecionados.length} jogo(s) e seus palpites foram excluídos.`, "success");
    loadJogos();
  } catch (err) {
    console.error(err);
    showGlobalMessage("Erro ao excluir jogos selecionados: " + err.message, "error");
  } finally {
    pararCarregando();
  }
});

const excluirTodosJogosBtn = document.getElementById("excluirTodosJogosBtn");
excluirTodosJogosBtn.addEventListener("click", async () => {
  const confirmado = confirm(
    "Excluir TODOS os jogos cadastrados? Todos os palpites relacionados também serão excluídos. Essa ação não pode ser desfeita."
  );
  if (!confirmado) return;

  const pararCarregando = mostrarCarregando(excluirTodosJogosBtn, "Excluindo…");
  try {
    const total = await excluirTodosJogos();
    if (total === 0) {
      showGlobalMessage("Não há jogos cadastrados para excluir.", "info");
      return;
    }
    showGlobalMessage(`${total} jogo(s) e seus palpites foram excluídos.`, "success");
    loadJogos();
  } catch (err) {
    console.error(err);
    showGlobalMessage("Erro ao excluir jogos: " + err.message, "error");
  } finally {
    pararCarregando();
  }
});

// Cadastro manual de um jogo (formulário no topo da aba Jogos)
formJogo.addEventListener("submit", async (e) => {
  e.preventDefault();
  const timeCasa = document.getElementById("jogoTimeCasa").value.trim();
  const timeFora = document.getElementById("jogoTimeFora").value.trim();
  const dataHora = document.getElementById("jogoDataHora").value;
  const rodada = lerRodada(document.getElementById("jogoRodada").value);

  if (!timeCasa || !timeFora || !dataHora) return;
  if (rodada === undefined) {
    showGlobalMessage("Rodada inválida: use um número de 1 a 99 ou deixe em branco.", "error");
    return;
  }

  const dataHoraDate = new Date(dataHora);
  if (isNaN(dataHoraDate.getTime())) {
    showGlobalMessage("Data/hora inválida.", "error");
    return;
  }

  try {
    await cadastrarJogo({ timeCasa, timeFora, dataHora: dataHoraDate, rodada });
    formJogo.reset();
    showGlobalMessage("Jogo cadastrado com sucesso.", "success");
    loadJogos();
  } catch (err) {
    console.error(err);
    showGlobalMessage("Erro ao cadastrar jogo: " + err.message, "error");
  }
});
