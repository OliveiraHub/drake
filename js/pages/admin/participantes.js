// Admin: aba Participantes (lista, cadastro, pagamentos e e-mails).
import { listarPagamentos, marcarPagamento } from "../../services/pagamentos.js";
import { listarUsuariosComEmail, moverEmailsParaContatos, excluirParticipante, renomearUsuario, cadastrarParticipante } from "../../services/usuarios.js";
import { mostrarCarregando } from "../../core/loading.js";
import { escapeHtml } from "../../core/dom.js";
import { traduzirErroAuth } from "../../core/notifications.js";
import { initializeApp, deleteApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { firebaseConfig } from "../../config/firebase.js";
import { getAuth, setPersistence, inMemoryPersistence, createUserWithEmailAndPassword, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { showGlobalMessage, estado } from "./comum.js";

// ---------- Participantes ----------
const formParticipante = document.getElementById("formParticipante");
const listaParticipantes = document.getElementById("listaParticipantes");
const participantesEmptyMsg = document.getElementById("participantesEmptyMsg");
let totalParticipantesPagamento = 0;

export async function loadPagamentos() {
  try {
    estado.pagamentos = await listarPagamentos();
    estado.pagamentosDisponivel = true;
  } catch (err) {
    console.error(err);
    estado.pagamentosDisponivel = false;
  }
}

function atualizarContagemPagos() {
  const el = document.getElementById("contagemPagos");
  if (!estado.pagamentosDisponivel) {
    el.textContent = "Controle de pagamento indisponível: publique as regras novas do Firestore.";
    return;
  }
  const pagos = [...estado.pagamentos.values()].filter(Boolean).length;
  el.innerHTML = `<strong>${pagos} de ${totalParticipantesPagamento}</strong> já pagaram`;
}

function criarControlePago(uid) {
  const label = document.createElement("label");
  label.className = "pago-label";
  if (!estado.pagamentosDisponivel) {
    label.textContent = "-";
    return label;
  }
  const cb = document.createElement("input");
  cb.type = "checkbox";
  cb.checked = estado.pagamentos.get(uid) === true;
  const texto = document.createElement("span");
  const atualizarVisual = () => {
    texto.textContent = cb.checked ? "Pago" : "Não";
    label.classList.toggle("sim", cb.checked);
  };
  atualizarVisual();
  cb.addEventListener("change", async () => {
    cb.disabled = true;
    try {
      await marcarPagamento(uid, cb.checked);
      estado.pagamentos.set(uid, cb.checked);
      atualizarVisual();
      atualizarContagemPagos();
    } catch (err) {
      console.error(err);
      cb.checked = !cb.checked;
      showGlobalMessage("Erro ao salvar pagamento: " + err.message, "error");
    } finally {
      cb.disabled = false;
    }
  });
  label.append(cb, texto);
  return label;
}

export async function loadParticipantes() {
  const [usuarios] = await Promise.all([listarUsuariosComEmail(), loadPagamentos()]);
  totalParticipantesPagamento = usuarios.length;
  atualizarContagemPagos();

  listaParticipantes.innerHTML = "";
  participantesEmptyMsg.style.display = usuarios.length === 0 ? "block" : "none";

  usuarios.forEach(({ id, data }) => {
    const tr = data.role === "admin"
      ? criarLinhaParticipanteAdmin(id, data)
      : criarLinhaParticipante(id, data, false);
    listaParticipantes.appendChild(tr);
  });
  mostrarAvisoEmails(usuarios.filter((u) => u.emailNaFicha).length);
}

// ---------- E-mails visíveis (migração para a gaveta "contatos") ----------
const avisoEmails = document.getElementById("avisoEmails");
const moverEmailsBtn = document.getElementById("moverEmailsBtn");

function mostrarAvisoEmails(quantos) {
  avisoEmails.hidden = quantos === 0;
  document.getElementById("avisoEmailsTexto").textContent =
    `${quantos} cadastro(s) ainda têm o e-mail visível para os outros participantes.`;
}

moverEmailsBtn.addEventListener("click", async () => {
  const pararCarregando = mostrarCarregando(moverEmailsBtn, "Movendo…");
  try {
    const movidos = await moverEmailsParaContatos();
    showGlobalMessage(`Pronto: ${movidos} e-mail(s) agora só o administrador vê.`, "success");
    await loadParticipantes();
  } catch (err) {
    console.error(err);
    showGlobalMessage(
      err?.code === "permission-denied"
        ? "Sem permissão: publique primeiro as regras novas do Firestore (gaveta contatos)."
        : "Erro ao mover e-mails: " + err.message,
      "error"
    );
  } finally {
    pararCarregando();
  }
});

// "Aguardando 1º login" enquanto a pessoa não entrou e trocou a senha provisória.
// Cadastros feitos direto no Firebase (sem esse campo) contam como "Já logou".
export function jaLogou(data) {
  return data.precisaTrocarSenha !== true;
}

function statusLoginHtml(data) {
  return jaLogou(data)
    ? '<span class="badge ok">Já logou</span>'
    : '<span class="badge pending">Aguardando 1º login</span>';
}

function criarLinhaParticipanteAdmin(docId, data) {
  const tr = document.createElement("tr");
  const statusBadge = statusLoginHtml(data);

  tr.innerHTML = `
    <td>${escapeHtml(data.nome)}</td>
    <td>${escapeHtml(data.email)}</td>
    <td>${statusBadge}</td>
    <td class="pago-cel"></td>
    <td><span class="badge admin">Administrador</span></td>
  `;
  tr.querySelector(".pago-cel").appendChild(criarControlePago(docId));

  return tr;
}

function criarLinhaParticipante(docId, data, editing) {
  const tr = document.createElement("tr");
  const statusBadge = statusLoginHtml(data);

  if (!editing) {
    tr.innerHTML = `
      <td>${escapeHtml(data.nome)}</td>
      <td>${escapeHtml(data.email)}</td>
      <td>${statusBadge}</td>
    <td class="pago-cel"></td>
      <td>
        <button type="button" class="edit-participante-btn">Editar</button>
        <button type="button" class="delete-participante-btn">Excluir</button>
      </td>
    `;

    tr.querySelector(".pago-cel").appendChild(criarControlePago(docId));

    tr.querySelector(".edit-participante-btn").addEventListener("click", () => {
      tr.replaceWith(criarLinhaParticipante(docId, data, true));
    });

    const deleteBtn = tr.querySelector(".delete-participante-btn");
    deleteBtn.addEventListener("click", async () => {
      const confirmado = confirm(
        `Excluir o participante ${data.nome}? Todos os palpites dele também serão excluídos. Essa ação não pode ser desfeita.\n\n` +
        `Atenção: o login (${data.email}) continua existindo no Firebase. Para usar esse e-mail de novo, ` +
        `apague-o também em Firebase → Authentication → Usuários.`
      );
      if (!confirmado) return;

      deleteBtn.disabled = true;
      try {
        await excluirParticipante(docId);
        showGlobalMessage(
          `Participante e palpites excluídos. Lembre-se de apagar o login ${data.email} em Firebase → Authentication → Usuários se quiser reutilizar o e-mail.`,
          "success"
        );
        loadParticipantes();
      } catch (err) {
        console.error(err);
        showGlobalMessage("Erro ao excluir participante: " + traduzirErroAuth(err), "error");
        deleteBtn.disabled = false;
      }
    });

    return tr;
  }

  tr.innerHTML = `
    <td><input type="text" class="edit-input" data-campo="nome" value="${escapeHtml(data.nome)}"></td>
    <td title="O e-mail é o login e só pode ser alterado no Firebase (Authentication).">${escapeHtml(data.email)}</td>
    <td>${statusBadge}</td>
    <td class="pago-cel"></td>
    <td>
      <button type="button" class="save-edit-btn">Salvar</button>
      <button type="button" class="cancel-edit-btn">Cancelar</button>
    </td>
  `;

  tr.querySelector(".pago-cel").appendChild(criarControlePago(docId));
  const inputNome = tr.querySelector('[data-campo="nome"]');
  const saveBtn = tr.querySelector(".save-edit-btn");
  const cancelBtn = tr.querySelector(".cancel-edit-btn");

  cancelBtn.addEventListener("click", () => {
    tr.replaceWith(criarLinhaParticipante(docId, data, false));
  });

  saveBtn.addEventListener("click", async () => {
    const nome = inputNome.value.trim();

    if (!nome) {
      showGlobalMessage("Preencha o nome.", "error");
      return;
    }

    saveBtn.disabled = true;
    try {
      // Só o nome é editável: mudar o e-mail aqui não mudaria o login.
      await renomearUsuario(docId, nome);
      showGlobalMessage("Participante atualizado com sucesso.", "success");
      loadParticipantes();
    } catch (err) {
      console.error(err);
      showGlobalMessage("Erro ao atualizar participante: " + err.message, "error");
      saveBtn.disabled = false;
    }
  });

  return tr;
}

// Cria a conta no Firebase Auth usando um app secundário (em memória, sem
// persistência), para não derrubar a sessão do admin que está logado no app principal.
async function criarContaParticipante(email, senha) {
  const secondaryApp = initializeApp(firebaseConfig, "secundario-" + Date.now());
  const secondaryAuth = getAuth(secondaryApp);
  try {
    await setPersistence(secondaryAuth, inMemoryPersistence);
    const cred = await createUserWithEmailAndPassword(secondaryAuth, email, senha);
    const uid = cred.user.uid;
    await signOut(secondaryAuth);
    return uid;
  } finally {
    await deleteApp(secondaryApp);
  }
}

formParticipante.addEventListener("submit", async (e) => {
  e.preventDefault();
  const nome = document.getElementById("participanteNome").value.trim();
  const email = document.getElementById("participanteEmail").value.trim().toLowerCase();
  const senha = document.getElementById("participanteSenha").value;

  if (!nome || !email || !senha) return;
  if (senha.length < 6) {
    showGlobalMessage("A senha provisória deve ter pelo menos 6 caracteres.", "error");
    return;
  }

  const submitBtn = formParticipante.querySelector('button[type="submit"]');
  const pararCarregando = mostrarCarregando(submitBtn, "Cadastrando…");
  try {
    const novoUid = await criarContaParticipante(email, senha);
    await cadastrarParticipante({ uid: novoUid, nome, email });
    formParticipante.reset();
    showGlobalMessage(`Participante cadastrado. Senha provisória: ${senha} (informe ao participante).`, "success");
    loadParticipantes();
  } catch (err) {
    console.error(err);
    if (err?.code === "auth/email-already-in-use") {
      showGlobalMessage(
        `Já existe um login com o e-mail ${email}. Se esse participante foi excluído antes, apague o login em ` +
        `Firebase → Authentication → Usuários e cadastre de novo.`,
        "error"
      );
    } else {
      showGlobalMessage("Erro ao cadastrar participante: " + traduzirErroAuth(err), "error");
    }
  } finally {
    pararCarregando();
  }
});
