import React, { useEffect, useState } from 'react';
import { formatarData } from '../utils/datas';
import { doc, getDoc } from 'firebase/firestore';
import { ExternalLink, FileText } from 'lucide-react';
import { db } from '../firebase';
import { DemandaCompartilhada, FORMAT_LABELS } from '../types';
import { comLinks } from '../components/TextoComLinks';

/** Página pública de uma demanda (/d/{token}): só o conteúdo, sem comentários e sem login. */
export const DemandaPublica: React.FC<{ token: string }> = ({ token }) => {
  const [dados, setDados] = useState<DemandaCompartilhada | null>(null);
  const [estado, setEstado] = useState<'carregando' | 'ok' | 'indisponivel'>('carregando');

  useEffect(() => {
    if (!/^[a-f0-9]{24,64}$/.test(token)) {
      setEstado('indisponivel');
      return;
    }
    getDoc(doc(db, 'compartilhados', token))
      .then((snap) => {
        if (snap.exists()) {
          setDados(snap.data() as DemandaCompartilhada);
          setEstado('ok');
        } else {
          setEstado('indisponivel');
        }
      })
      .catch(() => setEstado('indisponivel'));
  }, [token]);

  return (
    <div className="min-h-screen bg-[#efefef] text-[#1d1d1b]">
      <header className="bg-[#1d1d1b] text-white px-4 sm:px-8 py-4 flex items-center gap-3">
        <div className="w-9 h-9 rounded-xl bg-[#cfd53f] text-[#1d1d1b] flex items-center justify-center font-display text-lg font-black">
          V
        </div>
        <span className="font-display uppercase tracking-tight">
          VIC <span className="text-[#cfd53f]">BRANDS</span>
        </span>
      </header>

      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {estado === 'carregando' && <p className="text-center text-sm text-neutral-500 py-16">Carregando...</p>}

        {estado === 'indisponivel' && (
          <div className="text-center py-16 space-y-2">
            <h1 className="font-display text-2xl uppercase">Link indisponível</h1>
            <p className="text-sm text-neutral-500">Este link não existe ou foi desativado pela VIC Brands.</p>
          </div>
        )}

        {estado === 'ok' && dados && (
          <>
            <div className="bg-white rounded-3xl border border-neutral-200 p-6 space-y-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#ba327f]">
                {dados.cliente_nome} · {FORMAT_LABELS[dados.formato] || dados.formato}
              </span>
              <h1 className="font-display text-2xl sm:text-3xl uppercase tracking-tight leading-tight">{dados.nome}</h1>
              {dados.data && (
                <p className="text-xs text-neutral-500">
                  Publicação prevista: {formatarData(dados.data)}
                </p>
              )}
            </div>

            {dados.slides?.length > 0 && (
              <div className="space-y-3">
                {dados.slides.map((s, i) => (
                  <div key={s.id || i} className="bg-white rounded-3xl border border-neutral-200 overflow-hidden">
                    {s.imagem && <img src={s.imagem} alt={s.imagem_nome || `Lâmina ${i + 1}`} className="w-full object-contain bg-neutral-100" />}
                    {s.texto && (
                      <p className="p-4 text-sm whitespace-pre-line break-words">
                        <strong className="text-neutral-400 mr-1">{i + 1}.</strong>
                        {comLinks(s.texto)}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}

            {(dados.objetivo || dados.legenda) && (
              <div className="bg-white rounded-3xl border border-neutral-200 p-6 space-y-4 text-sm">
                {dados.objetivo && (
                  <div>
                    <h2 className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 mb-1">Objetivo</h2>
                    <p className="whitespace-pre-line">{dados.objetivo}</p>
                  </div>
                )}
                {dados.legenda && (
                  <div>
                    <h2 className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 mb-1">Legenda</h2>
                    <p className="whitespace-pre-line">{dados.legenda}</p>
                  </div>
                )}
              </div>
            )}

            {(dados.link_drive || dados.arquivos?.length > 0) && (
              <div className="bg-white rounded-3xl border border-neutral-200 p-6 space-y-2 text-sm">
                <h2 className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">Arquivos</h2>
                {dados.link_drive && (
                  <a href={dados.link_drive} target="_blank" rel="noreferrer" className="flex items-center gap-2 text-[#0025ff] hover:underline">
                    <ExternalLink className="w-4 h-4" /> Pasta no Drive
                  </a>
                )}
                {dados.arquivos?.map((a) => (
                  <a key={a.id} href={a.url} target="_blank" rel="noreferrer" download={a.nome} className="flex items-center gap-2 text-[#0025ff] hover:underline">
                    <FileText className="w-4 h-4" /> {a.nome}
                  </a>
                ))}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
};
