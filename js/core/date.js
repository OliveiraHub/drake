// Datas e horas. Aceitam Timestamp do Firestore, Date, número ou texto.

function paraDate(value) {
  return typeof value?.toDate === "function" ? value.toDate() : new Date(value);
}

// "20/12/2026, 16:00"
export function formatDataHora(value) {
  if (!value) return "-";
  const dt = paraDate(value);
  if (isNaN(dt.getTime())) return String(value);
  return dt.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}

// "16:00"
export function formatHora(value) {
  const dt = paraDate(value);
  if (isNaN(dt.getTime())) return "-";
  return dt.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

// Milissegundos; NaN se vazio ou inválido (usado para prazos dos palpites).
export function getDataHoraMs(value) {
  if (!value) return NaN;
  return paraDate(value).getTime();
}

// Milissegundos; 0 se vazio ou inválido (usado no painel do admin).
export function dataHoraMs(value) {
  const ms = paraDate(value).getTime();
  return isNaN(ms) ? 0 : ms;
}
