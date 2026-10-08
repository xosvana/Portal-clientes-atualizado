import React, { useState } from 'react';
import { formatarData } from '../utils/datas';
import { MessageSquare, Send, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { JornadaStep } from '../types';
import { CampoMencao, TextoComMencoes, mencoesNoTexto } from './CampoMencao';

/** Conversa entre agência e cliente dentro de uma etapa da jornada. */
export const ComentariosEtapa: React.FC<{ step: JornadaStep }> = ({ step }) => {
  const { addJornadaComment, deleteJornadaComment, currentUser, role, pessoasMarcaveis } = useApp();
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const comentarios = step.comentarios || [];
  // A conversa da etapa é vista pelo cliente: dá para marcar a agência e o próprio cliente.
  const pessoas = pessoasMarcaveis(step.cliente_id);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!texto.trim()) return;
    setEnviando(true);
    await addJornadaComment(step.id, texto, mencoesNoTexto(texto, pessoas));
    setTexto('');
    setEnviando(false);
  };

  return (
    <div className="space-y-2">
      <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 flex items-center gap-1">
        <MessageSquare className="w-3 h-3" />
        Conversa da etapa ({comentarios.length})
      </span>

      {comentarios.length > 0 && (
        <ul className="space-y-2">
          {comentarios.map((c) => {
            const podeExcluir = role === 'admin' || (!!c.autor_uid && c.autor_uid === currentUser?.id);
            const daAgencia = c.autor_tipo !== 'cliente';
            return (
              <li
                key={c.id}
                className={`p-3 rounded-xl border text-xs ${
                  daAgencia ? 'bg-white border-neutral-200' : 'bg-[#cfd53f]/15 border-[#cfd53f]/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-neutral-800">
                    {c.autor_nome}
                    <span className="font-normal text-neutral-400"> · {formatarData(c.criado_em)}</span>
                  </span>
                  {podeExcluir && (
                    <button
                      type="button"
                      onClick={() => {
                        if (confirm('Excluir este comentário?')) deleteJornadaComment(c.id);
                      }}
                      className="p-1 rounded-lg text-neutral-400 hover:text-rose-600 hover:bg-rose-50"
                      title="Excluir comentário"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <TextoComMencoes texto={c.texto} mencoes={c.mencoes} className="text-neutral-700 mt-1 whitespace-pre-line leading-relaxed" />
              </li>
            );
          })}
        </ul>
      )}

      <form onSubmit={enviar} className="flex items-end gap-2">
        <CampoMencao
          multilinha
          paraCima
          value={texto}
          onChange={setTexto}
          pessoas={pessoas}
          placeholder={role === 'cliente' ? 'Escreva uma dúvida ou recado para a VIC...' : 'Escreva para o cliente... (@ para marcar)'}
          className="w-full text-xs bg-white border border-neutral-300 rounded-xl p-2.5 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
        />
        <button
          type="submit"
          disabled={enviando || !texto.trim()}
          className="p-2.5 rounded-xl bg-[#1d1d1b] text-white hover:bg-[#cfd53f] hover:text-[#1d1d1b] transition-colors disabled:opacity-40"
          title="Enviar comentário"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};
