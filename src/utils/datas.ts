/**
 * Datas na tela sempre em dia/mês/ano.
 * Aceita "AAAA-MM-DD" (como as datas ficam salvas), "AAAA-MM-DDTHH:MM..." (ISO) e textos
 * que já estejam em DD/MM/AAAA, que voltam como estão. Qualquer outra coisa também volta como está.
 */
export const formatarData = (valor?: string | null): string => {
  if (!valor) return '';
  const v = String(valor).trim();
  const soDia = v.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (soDia) return `${soDia[3]}/${soDia[2]}/${soDia[1]}`;
  if (/^\d{4}-\d{2}-\d{2}T/.test(v)) {
    const d = new Date(v);
    if (!isNaN(d.getTime())) {
      return d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    }
  }
  return v;
};

/** Agora, como texto para registros (comentários, notas...): "DD/MM/AAAA, HH:MM". */
export const agoraTexto = (): string =>
  new Date().toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
