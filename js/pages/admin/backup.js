// Admin: backup de tudo em uma planilha Excel.
import { CATEGORIAS, categoriaDoPalpite } from "../../features/scoring.js";
import { mostrarCarregando } from "../../core/loading.js";
import { listarUsuariosComEmail } from "../../services/usuarios.js";
import { listarJogos } from "../../services/jogos.js";
import { listarTodosPalpites } from "../../services/palpites.js";
import { listarPerguntas, listarRespostas } from "../../services/bonus.js";
import { dataHoraMs, formatDataHora } from "../../core/date.js";
import { montarRanking } from "../../features/ranking.js";
import { showGlobalMessage, estado } from "./comum.js";
import { loadPagamentos, jaLogou } from "./participantes.js";

// ---------- Exportar tudo para Excel (backup) ----------
const exportarBtn = document.getElementById("exportarBtn");

function tipoAcertoTexto(p, jogo) {
  if (!jogo?.finalizado) return "";
  return CATEGORIAS[categoriaDoPalpite({ casa: jogo.placarCasa, fora: jogo.placarFora }, { casa: p.placarCasa, fora: p.placarFora })].nome;
}

exportarBtn.addEventListener("click", async () => {
  if (typeof XLSX === "undefined") {
    showGlobalMessage("A biblioteca de planilhas não carregou. Recarregue a página e tente de novo.", "error");
    return;
  }
  const pararCarregando = mostrarCarregando(exportarBtn, "Gerando backup…");
  try {
    const [usuariosLista, jogosLista, palpitesLista] = await Promise.all([
      listarUsuariosComEmail(),
      listarJogos(),
      listarTodosPalpites()
    ]);
    let perguntasLista = null, respostasLista = null;
    try {
      [perguntasLista, respostasLista] = await Promise.all([
        listarPerguntas(),
        listarRespostas()
      ]);
    } catch (err) {
      console.warn("Bônus indisponível na exportação:", err);
    }
    await loadPagamentos();

    const usuarios = new Map();
    usuariosLista.forEach(({ id, data }) => usuarios.set(id, data));
    const nomeDe = (uid) => usuarios.get(uid)?.nome || usuarios.get(uid)?.email || uid;

    const jogos = new Map();
    jogosLista.forEach(({ id, data }) => jogos.set(id, data));
    const jogosOrdenados = [...jogos.entries()].sort((a, b) => dataHoraMs(a[1].dataHora) - dataHoraMs(b[1].dataHora));
    const descJogo = (j) => j ? `${j.timeCasa} x ${j.timeFora}` : "(jogo excluído)";
    const dataDe = (v) => (dataHoraMs(v) ? formatDataHora(v).replace(",", "") : "");

    const perguntas = new Map();
    perguntasLista?.forEach((p) => perguntas.set(p.id, p));
    const respostas = respostasLista ? respostasLista.map((r) => r.data) : [];

    // Ranking geral: mesma regra da página do participante (js/features/ranking.js)
    const nomesRanking = new Map();
    usuarios.forEach((u, uid) => nomesRanking.set(uid, { nome: nomeDe(uid) }));
    const ranking = montarRanking({
      usuarios: nomesRanking,
      palpites: palpitesLista.map((p) => p.data),
      respostasBonus: respostas,
      jogos,
      filtro: "geral"
    });

    const wb = XLSX.utils.book_new();
    const addAba = (nome, linhas, larguras) => {
      const ws = XLSX.utils.json_to_sheet(linhas.length ? linhas : [{ "(vazio)": "" }]);
      if (larguras) ws["!cols"] = larguras.map((w) => ({ wch: w }));
      XLSX.utils.book_append_sheet(wb, ws, nome);
    };

    addAba("Ranking", ranking.map((r) => ({
      "Posição": r.posicao, "Participante": r.nome, "Pontos": r.pontos,
      "Pontos de bônus": r.pontosBonus, "Placar exato": r.acertosExatos, "Acertos de resultado": r.acertosResultado
    })), [8, 28, 8, 14, 12, 18]);

    addAba("Participantes", [...usuarios.entries()]
      .sort((a, b) => nomeDe(a[0]).localeCompare(nomeDe(b[0]), "pt-BR"))
      .map(([uid, u]) => ({
        "Nome": u.nome || "", "Email": u.email || "",
        "Perfil": u.role === "admin" ? "Administrador" : "Participante",
        "Já logou": jaLogou(u) ? "Sim" : "Não",
        "Pago": estado.pagamentosDisponivel ? (estado.pagamentos.get(uid) ? "Sim" : "Não") : ""
      })), [28, 32, 14, 10, 8]);

    addAba("Jogos", jogosOrdenados.map(([, j]) => ({
      "Rodada": j.rodada ?? "", "Data/Hora": dataDe(j.dataHora),
      "Casa": j.timeCasa, "Visitante": j.timeFora,
      "Placar casa": j.finalizado ? j.placarCasa : "", "Placar visitante": j.finalizado ? j.placarFora : "",
      "Finalizado": j.finalizado ? "Sim" : "Não"
    })), [8, 18, 22, 22, 11, 15, 11]);

    const ordemJogo = new Map(jogosOrdenados.map(([id], i) => [id, i]));
    addAba("Palpites", palpitesLista.map((p) => p.data)
      .sort((a, b) => (ordemJogo.get(a.gameId) ?? 1e9) - (ordemJogo.get(b.gameId) ?? 1e9) ||
        nomeDe(a.userId).localeCompare(nomeDe(b.userId), "pt-BR"))
      .map((p) => {
        const j = jogos.get(p.gameId);
        return {
          "Participante": nomeDe(p.userId), "Rodada": j?.rodada ?? "", "Data/Hora": j ? dataDe(j.dataHora) : "",
          "Jogo": descJogo(j), "Palpite": `${p.placarCasa} x ${p.placarFora}`,
          "Resultado": j?.finalizado ? `${j.placarCasa} x ${j.placarFora}` : "",
          "Pontos": j?.finalizado ? (Number(p.pontos) || 0) : "", "Tipo": tipoAcertoTexto(p, j)
        };
      }), [24, 8, 18, 34, 9, 10, 8, 13]);

    if (perguntasLista) {
      addAba("Bônus", respostas
        .sort((a, b) => (perguntas.get(a.perguntaId)?.texto || "").localeCompare(perguntas.get(b.perguntaId)?.texto || "", "pt-BR") ||
          nomeDe(a.userId).localeCompare(nomeDe(b.userId), "pt-BR"))
        .map((r) => ({
          "Pergunta": perguntas.get(r.perguntaId)?.texto || "(pergunta excluída)",
          "Participante": nomeDe(r.userId), "Resposta": r.resposta,
          "Acertou": typeof r.pontos === "number" ? (r.acertou ? "Sim" : "Não") : "Não corrigida",
          "Pontos": typeof r.pontos === "number" ? r.pontos : ""
        })), [34, 24, 24, 14, 8]);
    }

    const hoje = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    XLSX.writeFile(wb, `bolao-backup-${hoje.getFullYear()}-${pad(hoje.getMonth() + 1)}-${pad(hoje.getDate())}.xlsx`);
    showGlobalMessage("Backup gerado. Confira a pasta de downloads.", "success");
  } catch (err) {
    console.error(err);
    showGlobalMessage("Erro ao gerar o backup: " + err.message, "error");
  } finally {
    pararCarregando();
  }
});
