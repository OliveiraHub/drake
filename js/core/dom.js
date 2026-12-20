// Proteção ao mostrar textos digitados pelos usuários (nomes, apelidos,
// respostas): impede que alguém injete HTML ou código na página.
export function escapeHtml(str) {
  return String(str ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}
