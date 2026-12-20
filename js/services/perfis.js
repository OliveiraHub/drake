// Gaveta "perfis": apelido, time do coração e foto que cada um escolhe.
// Os limites abaixo são os mesmos das regras do Firestore (firestore.rules).
import { lerVarios, colecao, gravar } from "./backend.js";

export const LIMITE_APELIDO = 20;
export const LIMITE_TIME = 30;
export const LIMITE_FOTO = 60000;

// Map uid -> { apelido, time, foto }
export async function listarPerfis() {
  const lista = await lerVarios(colecao("perfis"));
  return new Map(lista.map(({ id, data }) => [id, data]));
}

// Grava o perfil do próprio usuário e devolve o que foi gravado.
export async function salvarPerfil(uid, { apelido = "", time = "", foto = "" }) {
  const dados = {
    apelido: String(apelido).trim().slice(0, LIMITE_APELIDO),
    time: String(time).trim().slice(0, LIMITE_TIME),
    foto: String(foto || "")
  };
  if (dados.foto && (!dados.foto.startsWith("data:image/jpeg;base64,") || dados.foto.length > LIMITE_FOTO)) {
    throw new Error("Foto inválida ou grande demais.");
  }
  await gravar("perfis", uid, dados);
  return dados;
}
