// Gaveta "users": cadastro feito pelo admin (nome, email, role, uid…).
import { lerUm, lerVarios, colecao } from "./backend.js";

export function buscarUsuario(uid) {
  return lerUm("users", uid);
}

// [{ id, data }]
export function listarUsuarios() {
  return lerVarios(colecao("users"));
}
