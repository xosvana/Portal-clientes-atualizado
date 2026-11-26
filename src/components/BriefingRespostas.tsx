import React from 'react';
import { formatarData } from '../utils/datas';
import { TipoBriefing, getBriefingSectionsLeitura, isAnswered } from '../data/briefingQuestions';
import { JornadaArquivo } from '../types';

interface BriefingRespostasProps {
  tipo: TipoBriefing;
  respostas?: Record<string, unknown>;
  /** Arquivos da etapa: os anexados às perguntas de upload aparecem junto da pergunta. */
  arquivos?: JornadaArquivo[];
}

/** Leitura das respostas do briefing, seção por seção, com o texto das perguntas. */
export const BriefingRespostas: React.FC<BriefingRespostasProps> = ({ tipo, respostas, arquivos = [] }) => {
  const dados = respostas || {};
  const anexos = (key: string) => arquivos.filter((f) => f.campo === key);
  const secoes = getBriefingSectionsLeitura(tipo)
    .map((sec) => ({ sec, respondidas: sec.questions.filter((q) => isAnswered(dados[q.key]) || anexos(q.key).length > 0) }))
    .filter(({ respondidas }) => respondidas.length > 0);

  if (secoes.length === 0) {
    return (
      <div className="p-6 text-center bg-neutral-50 rounded-2xl border border-dashed border-neutral-200">
        <p className="text-neutral-500 font-medium">Nenhuma resposta preenchida ainda.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4 pt-1">
      {secoes.map(({ sec, respondidas }) => (
        <section key={sec.id} className="space-y-2">
          <h5 className="text-[11px] font-black uppercase tracking-wider text-neutral-800">
            {sec.num}. {sec.title}
          </h5>
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {respondidas.map((q) => {
              const v = dados[q.key];
              return (
                <div key={q.key} className="p-3 bg-neutral-50 rounded-xl">
                  <dt className="font-bold text-neutral-700 text-[11px]">{q.label}</dt>
                  <dd className="text-neutral-600 mt-1 leading-relaxed whitespace-pre-line break-words space-y-1">
                    {anexos(q.key).map((f) => (
                      <a
                        key={f.id}
                        href={f.url}
                        download={f.nome}
                        target="_blank"
                        rel="noreferrer"
                        className="block text-[#0025ff] hover:underline truncate"
                      >
                        📎 {f.nome}
                      </a>
                    ))}
                    {!isAnswered(v) ? null : typeof v === 'string' && v.startsWith('data:image') ? (
                      <img src={v} alt={q.label} className="max-h-40 rounded-lg border border-neutral-200 bg-white" />
                    ) : typeof v === 'string' && /^https?:\/\//.test(v) ? (
                      <a href={v} target="_blank" rel="noreferrer" className="text-[#0025ff] hover:underline">
                        Abrir link
                      </a>
                    ) : Array.isArray(v) ? (
                      v.join(' · ')
                    ) : (
                      formatarData(String(v))
                    )}
                  </dd>
                </div>
              );
            })}
          </dl>
        </section>
      ))}
    </div>
  );
};
