// Conector dos serviços com o banco de dados.
// No site, js/services/firebase-backend.js liga aqui o Firestore de verdade.
// Nos testes (tests/), liga-se um banco de mentira, sem internet.
//
// O conector precisa ter: db, doc, collection, query, where,
// getDoc, getDocs, setDoc (mesmos nomes e jeito do Firestore).

let atual = null;

export function configurarBackend(backend) {
  atual = backend;
}

export function backend() {
  if (!atual) throw new Error("Serviços sem conexão: importe js/services/firebase-backend.js na página.");
  return atual;
}

// Atalhos usados pelos serviços
export const ref = (colecao, id) => backend().doc(backend().db, colecao, id);
export const colecao = (nome) => backend().collection(backend().db, nome);
export const filtro = (nome, campo, valor) =>
  backend().query(colecao(nome), backend().where(campo, "==", valor));

export async function lerUm(nomeColecao, id) {
  const snap = await backend().getDoc(ref(nomeColecao, id));
  return snap.exists() ? snap.data() : null;
}

// Lista como [{ id, data }]
export async function lerVarios(consulta) {
  const snap = await backend().getDocs(consulta);
  return snap.docs.map((d) => ({ id: d.id, data: d.data() }));
}

export function gravar(nomeColecao, id, dados) {
  return backend().setDoc(ref(nomeColecao, id), dados);
}
