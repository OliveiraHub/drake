// Mensagem no topo da página (sucesso, erro ou informação), que some sozinha.
// Uso: const showGlobalMessage = criarMensagemGlobal(elemento, 4000);
//      showGlobalMessage("Palpite salvo.", "success");
export function criarMensagemGlobal(elemento, duracaoMs = 4000) {
  let timer = null;
  return function showGlobalMessage(text, type) {
    clearTimeout(timer);
    elemento.textContent = text;
    elemento.className = type || "";
    if (text) {
      timer = setTimeout(() => { elemento.textContent = ""; elemento.className = ""; }, duracaoMs);
    }
  };
}

// Erros de login/cadastro do Firebase em português.
export function traduzirErroAuth(err) {
  const code = err?.code || "";
  if (code === "auth/email-already-in-use") return "Já existe uma conta com esse email.";
  if (code === "auth/invalid-email") return "Email inválido.";
  if (code === "auth/weak-password") return "Senha muito fraca (mínimo 6 caracteres).";
  return err?.message || "Erro inesperado.";
}
