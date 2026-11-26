import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../context/AppContext';
import {
  BriefingQuestion,
  BriefingSection,
  PassoBriefing,
  getBriefingSections,
  isAnswered,
  missingRequired,
  proximoBriefing,
} from '../data/briefingQuestions';
import { readFileAsDataURL } from '../utils/fileUpload';
import { X, Check, ArrowLeft, ArrowRight, Link, Upload, Trash2, Paperclip } from 'lucide-react';

/** Opções como "Ousada – Não tem medo de...": nome e explicação separados (o valor gravado continua inteiro). */
const partesOpcao = (opt: string): [string, string] => {
  const m = opt.match(/^(.+?)\s+[–-]\s+(.+)$/);
  return m ? [m[1], m[2]] : [opt, ''];
};
const dois = (n: number) => String(n).padStart(2, '0');

interface BriefingModalProps {
  isOpen: boolean;
  onClose: () => void;
  clientId: number;
  /** Qual briefing abrir; sem indicar, o que o cliente tem pendente (o básico primeiro). */
  passo?: PassoBriefing;
}

export const BriefingModal: React.FC<BriefingModalProps> = ({
  isOpen,
  onClose,
  clientId,
  passo,
}) => {
  const { clients, jornada, updateJornadaBriefing, updateJornadaStatus, addJornadaFile, deleteJornadaFile, role, currentUser } =
    useApp();

  const client = clients.find((c) => c.id === clientId) || clients[0];
  const etapasCliente = jornada.filter((j) => j.cliente_id === clientId);
  const temBasico = etapasCliente.some((j) => j.passo === 'briefing_basico');
  // Básico ou extenso: escolhido ao abrir (pode trocar pelas abas do cabeçalho).
  const [passoAtual, setPassoAtual] = useState<PassoBriefing>(passo || proximoBriefing(etapasCliente));
  useEffect(() => {
    if (isOpen) setPassoAtual(passo || proximoBriefing(jornada.filter((j) => j.cliente_id === clientId)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, clientId, passo]);
  const briefingStep = etapasCliente.find((j) => j.passo === passoAtual);
  const ehBasico = passoAtual === 'briefing_basico';
  const tipoExtenso = client?.briefing_tipo === 'posicionamento' ? 'posicionamento' : 'redes';
  const SECTIONS = getBriefingSections(ehBasico ? 'basico' : tipoExtenso);
  const tipoLabel = ehBasico
    ? 'Briefing Básico'
    : tipoExtenso === 'posicionamento'
    ? 'Posicionamento de Marca'
    : 'Gestão de Redes Sociais';

  // Arquivos anexados às perguntas de upload (gravados na própria etapa do briefing).
  const arquivosEtapa = briefingStep?.arquivos || [];
  const arquivosDa = (q: BriefingQuestion) => arquivosEtapa.filter((f) => f.campo === q.key);
  const respondida = (q: BriefingQuestion) =>
    isAnswered(formData[q.key]) || (q.type === 'upload' && arquivosDa(q).length > 0);
  const [enviandoArquivo, setEnviandoArquivo] = useState<string | null>(null);
  const [erroArquivo, setErroArquivo] = useState<string | null>(null);

  const anexar = async (q: BriefingQuestion, files: FileList | null) => {
    if (!files?.length || !briefingStep || isCompleted) return;
    setErroArquivo(null);
    setEnviandoArquivo(q.key);
    const erros: string[] = [];
    for (const f of Array.from(files)) {
      try {
        const url = await readFileAsDataURL(f);
        await addJornadaFile(briefingStep.id, { nome: f.name, url, publico: true, tipo: 'arquivo', campo: q.key });
      } catch (err) {
        erros.push(err instanceof Error ? err.message : `Não foi possível enviar "${f.name}".`);
      }
    }
    setEnviandoArquivo(null);
    if (erros.length) setErroArquivo(erros.join(' '));
  };

  const [formData, setFormData] = useState<Record<string, string | string[]>>({});
  const [activeSectionIdx, setActiveSectionIdx] = useState<number>(0);
  const [savedToast, setSavedToast] = useState<string | null>(null);
  const [autoSaveTime, setAutoSaveTime] = useState<string | null>(null);
  // Obrigatórias que faltavam na última tentativa de envio (destacadas em vermelho).
  const [faltando, setFaltando] = useState<Set<string>>(new Set());
  const [erroEnvio, setErroEnvio] = useState<string | null>(null);
  const dirty = useRef(false);

  // Carrega as respostas salvas uma vez a cada abertura (não sobrescreve o que está sendo digitado).
  const loadedFor = useRef<string | null>(null);
  useEffect(() => {
    if (!isOpen) {
      loadedFor.current = null;
      return;
    }
    const key = `${briefingStep?.id}`;
    if (briefingStep && loadedFor.current !== key) {
      setFormData(briefingStep.briefing_respostas || {});
      setActiveSectionIdx(0); // outro briefing (ou reaberto): começa da primeira seção
      loadedFor.current = key;
      dirty.current = false;
      setFaltando(new Set());
      setErroEnvio(null);
    }
  }, [isOpen, briefingStep]);

  const isCompleted = briefingStep?.status === 'concluido';

  // Rascunho automático: 3 s depois da última alteração.
  useEffect(() => {
    if (!isOpen || !briefingStep || isCompleted || !dirty.current) return;
    const t = setTimeout(() => handleSaveDraft(true), 3000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formData]);

  if (!isOpen) return null;

  const currentSection: BriefingSection = SECTIONS[activeSectionIdx] || SECTIONS[0];

  const change = (key: string, value: string | string[]) => {
    if (isCompleted) return;
    dirty.current = true;
    setFormData((prev) => ({ ...prev, [key]: value }));
    if (faltando.has(key)) {
      setFaltando((prev) => {
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
    }
  };

  const handleTextChange = (key: string, value: string) => change(key, value);

  const handleCheckboxToggle = (key: string, option: string) => {
    const prevVal = formData[key];
    const currentList: string[] = Array.isArray(prevVal) ? prevVal : prevVal ? [prevVal] : [];
    const updated = currentList.includes(option)
      ? currentList.filter((item) => item !== option)
      : [...currentList, option];
    change(key, updated);
  };

  const handleRadioChange = (key: string, value: string) => change(key, value);

  const handleSaveDraft = (silent = false) => {
    if (!briefingStep || isCompleted) return;
    // Rascunho automático atrasado depois do envio/conclusão não pode reabrir o briefing.
    if (silent && !dirty.current) return;
    updateJornadaBriefing(briefingStep.id, { ...formData }, false);
    dirty.current = false;
    const now = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    setAutoSaveTime(now);
    if (!silent) {
      setSavedToast(`Rascunho salvo às ${now}`);
      setTimeout(() => setSavedToast(null), 3000);
    }
  };

  const handleSubmitFinal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!briefingStep || isCompleted) return;

    // Só envia com todas as obrigatórias respondidas; leva até a primeira que falta.
    const missing = missingRequired(SECTIONS, formData);
    if (missing.length > 0) {
      setFaltando(new Set(missing.map((m) => m.question.key)));
      setActiveSectionIdx(missing[0].sectionIdx);
      setErroEnvio(
        missing.length === 1
          ? 'Falta 1 pergunta obrigatória (marcada em vermelho).'
          : `Faltam ${missing.length} perguntas obrigatórias (marcadas em vermelho). Os números das seções em vermelho mostram onde estão.`
      );
      handleSaveDraft(true);
      return;
    }

    updateJornadaBriefing(briefingStep.id, { ...formData }, true);
    dirty.current = false;
    setErroEnvio(null);
    setSavedToast(
      ehBasico
        ? 'Briefing básico enviado! Agora é só preencher o briefing extenso.'
        : 'Briefing enviado com sucesso para a equipe VIC Brands!'
    );
    setTimeout(() => {
      setSavedToast(null);
      onClose();
    }, 2000);
  };

  // Count answered questions
  const totalQuestions = SECTIONS.reduce((acc, sec) => acc + sec.questions.length, 0);
  const answeredCount = SECTIONS.reduce(
    (acc, sec) => acc + sec.questions.filter((q) => respondida(q)).length,
    0
  );
  const completionPct = Math.round((answeredCount / totalQuestions) * 100);

  const ultimaSecao = activeSectionIdx >= SECTIONS.length - 1;
  const irPara = (idx: number) => {
    handleSaveDraft(true);
    setActiveSectionIdx(idx);
  };
  const campo =
    'w-full text-sm bg-neutral-100/70 border border-transparent rounded-2xl px-4 py-3 text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:bg-white focus:border-[#1d1d1b] transition-colors';
  const pilula = (ativa: boolean) =>
    `px-3.5 py-2 rounded-full text-xs font-bold border transition-colors cursor-pointer select-none ${
      ativa ? 'bg-[#1d1d1b] border-[#1d1d1b] text-[#cfd53f]' : 'bg-white border-neutral-300 text-neutral-700 hover:border-[#1d1d1b]'
    }`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/80 backdrop-blur-sm overflow-hidden animate-fadeIn">
      <div className="bg-white rounded-3xl w-full max-w-3xl shadow-2xl overflow-hidden flex flex-col h-[94vh]">
        {/* Cabeçalho */}
        <div className="bg-[#1d1d1b] text-white px-5 sm:px-8 pt-5 pb-4 shrink-0">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-1 bg-white/10 rounded-full p-1">
              {(temBasico ? (['briefing_basico', 'briefing'] as const) : ([passoAtual] as const)).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => {
                    if (p === passoAtual) return;
                    handleSaveDraft(true);
                    setPassoAtual(p);
                    setActiveSectionIdx(0);
                  }}
                  className={`px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider transition-colors ${
                    p === passoAtual ? 'bg-[#cfd53f] text-[#1d1d1b]' : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  {p === 'briefing_basico' ? 'Básico' : 'Extenso'}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-3">
              <span className="text-[11px] text-neutral-400">
                {isCompleted ? (answeredCount === 0 ? 'Dispensado' : 'Enviado ✓') : autoSaveTime ? `Salvo às ${autoSaveTime}` : `${completionPct}%`}
              </span>
              <button
                type="button"
                onClick={onClose}
                className="w-9 h-9 rounded-full flex items-center justify-center text-neutral-400 hover:text-white hover:bg-white/10 transition-colors"
                aria-label="Fechar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
          <h2 className="font-display uppercase tracking-tight text-3xl sm:text-4xl leading-none mt-4">
            Briefing <span className="text-[#cfd53f]">{ehBasico ? 'básico' : 'extenso'}</span>
          </h2>
          {role !== 'cliente' && client && (
            <p className="text-xs text-neutral-400 mt-1.5">
              {client.nome_empresa}
              {!ehBasico && ` · ${tipoLabel}`}
            </p>
          )}
        </div>
        <div className="h-1 bg-neutral-200 shrink-0">
          <div className="h-full bg-[#cfd53f] transition-all duration-300" style={{ width: `${completionPct}%` }} />
        </div>

        {/* Seções */}
        {SECTIONS.length > 1 && (
          <nav
            className="flex gap-5 px-5 sm:px-8 border-b border-neutral-200 overflow-x-auto overflow-y-hidden shrink-0"
            style={{ scrollbarWidth: 'none' }}
          >
            {SECTIONS.map((sec, idx) => {
              const feita = sec.questions.every((q) => respondida(q));
              const comFalta = sec.questions.some((q) => faltando.has(q.key));
              const ativa = activeSectionIdx === idx;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => irPara(idx)}
                  ref={(el) => {
                    // Rola só a barra de seções (scrollIntoView deslocaria a janela inteira).
                    const nav = el?.parentElement;
                    if (ativa && el && nav) nav.scrollLeft = el.offsetLeft - nav.clientWidth / 2 + el.clientWidth / 2;
                  }}
                  className={`py-3 text-[11px] font-bold uppercase tracking-wider whitespace-nowrap border-b-2 -mb-px transition-colors flex items-center gap-1.5 ${
                    ativa ? 'border-[#1d1d1b] text-neutral-900' : 'border-transparent text-neutral-400 hover:text-neutral-700'
                  }`}
                >
                  <span className={comFalta ? 'text-rose-600' : feita ? 'text-[#0025ff]' : ''}>{feita && !comFalta ? '✓' : dois(sec.num)}</span>
                  {sec.title}
                </button>
              );
            })}
          </nav>
        )}

        {/* Avisos */}
        {isCompleted && (
          <div className="bg-neutral-100 text-neutral-700 text-xs py-2 px-5 sm:px-8 shrink-0">
            {answeredCount === 0 ? 'Etapa concluída sem o formulário.' : 'Enviado. As respostas ficam só para leitura.'}
            {role !== 'admin' && answeredCount > 0 && ' Para mudar algo, fale com a VIC.'}
          </div>
        )}
        {erroEnvio && !isCompleted && (
          <div className="bg-rose-600 text-white text-xs font-bold py-2 px-5 sm:px-8 shrink-0">{erroEnvio}</div>
        )}
        {savedToast && (
          <div className="bg-[#0025ff] text-white text-xs font-bold py-2 px-5 sm:px-8 shrink-0 animate-fadeIn">{savedToast}</div>
        )}

        {/* Perguntas */}
        <div className="overflow-y-auto flex-1">
          <form onSubmit={handleSubmitFinal} className="max-w-2xl mx-auto px-5 sm:px-8 py-8">
            <div className="mb-9 space-y-3">
              <h3 className="font-display uppercase tracking-tight text-2xl text-neutral-900">
                <span className="text-[#0025ff] mr-2">{dois(currentSection.num)}</span>
                {currentSection.title}
              </h3>
              {currentSection.subtitle && <p className="text-sm text-neutral-500 -mt-1">{currentSection.subtitle}</p>}
              {currentSection.intro && (
                <div className="border-l-4 border-[#cfd53f] bg-neutral-50 rounded-r-2xl px-5 py-4 text-sm text-neutral-700 leading-relaxed whitespace-pre-line">
                  {currentSection.intro}
                </div>
              )}
            </div>
            <fieldset disabled={isCompleted} className="space-y-9 min-w-0">
              {currentSection.questions.map((q) => {
                const currentVal = formData[q.key];
                const isMissing = faltando.has(q.key);

                return (
                  <div key={q.key} className="space-y-3">
                    <label className="flex gap-3 text-[15px] font-bold text-neutral-900 leading-snug">
                      <span className="text-xs text-neutral-400 font-bold pt-1 tabular-nums shrink-0">{dois(q.id)}</span>
                      <span>
                        {q.label}
                        {q.required && <span className="text-[#ba327f] ml-1">*</span>}
                        {q.help && <span className="block text-xs font-normal text-neutral-500 leading-relaxed mt-1">{q.help}</span>}
                        {isMissing && <span className="block text-xs font-semibold text-rose-600 mt-1">Responda esta pergunta</span>}
                      </span>
                    </label>

                    <div className={`pl-8 ${isMissing ? '[&_input]:border-rose-400 [&_textarea]:border-rose-400' : ''}`}>
                      {q.type === 'input' && (
                        <input
                          type="text"
                          value={(currentVal as string) || ''}
                          onChange={(e) => handleTextChange(q.key, e.target.value)}
                          placeholder={q.placeholder || 'Sua resposta'}
                          className={campo}
                        />
                      )}

                      {q.type === 'textarea' && (
                        <textarea
                          rows={3}
                          value={(currentVal as string) || ''}
                          onChange={(e) => handleTextChange(q.key, e.target.value)}
                          placeholder={q.placeholder || 'Sua resposta'}
                          className={`${campo} resize-y`}
                        />
                      )}

                      {q.type === 'radio' && q.options && (
                        <div className="flex flex-wrap gap-2">
                          {q.options.map((opt) => (
                            <label key={opt} className={pilula(currentVal === opt)}>
                              <input
                                type="radio"
                                name={q.key}
                                value={opt}
                                checked={currentVal === opt}
                                onChange={() => handleRadioChange(q.key, opt)}
                                className="sr-only"
                              />
                              {opt}
                            </label>
                          ))}
                        </div>
                      )}

                      {q.type === 'checkbox_group' && q.options && (() => {
                        // Opções com explicação viram cartões (nome + significado); as simples, pílulas.
                        const comExplicacao = q.options.some((o) => partesOpcao(o)[1]);
                        return (
                          <div className={comExplicacao ? 'grid grid-cols-1 sm:grid-cols-2 gap-2' : 'flex flex-wrap gap-2'}>
                            {q.options.map((opt) => {
                              const marcada = Array.isArray(currentVal) ? currentVal.includes(opt) : currentVal === opt;
                              const [nome, explicacao] = partesOpcao(opt);
                              const input = (
                                <input
                                  type="checkbox"
                                  checked={marcada}
                                  onChange={() => handleCheckboxToggle(q.key, opt)}
                                  className="sr-only"
                                />
                              );
                              if (!comExplicacao) {
                                return (
                                  <label key={opt} className={pilula(marcada)}>
                                    {input}
                                    {nome}
                                  </label>
                                );
                              }
                              return (
                                <label
                                  key={opt}
                                  className={`block rounded-2xl border px-4 py-3 cursor-pointer select-none transition-colors ${
                                    marcada ? 'bg-[#1d1d1b] border-[#1d1d1b]' : 'bg-white border-neutral-200 hover:border-[#1d1d1b]'
                                  }`}
                                >
                                  {input}
                                  <span className={`flex items-center gap-1.5 text-sm font-bold ${marcada ? 'text-[#cfd53f]' : 'text-neutral-900'}`}>
                                    {marcada && <Check className="w-3.5 h-3.5" />}
                                    {nome}
                                  </span>
                                  {explicacao && (
                                    <span className={`block text-xs leading-snug mt-0.5 ${marcada ? 'text-neutral-300' : 'text-neutral-500'}`}>
                                      {explicacao}
                                    </span>
                                  )}
                                </label>
                              );
                            })}
                          </div>
                        );
                      })()}

                      {q.type === 'upload' && (
                        <div className="space-y-2">
                          {arquivosDa(q).map((f) => (
                            <div key={f.id} className="flex items-center gap-2 bg-neutral-100/70 rounded-2xl px-4 py-2.5 text-xs">
                              <Paperclip className="w-3.5 h-3.5 text-[#0025ff] shrink-0" />
                              <a
                                href={f.url}
                                download={f.nome}
                                target="_blank"
                                rel="noreferrer"
                                className="flex-1 truncate font-semibold text-neutral-800 hover:underline"
                              >
                                {f.nome}
                              </a>
                              {!isCompleted && (role !== 'cliente' || f.autor_uid === currentUser?.id) && (
                                <button
                                  type="button"
                                  onClick={() => briefingStep && deleteJornadaFile(briefingStep.id, arquivosEtapa.indexOf(f))}
                                  className="p-1 rounded-full text-neutral-400 hover:text-rose-600"
                                  aria-label={`Remover ${f.nome}`}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          ))}
                          {!isCompleted && briefingStep && (
                            <label className="flex items-center justify-center gap-2 border-2 border-dashed border-neutral-300 rounded-2xl py-5 text-xs font-bold uppercase tracking-wider text-neutral-500 hover:border-[#1d1d1b] hover:text-neutral-900 cursor-pointer transition-colors">
                              <Upload className="w-4 h-4" />
                              {enviandoArquivo === q.key ? 'Enviando…' : 'Anexar arquivos'}
                              <input
                                type="file"
                                multiple
                                className="hidden"
                                disabled={enviandoArquivo !== null}
                                onChange={(e) => {
                                  anexar(q, e.target.files);
                                  e.target.value = '';
                                }}
                              />
                            </label>
                          )}
                          {erroArquivo && enviandoArquivo === null && <p className="text-xs text-rose-600 font-semibold">{erroArquivo}</p>}
                          <div className="relative">
                            <Link className="w-4 h-4 text-neutral-400 absolute left-4 top-1/2 -translate-y-1/2" />
                            <input
                              type="url"
                              value={(currentVal as string) || ''}
                              onChange={(e) => handleTextChange(q.key, e.target.value)}
                              placeholder="Ou cole um link do Drive"
                              className={`${campo} pl-10`}
                            />
                          </div>
                          {!isCompleted && <p className="text-[11px] text-neutral-400">Até 500 KB por arquivo. Maiores, pelo link do Drive.</p>}
                        </div>
                      )}

                      {q.type === 'file_link' && (
                        <div className="relative">
                          <Link className="w-4 h-4 text-neutral-400 absolute left-4 top-1/2 -translate-y-1/2" />
                          <input
                            type="url"
                            value={(currentVal as string) || ''}
                            onChange={(e) => handleTextChange(q.key, e.target.value)}
                            placeholder="Link do Drive"
                            className={`${campo} pl-10`}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </fieldset>
          </form>
        </div>

        {/* Rodapé */}
        <div className="px-5 sm:px-8 py-4 border-t border-neutral-200 flex items-center justify-between gap-3 shrink-0">
          <div>
            {activeSectionIdx > 0 && (
              <button
                type="button"
                onClick={() => irPara(activeSectionIdx - 1)}
                className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-neutral-500 hover:text-neutral-900 transition-colors"
              >
                <ArrowLeft className="w-4 h-4" /> Voltar
              </button>
            )}
          </div>

          <div className="flex items-center gap-4">
            {isCompleted ? (
              <>
                {role === 'admin' && briefingStep && (
                  <button
                    type="button"
                    onClick={() => updateJornadaStatus(briefingStep.id, 'andamento')}
                    className="text-xs font-bold uppercase tracking-wider text-neutral-500 hover:text-neutral-900"
                  >
                    Reabrir para o cliente
                  </button>
                )}
                {!ultimaSecao ? (
                  <button
                    type="button"
                    onClick={() => setActiveSectionIdx((i) => i + 1)}
                    className="flex items-center gap-1.5 px-5 py-2.5 rounded-full text-xs font-bold uppercase tracking-wider bg-[#1d1d1b] text-white hover:bg-[#cfd53f] hover:text-[#1d1d1b] transition-colors"
                  >
                    Próxima <ArrowRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-5 py-2.5 rounded-full text-xs font-bold uppercase tracking-wider bg-[#1d1d1b] text-white hover:bg-[#cfd53f] hover:text-[#1d1d1b] transition-colors"
                  >
                    Fechar
                  </button>
                )}
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => handleSaveDraft(false)}
                  className="text-xs font-bold uppercase tracking-wider text-neutral-500 hover:text-neutral-900 transition-colors"
                >
                  Salvar
                </button>
                {!ultimaSecao ? (
                  <button
                    type="button"
                    onClick={() => irPara(activeSectionIdx + 1)}
                    className="flex items-center gap-1.5 px-5 py-2.5 rounded-full text-xs font-bold uppercase tracking-wider bg-[#1d1d1b] text-white hover:bg-[#cfd53f] hover:text-[#1d1d1b] transition-colors"
                  >
                    Próxima <ArrowRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleSubmitFinal}
                    className="flex items-center gap-1.5 px-5 py-2.5 rounded-full text-xs font-bold uppercase tracking-wider bg-[#cfd53f] text-[#1d1d1b] hover:bg-[#1d1d1b] hover:text-[#cfd53f] transition-colors"
                  >
                    <Check className="w-4 h-4" />
                    {role === 'cliente' ? 'Enviar para a VIC' : 'Concluir briefing'}
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
