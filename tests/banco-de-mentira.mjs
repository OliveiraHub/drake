// Banco de dados de mentira, na memória, com o mesmo "jeito" do Firestore.
// Usado pelos testes dos serviços (sem internet, sem Firebase).
// Cópia rasa por documento: evita que o teste altere o "banco" sem querer,
// e mantém datas no formato do Firestore ({ toDate() }).
const APAGAR = Symbol("apagarCampo");
const copiar = (d) => (d === undefined ? undefined : { ...d });

// proibidas: nomes de gavetas em que gravar/ler dá "permission-denied" (simula regras).
export function criarBancoDeMentira(dadosIniciais = {}, { proibidas = [] } = {}) {
  const negar = (colecao) => {
    if (proibidas.includes(colecao)) throw Object.assign(new Error("Missing or insufficient permissions."), { code: "permission-denied" });
  };
  const colecoes = {};
  for (const [nome, docs] of Object.entries(dadosIniciais)) {
    colecoes[nome] = new Map(Object.entries(docs).map(([id, d]) => [id, copiar(d)]));
  }
  const gravacoes = [];
  let contador = 0;
  const leituras = [];
  const gaveta = (nome) => (colecoes[nome] ??= new Map());
  const snapDoc = (id, d) => ({ id, data: () => copiar(d), exists: () => d !== undefined });

  return {
    gravacoes, leituras, colecoes,
    db: {},
    doc: (db, colecao, id) => ({ colecao, id }),
    collection: (db, colecao) => ({ colecao, filtros: [] }),
    where: (campo, op, valor) => ({ campo, op, valor }),
    query: (c, ...filtros) => ({ colecao: c.colecao, filtros: [...c.filtros, ...filtros] }),
    async getDoc(r) {
      leituras.push(`${r.colecao}/${r.id}`);
      return snapDoc(r.id, gaveta(r.colecao).get(r.id));
    },
    async getDocs(q) {
      negar(q.colecao);
      leituras.push(q.colecao + q.filtros.map((f) => ` ${f.campo}==${f.valor}`).join(""));
      const docs = [...gaveta(q.colecao)]
        .filter(([, d]) => q.filtros.every((f) => d[f.campo] === f.valor))
        .map(([id, d]) => snapDoc(id, d));
      return { docs, size: docs.length, empty: docs.length === 0, forEach: (fn) => docs.forEach(fn) };
    },
    async setDoc(r, dados) {
      negar(r.colecao);
      gravacoes.push({ caminho: `${r.colecao}/${r.id}`, dados: copiar(dados) });
      gaveta(r.colecao).set(r.id, copiar(dados));
    },
    async updateDoc(r, dados) {
      if (!gaveta(r.colecao).has(r.id)) throw new Error("Documento não existe: " + r.colecao + "/" + r.id);
      gravacoes.push({ caminho: `${r.colecao}/${r.id}`, dados: copiar(dados), tipo: "update" });
      const novo = { ...gaveta(r.colecao).get(r.id), ...copiar(dados) };
      for (const [k, v] of Object.entries(novo)) if (v === APAGAR) delete novo[k];
      gaveta(r.colecao).set(r.id, novo);
    },
    async addDoc(c, dados) {
      const id = "novo" + (++contador);
      gravacoes.push({ caminho: `${c.colecao}/${id}`, dados: copiar(dados), tipo: "add" });
      gaveta(c.colecao).set(id, copiar(dados));
      return { id };
    },
    async deleteDoc(r) {
      gravacoes.push({ caminho: `${r.colecao}/${r.id}`, tipo: "delete" });
      gaveta(r.colecao).delete(r.id);
    },
    agora: () => "AGORA",
    apagarCampo: () => APAGAR,
    deData: (date) => ({ toDate: () => date, iso: date.toISOString() })
  };
}
