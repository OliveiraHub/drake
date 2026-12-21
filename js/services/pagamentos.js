// Gaveta "pagamentos/{uid}": quem já pagou o bolão.
// As regras do Firestore só deixam o admin ler e gravar aqui,
// para que os participantes não vejam quem pagou ou não.
import { lerVarios, colecao, gravar, agora } from "./backend.js";

// Map uid -> true/false
export async function listarPagamentos() {
  const lista = await lerVarios(colecao("pagamentos"));
  return new Map(lista.map(({ id, data }) => [id, data.pago === true]));
}

export function marcarPagamento(uid, pago) {
  if (!uid) throw new Error("Participante não informado.");
  return gravar("pagamentos", uid, { pago: pago === true, atualizadoEm: agora() });
}
