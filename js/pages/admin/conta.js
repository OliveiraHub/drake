// Admin: aba Minha conta (nome e senha do administrador).
import { renomearUsuario } from "../../services/usuarios.js";
import { auth } from "../../config/firebase.js";
import { updatePassword, EmailAuthProvider, linkWithCredential, reauthenticateWithCredential } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { traduzirErroAuth } from "../../core/notifications.js";
import { showGlobalMessage, estado } from "./comum.js";
import { loadParticipantes } from "./participantes.js";

// ---------- Meus dados (admin) ----------
const formMeuNome = document.getElementById("formMeuNome");
export const meuNomeInput = document.getElementById("meuNome");

formMeuNome.addEventListener("submit", async (e) => {
  e.preventDefault();
  const nome = meuNomeInput.value.trim();

  if (!nome) {
    showGlobalMessage("Preencha o nome.", "error");
    return;
  }

  const submitBtn = formMeuNome.querySelector('button[type="submit"]');
  submitBtn.disabled = true;
  try {
    await renomearUsuario(estado.currentUid, nome);
    showGlobalMessage("Nome salvo com sucesso.", "success");
    loadParticipantes();
  } catch (err) {
    console.error(err);
    showGlobalMessage("Erro ao salvar nome: " + err.message, "error");
  } finally {
    submitBtn.disabled = false;
  }
});

// ---------- Minha senha (admin) ----------
const minhaSenhaCard = document.getElementById("minhaSenhaCard");
const minhaSenhaInfo = document.getElementById("minhaSenhaInfo");
const formMinhaSenha = document.getElementById("formMinhaSenha");
const trocarSenhaCard = document.getElementById("trocarSenhaCard");
const formTrocarSenha = document.getElementById("formTrocarSenha");

export function atualizarPainelMinhaSenha(user) {
  const temSenha = user.providerData.some((p) => p.providerId === "password");
  // Só mostra o painel de "primeira senha" enquanto a conta ainda não tem
  // senha cadastrada. Depois disso, quem cuida de trocar a senha é o
  // painel "Trocar senha" abaixo.
  minhaSenhaCard.style.display = temSenha ? "none" : "block";
  trocarSenhaCard.style.display = temSenha ? "block" : "none";
  minhaSenhaInfo.textContent = "Sua conta ainda não tem senha cadastrada. Defina uma para poder entrar com email e senha.";
}

formMinhaSenha.addEventListener("submit", async (e) => {
  e.preventDefault();
  const novaSenha = document.getElementById("minhaSenhaNova").value;

  if (novaSenha.length < 6) {
    showGlobalMessage("A senha deve ter pelo menos 6 caracteres.", "error");
    return;
  }

  const submitBtn = formMinhaSenha.querySelector('button[type="submit"]');
  submitBtn.disabled = true;
  try {
    const temSenha = auth.currentUser.providerData.some((p) => p.providerId === "password");
    if (temSenha) {
      await updatePassword(auth.currentUser, novaSenha);
    } else {
      const credential = EmailAuthProvider.credential(auth.currentUser.email, novaSenha);
      await linkWithCredential(auth.currentUser, credential);
    }
    formMinhaSenha.reset();
    showGlobalMessage("Senha salva com sucesso.", "success");
    atualizarPainelMinhaSenha(auth.currentUser);
  } catch (err) {
    console.error(err);
    showGlobalMessage("Erro ao salvar senha: " + traduzirErroAuth(err), "error");
  } finally {
    submitBtn.disabled = false;
  }
});

formTrocarSenha.addEventListener("submit", async (e) => {
  e.preventDefault();
  const senhaAtual = document.getElementById("senhaAtual").value;
  const novaSenha = document.getElementById("senhaNovaTroca").value;
  const confirmarNovaSenha = document.getElementById("senhaNovaTrocaConfirmar").value;

  if (novaSenha.length < 6) {
    showGlobalMessage("A nova senha deve ter pelo menos 6 caracteres.", "error");
    return;
  }
  if (novaSenha !== confirmarNovaSenha) {
    showGlobalMessage("As senhas não coincidem.", "error");
    return;
  }

  const submitBtn = formTrocarSenha.querySelector('button[type="submit"]');
  submitBtn.disabled = true;
  try {
    const credential = EmailAuthProvider.credential(auth.currentUser.email, senhaAtual);
    await reauthenticateWithCredential(auth.currentUser, credential);
    await updatePassword(auth.currentUser, novaSenha);
    formTrocarSenha.reset();
    showGlobalMessage("Senha alterada com sucesso.", "success");
  } catch (err) {
    console.error(err);
    if (err?.code === "auth/invalid-credential" || err?.code === "auth/wrong-password") {
      showGlobalMessage("Senha atual incorreta.", "error");
    } else {
      showGlobalMessage("Erro ao trocar senha: " + traduzirErroAuth(err), "error");
    }
  } finally {
    submitBtn.disabled = false;
  }
});
