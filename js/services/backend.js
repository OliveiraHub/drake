// Conector dos serviços com o banco de dados.
// No site, js/services/firebase-backend.js liga aqui o Firestore de verdade.
// Nos testes (tests/), liga-se um banco de mentira, sem internet.
//
// O conector precisa ter: db, doc, collection, query, where,
// getDoc, getDocs, setDoc, updateDoc, addDoc, deleteDoc, agora(), deData(date), apagarCampo()
// (mesmos nomes e jeito do Firestore).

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

// ---------- Aviso de gravação ----------
// Toda gravação feita pelos serviços avisa quem estiver ouvindo (ex.: o
// recálculo automático do ranking no painel do admin). Gravações feitas
// fora dos serviços podem avisar chamando avisarGravacao("colecao/id").
const ouvintes = new Set();

export function aoGravar(fn) {
  ouvintes.add(fn);
  return () => ouvintes.delete(fn);
}

export function avisarGravacao(caminho) {
  ouvintes.forEach((fn) => {
    try { fn(caminho); } catch (err) { console.error(err); }
  });
}

// { silencioso: true } grava sem avisar (usado pelo próprio recálculo do ranking).
export async function gravar(nomeColecao, id, dados, { silencioso = false } = {}) {
  const r = await backend().setDoc(ref(nomeColecao, id), dados);
  if (!silencioso) avisarGravacao(`${nomeColecao}/${id}`);
  return r;
}

export async function atualizar(nomeColecao, id, dados, { silencioso = false } = {}) {
  const r = await backend().updateDoc(ref(nomeColecao, id), dados);
  if (!silencioso) avisarGravacao(`${nomeColecao}/${id}`);
  return r;
}

// Cria documento com código automático e devolve o código.
export async function adicionar(nomeColecao, dados, { silencioso = false } = {}) {
  const r = await backend().addDoc(colecao(nomeColecao), dados);
  if (!silencioso) avisarGravacao(`${nomeColecao}/${r.id}`);
  return r.id;
}

export async function excluir(nomeColecao, id, { silencioso = false } = {}) {
  const r = await backend().deleteDoc(ref(nomeColecao, id));
  if (!silencioso) avisarGravacao(`${nomeColecao}/${id}`);
  return r;
}

// Data/hora "oficial" para gravar (Timestamp do Firestore).
export function agora() {
  return backend().agora();
}

// Valor especial que, num atualizar(), remove o campo do documento.
export function apagarCampo() {
  return backend().apagarCampo();
}

// Converte um Date do JavaScript para o formato de data do Firestore.
export function deData(date) {
  return backend().deData(date);
}
