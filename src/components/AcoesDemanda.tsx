import React, { useState } from 'react';
import { Check, Link2, Copy, XCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Task } from '../types';

/**
 * Ações dentro do modal da demanda:
 * - cliente: aprovar, pedir ajustes ou reprovar quando a demanda está em aprovação;
 * - admin: gerar, copiar e revogar o link público.
 */
export const AcoesDemanda: React.FC<{ task: Task; onDone?: () => void; mostrarLink?: boolean }> = ({
  task,
  onDone,
  mostrarLink = true,
}) => {
  const { role, approveTask, rejectTask, shareTask, revokeShare } = useApp();
  const [modo, setModo] = useState<null | 'ajustes' | 'reprovar'>(null);
  const [texto, setTexto] = useState('');
  const [aviso, setAviso] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const emAprovacao = task.status === 'aprovacao_copy' || task.status === 'aprovacao_final';
  const link = task.share_token ? `${window.location.origin}/d/${task.share_token}` : null;

  const copiar = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setAviso('Link copiado.');
    } catch {
      setAviso(url);
    }
  };

  return (
    <div className="space-y-4">
      {role === 'cliente' && emAprovacao && (
        <div className="bg-[#cfd53f]/15 border border-[#cfd53f] rounded-2xl p-4 space-y-3">
          <p className="text-xs font-bold text-neutral-900">
            {task.status === 'aprovacao_copy' ? 'Este texto aguarda sua aprovação.' : 'Esta peça final aguarda sua aprovação.'}
          </p>
          {modo ? (
            <div className="space-y-2">
              <textarea
                rows={3}
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
                placeholder={modo === 'reprovar' ? 'Conte por que o conteúdo foi reprovado...' : 'Descreva os ajustes necessários...'}
                className="w-full text-xs p-3 bg-white border border-neutral-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
              />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setModo(null)} className="px-3 py-1.5 rounded-full text-xs font-bold text-neutral-600 hover:bg-white">
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={!texto.trim() || ocupado}
                  onClick={async () => {
                    setOcupado(true);
                    await rejectTask(task.id, texto.trim(), modo);
                    setOcupado(false);
                    onDone?.();
                  }}
                  className={`px-4 py-1.5 rounded-full text-xs font-bold uppercase text-white disabled:opacity-40 ${
                    modo === 'reprovar' ? 'bg-rose-600 hover:bg-rose-700' : 'bg-[#e8652b] hover:bg-orange-700'
                  }`}
                >
                  {modo === 'reprovar' ? 'Confirmar reprovação' : 'Enviar ajustes'}
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={ocupado}
                onClick={async () => {
                  setOcupado(true);
                  await approveTask(task.id);
                  setOcupado(false);
                  onDone?.();
                }}
                className="flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold uppercase bg-[#1d1d1b] text-white hover:bg-[#cfd53f] hover:text-[#1d1d1b]"
              >
                <Check className="w-3.5 h-3.5" /> Aprovar
              </button>
              <button
                type="button"
                onClick={() => setModo('ajustes')}
                className="px-4 py-2 rounded-full text-xs font-bold uppercase border-2 border-neutral-900 bg-white hover:bg-neutral-100"
              >
                ✎ Pedir ajustes
              </button>
              <button
                type="button"
                onClick={() => setModo('reprovar')}
                className="px-4 py-2 rounded-full text-xs font-bold uppercase border-2 border-rose-600 text-rose-700 bg-white hover:bg-rose-50"
              >
                ✖ Reprovar
              </button>
            </div>
          )}
        </div>
      )}

      {role === 'admin' && mostrarLink && (
        <div className="bg-white p-4 rounded-2xl border border-neutral-200 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-neutral-800 flex items-center gap-1.5">
              <Link2 className="w-4 h-4 text-[#0025ff]" /> Link público
            </span>
            {!link ? (
              <button
                type="button"
                disabled={ocupado}
                onClick={async () => {
                  setOcupado(true);
                  const token = await shareTask(task.id);
                  setOcupado(false);
                  if (token) copiar(`${window.location.origin}/d/${token}`);
                }}
                className="px-3 py-1.5 rounded-full text-xs font-bold bg-[#1d1d1b] text-white hover:bg-[#cfd53f] hover:text-[#1d1d1b]"
              >
                Gerar link
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => copiar(link)}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold bg-neutral-100 hover:bg-neutral-200"
                >
                  <Copy className="w-3.5 h-3.5" /> Copiar
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    if (!confirm('Desativar o link? Quem tiver o endereço não conseguirá mais abrir.')) return;
                    await revokeShare(task.id);
                    setAviso('Link desativado.');
                  }}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold text-rose-700 hover:bg-rose-50"
                >
                  <XCircle className="w-3.5 h-3.5" /> Revogar
                </button>
              </div>
            )}
          </div>
          <p className="text-[11px] text-neutral-500">
            {link
              ? 'Quem tiver o link vê as lâminas, objetivo, legenda e arquivos, sem comentários e sem login. Ele acompanha as edições.'
              : 'Gera um endereço para mostrar a demanda a quem não tem acesso ao portal.'}
          </p>
          {link && <p className="text-[11px] font-mono text-neutral-600 break-all">{link}</p>}
          {aviso && <p className="text-[11px] font-bold text-emerald-700">{aviso}</p>}
        </div>
      )}
    </div>
  );
};
