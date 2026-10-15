import React, { useEffect, useState } from 'react';
import { formatarData, hojeLocal } from '../utils/datas';
import { useApp } from '../context/AppContext';
import { AcoesDemanda } from './AcoesDemanda';
import { Task, TaskFormat, TaskStatus, FORMAT_LABELS, STATUS_META, ORDEM_STATUS, corTexto, NovaDemandaDefaults } from '../types';
import { FileUploader } from './FileUploader';
import { CampoMencao, TextoComMencoes, mencoesNoTexto } from './CampoMencao';
import { EditavelComLinks, TextoComLinks } from './TextoComLinks';
import { VisualizadorArquivo, ArquivoVisualizavel, tipoVisualizacao } from './VisualizadorArquivo';
import { compressImageFile } from '../utils/fileUpload';
import {
  X,
  Calendar,
  Layers,
  Link,
  MessageSquare,
  Plus,
  Trash2,
  ExternalLink,
  Upload,
  Send,
  Lock,
  ShieldCheck,
  CheckCircle2,
  Paperclip,
  Download,
  Image as ImageIcon,
  FileText,
  Link2,
} from 'lucide-react';

/** Caixa de texto que cresce com o conteúdo (o texto inteiro fica visível, sem rolagem interna). */
const TextoAuto: React.FC<React.TextareaHTMLAttributes<HTMLTextAreaElement>> = (props) => {
  const ref = React.useRef<HTMLTextAreaElement>(null);
  const ajustar = React.useCallback(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight + 2}px`;
  }, []);
  React.useLayoutEffect(ajustar, [props.value, ajustar]);
  // A largura muda depois de abrir (janela, fontes): mede de novo.
  React.useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    let largura = el.clientWidth;
    const ro = new ResizeObserver(() => {
      if (el.clientWidth !== largura) {
        largura = el.clientWidth;
        ajustar();
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [ajustar]);
  return <textarea ref={ref} rows={2} {...props} style={{ ...props.style, resize: 'none', overflow: 'hidden' }} />;
};

/** Ícone do Google Drive (desenhado aqui, sem buscar imagem de fora). */
const IconeDrive: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 87.3 78" className={className} aria-hidden="true">
    <path d="m6.6 66.85 3.85 6.65c.8 1.4 1.95 2.5 3.3 3.3l13.75-23.8h-27.5c0 1.55.4 3.1 1.2 4.5z" fill="#0066da" />
    <path d="m43.65 25-13.75-23.8c-1.35.8-2.5 1.9-3.3 3.3l-25.4 44a9.06 9.06 0 0 0 -1.2 4.5h27.5z" fill="#00ac47" />
    <path d="m73.55 76.8c1.35-.8 2.5-1.9 3.3-3.3l1.6-2.75 7.65-13.25c.8-1.4 1.2-2.95 1.2-4.5h-27.502l5.852 11.5z" fill="#ea4335" />
    <path d="m43.65 25 13.75-23.8c-1.35-.8-2.9-1.2-4.5-1.2h-18.5c-1.6 0-3.15.45-4.5 1.2z" fill="#00832d" />
    <path d="m59.8 53h-32.3l-13.75 23.8c1.35.8 2.9 1.2 4.5 1.2h50.8c1.6 0 3.15-.45 4.5-1.2z" fill="#2684fc" />
    <path d="m73.4 26.5-12.7-22c-.8-1.4-1.95-2.5-3.3-3.3l-13.75 23.8 16.15 28h27.45c0-1.55-.4-3.1-1.2-4.5z" fill="#ffba00" />
  </svg>
);

interface TaskModalProps {
  task: Task | null;
  isOpen: boolean;
  onClose: () => void;
  isNew?: boolean;
  /** Valores iniciais de uma demanda nova (cliente, data, status, calendário). */
  defaults?: NovaDemandaDefaults;
}

export const TaskModal: React.FC<TaskModalProps> = ({ task: taskProp, isOpen, onClose, isNew = false, defaults }) => {
  const {
    role,
    tasks,
    clients,
    activeStaffName,
    createTask,
    updateTask,
    deleteTask,
    addComment,
    addTaskAttachment,
    removeTaskAttachment,
    updateTaskStatus,
    canCreateTask,
    canDeleteTask,
    canEditFullTask,
    canEditTaskStatusAndDrive,
    canViewInternalComments,
    currentTeamMember,
    currentUser,
    deleteTaskComment,
    calendarios,
    shareTask,
    revokeShare,
    pessoasMarcaveis,
    carregarMidias,
  } = useApp();

  // Versão sempre atualizada da demanda (comentários e anexos chegam em tempo real).
  const task = (taskProp && tasks.find((t) => t.id === taskProp.id)) || taskProp;

  const [clientId, setClientId] = useState<number>(task?.cliente_id || defaults?.cliente_id || clients[0]?.id || 1);
  const [nome, setNome] = useState(task?.nome || '');
  const [formato, setFormato] = useState<TaskFormat>(task?.formato || 'post');
  const [status, setStatus] = useState<TaskStatus>(task?.status || defaults?.status || 'tarefa');
  const [data, setData] = useState(task?.data || defaults?.data || hojeLocal());
  const [previsaoEntrega, setPrevisaoEntrega] = useState(task?.previsao_entrega || '');
  const [linkDrive, setLinkDrive] = useState(task?.link_drive || '');
  const [objetivo, setObjetivo] = useState(task?.objetivo || '');
  const [legenda, setLegenda] = useState(task?.legenda || '');
  const [descricao, setDescricao] = useState(task?.descricao || '');
  const [conteudo, setConteudo] = useState(task?.conteudo || '');
  const [slides, setSlides] = useState(task?.slides || []);
  const [cals, setCals] = useState<number[]>(task?.calendarios || defaults?.calendarios || []);
  const [newCommentText, setNewCommentText] = useState('');
  // Imagens a anexar no próximo comentário (quantas quiser; cada uma é guardada à parte).
  const [comentarioImagens, setComentarioImagens] = useState<string[]>([]);
  const [lendoImagens, setLendoImagens] = useState(false);
  // Imagens já anexadas nos comentários (id → imagem), carregadas ao abrir a demanda.
  const [midias, setMidias] = useState<Record<string, string>>({});
  const [salvando, setSalvando] = useState(false);
  // Comentário da agência nasce interno; marcar a caixa torna visível para o cliente.
  const [isCommentPublic, setIsCommentPublic] = useState(false);
  const [arrastandoItem, setArrastandoItem] = useState<number | null>(null);
  const [avisoLink, setAvisoLink] = useState<string | null>(null);
  // Arquivo aberto no visualizador (imagem/PDF sem baixar)
  const [vendo, setVendo] = useState<ArquivoVisualizavel | null>(null);

  if (!isOpen) return null;

  const isClientRole = role === 'cliente';
  const isEquipeRole = role === 'equipe';
  const isAdminRole = role === 'admin';

  const handleAddSlide = () => {
    if (!canEditFullTask) return;
    setSlides([
      ...slides,
      {
        id: `slide_${Date.now()}`,
        ordem: slides.length + 1,
        texto: '',
        imagem: '',
        imagem_nome: '',
      },
    ]);
  };

  const handleRemoveSlide = (idx: number) => {
    if (!canEditFullTask) return;
    const updated = slides.filter((_, i) => i !== idx);
    setSlides(updated.map((s, i) => ({ ...s, ordem: i + 1 })));
  };

  const handleUpdateSlide = (idx: number, field: 'texto' | 'imagem' | 'imagem_nome', value: string) => {
    if (!canEditFullTask) return;
    const updated = [...slides];
    updated[idx] = { ...updated[idx], [field]: value };
    setSlides(updated);
  };

  // Só fecha quando salvou de verdade (se o banco recusar, o que foi digitado continua na tela).
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isClientRole || salvando) return;
    setSalvando(true);
    let ok = true;
    try {
      if (isNew && canCreateTask) {
        await createTask({
          cliente_id: clientId,
          nome,
          formato,
          status,
          data,
          previsao_entrega: previsaoEntrega || undefined,
          link_drive: linkDrive || undefined,
          objetivo: objetivo || undefined,
          legenda: legenda || undefined,
          descricao: descricao || undefined,
          conteudo: conteudo || undefined,
          origem: 'admin',
          calendarios: cals,
          slides,
          comentarios: [],
        });
      } else if (task) {
        if (canEditFullTask) {
          // Admin: tudo (campo esvaziado é apagado no banco)
          ok = await updateTask(task.id, {
            cliente_id: clientId,
            nome,
            formato,
            status,
            data,
            previsao_entrega: previsaoEntrega || undefined,
            link_drive: linkDrive || undefined,
            objetivo: objetivo || undefined,
            legenda: legenda || undefined,
            descricao: descricao || undefined,
            conteudo: conteudo || undefined,
            calendarios: cals,
            slides,
          });
        } else if (canEditTaskStatusAndDrive) {
          // Equipe: só status e link do Drive
          ok = await updateTask(task.id, {
            status,
            link_drive: linkDrive || undefined,
          });
        }
      }
    } catch {
      ok = false;
    }
    setSalvando(false);
    if (ok) onClose();
  };

  const handleAddCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!task || (!newCommentText.trim() && comentarioImagens.length === 0)) return;

    const publico = isClientRole ? true : isCommentPublic;
    // Comentário interno só marca gente da agência (o cliente não o veria).
    const marcaveis = pessoasMarcaveis(publico ? task.cliente_id : null);
    const imagens = comentarioImagens;
    setNewCommentText('');
    setComentarioImagens([]);
    await addComment(task.id, newCommentText, publico, imagens, mencoesNoTexto(newCommentText, marcaveis));
  };

  // Várias imagens de uma vez (escolhidas, arrastadas ou coladas); cada uma é comprimida.
  const escolherImagensComentario = async (files?: FileList | File[] | null) => {
    const lista = Array.from(files || []);
    if (lista.length === 0) return;
    const naoImagens = lista.filter((f) => !f.type.startsWith('image/'));
    if (naoImagens.length) alert('Só imagens (JPG, PNG ou WEBP). Para outros arquivos, use um link do Google Drive no comentário.');
    setLendoImagens(true);
    for (const file of lista.filter((f) => f.type.startsWith('image/'))) {
      try {
        const url = await compressImageFile(file);
        setComentarioImagens((atuais) => [...atuais, url]);
      } catch {
        alert(`Não foi possível ler a imagem "${file.name}". Tente outra.`);
      }
    }
    setLendoImagens(false);
  };

  // Busca as imagens dos comentários que ainda não foram carregadas.
  const idsImagens = (task?.comentarios || []).flatMap((c) => c.imagens || []);
  const faltamImagens = idsImagens.some((id) => !(id in midias));
  useEffect(() => {
    if (!task || !faltamImagens) return;
    let ativo = true;
    carregarMidias(task.id, task.cliente_id).then((m) => ativo && setMidias((atual) => ({ ...atual, ...m })));
    return () => {
      ativo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [task?.id, idsImagens.join(',')]);

  const currentClient = clients.find((c) => c.id === clientId) || clients[0];
  const statusInfo = STATUS_META[status] || STATUS_META.tarefa;

  // Filter comments for client view: clients only see public comments!
  const visibleComments = (task?.comentarios || []).filter((c) => {
    if (isClientRole) return c.publico;
    return true;
  });

  // ---------- Descrição (itens com texto e, se quiser, imagem) ----------
  const imagemNoItem = async (idx: number, file?: File | null) => {
    if (!file || !isAdminRole) return;
    if (!file.type.startsWith('image/')) {
      alert('Só imagens (JPG, PNG ou WEBP). Outros arquivos vão em Anexos.');
      return;
    }
    try {
      const url = await compressImageFile(file);
      setSlides((prev) => prev.map((s, i) => (i === idx ? { ...s, imagem: url, imagem_nome: file.name } : s)));
    } catch {
      alert('Não foi possível ler essa imagem. Tente outra.');
    }
  };
  const imagemDoEvento = (items?: DataTransferItemList | null, files?: FileList | null) => {
    const f = Array.from(files || []).find((x) => x.type.startsWith('image/'));
    if (f) return f;
    const it = Array.from(items || []).find((x) => x.kind === 'file' && x.type.startsWith('image/'));
    return it ? it.getAsFile() : null;
  };

  // ---------- Links (Drive e link público) ----------
  const linkPublico = task?.share_token ? `${window.location.origin}/d/${task.share_token}` : null;
  const avisar = (msg: string) => {
    setAvisoLink(msg);
    setTimeout(() => setAvisoLink(null), 2500);
  };
  const copiarTexto = async (texto: string) => {
    try {
      await navigator.clipboard.writeText(texto);
      avisar('Link copiado.');
    } catch {
      avisar(texto);
    }
  };

  const caixa = 'bg-white p-4 rounded-2xl border border-neutral-200 shadow-sm';
  const rotulo = 'block text-xs font-bold uppercase tracking-wider text-neutral-500 mb-1';
  const campo =
    'w-full text-xs bg-neutral-50 border border-neutral-300 rounded-xl px-3 py-2 text-neutral-800 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]';
  const iconeBtn =
    'w-10 h-10 rounded-xl border border-neutral-200 bg-white flex items-center justify-center hover:bg-neutral-100 transition-colors disabled:opacity-40';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-6 bg-black/70 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-6xl bg-white rounded-3xl shadow-2xl overflow-hidden border border-neutral-200 my-auto max-h-[94vh] lg:h-[94vh] flex flex-col">
        {/* Cabeçalho */}
        <div className="flex items-center justify-between px-6 py-4 bg-[#1d1d1b] text-white shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-3.5 h-3.5 rounded-full shrink-0" style={{ backgroundColor: statusInfo.color }} />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#cfd53f] truncate">
                  {isNew ? '+ Nova demanda' : `${currentClient?.nome_empresa} · ${FORMAT_LABELS[formato]}`}
                </span>
                {isEquipeRole && (
                  <span className="px-2 rounded-full text-[9px] font-bold bg-blue-900 text-blue-200 uppercase shrink-0">
                    Equipe ({currentTeamMember?.nome})
                  </span>
                )}
              </div>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-full text-neutral-400 hover:text-white hover:bg-neutral-800" aria-label="Fechar">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Corpo: esquerda = a demanda; direita = aprovação, comentários, anexos e links */}
        <div className="flex-1 min-h-0 overflow-y-auto lg:overflow-hidden bg-[#f9f9f9]">
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_400px] lg:h-full">
            {/* ===== ESQUERDA ===== */}
            <form id="task-form" onSubmit={handleSave} className="space-y-4 min-w-0 p-4 sm:p-6 lg:overflow-y-auto [scrollbar-gutter:stable]">
              {/* Nome */}
              <div className={caixa}>
                <label className={rotulo}>Demanda</label>
                {isAdminRole ? (
                  <input
                    type="text"
                    required
                    placeholder="Ex: Carrossel Dia das Mães - 5 Dicas Especiais"
                    value={nome}
                    onChange={(e) => setNome(e.target.value)}
                    className="w-full text-base font-bold bg-neutral-50 border border-neutral-300 rounded-xl px-3.5 py-2 text-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
                  />
                ) : (
                  <h2 className="text-lg font-bold text-neutral-900 leading-snug">{nome}</h2>
                )}
              </div>

              {/* Cliente | Formato | Data | Status (+ calendários) */}
              <div className={`${caixa} space-y-3`}>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className={rotulo}>Cliente</label>
                    {isAdminRole && isNew ? (
                      <select value={clientId} onChange={(e) => setClientId(Number(e.target.value))} className={campo}>
                        {clients.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.nome_empresa}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <div className="text-xs font-bold text-neutral-800 py-2">{currentClient?.nome_empresa}</div>
                    )}
                  </div>
                  <div>
                    <label className={rotulo}>Formato</label>
                    {isAdminRole ? (
                      <select value={formato} onChange={(e) => setFormato(e.target.value as TaskFormat)} className={campo}>
                        {Object.entries(FORMAT_LABELS).map(([k, v]) => (
                          <option key={k} value={k}>
                            {v}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <div className="text-xs font-bold text-neutral-800 py-2">{FORMAT_LABELS[formato]}</div>
                    )}
                  </div>
                  <div>
                    <label className={rotulo}>Data</label>
                    {isAdminRole ? (
                      <input type="date" value={data} onChange={(e) => setData(e.target.value)} className={campo} />
                    ) : (
                      <div className="text-xs font-bold text-neutral-800 py-2 flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-neutral-400" />
                        {formatarData(data)}
                      </div>
                    )}
                  </div>
                  <div>
                    <label className={rotulo}>Status</label>
                    {canEditTaskStatusAndDrive ? (
                      <select value={status} onChange={(e) => setStatus(e.target.value as TaskStatus)} className={campo}>
                        {ORDEM_STATUS.map((k) => (
                          <option key={k} value={k}>
                            {STATUS_META[k].label}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span
                        className="inline-block mt-1 px-3 py-1 rounded-full text-xs font-bold"
                        style={{ backgroundColor: statusInfo.color, color: corTexto(statusInfo.color) }}
                      >
                        {statusInfo.label}
                      </span>
                    )}
                  </div>
                </div>

                {(() => {
                  const doCliente = calendarios.filter((c) => c.cliente_id === clientId);
                  if (doCliente.length === 0) return null;
                  const validos = cals.filter((id) => doCliente.some((c) => c.id === id));
                  if (!isAdminRole && validos.length === 0) return null;
                  return (
                    <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-neutral-100">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 mr-1">Calendários</span>
                      {(isAdminRole ? doCliente : doCliente.filter((c) => validos.includes(c.id))).map((c) => {
                        const marcado = validos.includes(c.id);
                        return (
                          <button
                            key={c.id}
                            type="button"
                            disabled={!isAdminRole}
                            onClick={() => setCals(marcado ? validos.filter((x) => x !== c.id) : [...validos, c.id])}
                            className={`px-3 py-1 rounded-full text-xs font-bold border ${
                              marcado ? 'bg-[#1d1d1b] text-white border-[#1d1d1b]' : 'bg-white text-neutral-600 border-neutral-300 hover:border-neutral-500'
                            }`}
                          >
                            {marcado ? '✓ ' : ''}
                            {c.nome}
                          </button>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>

              {/* Solicitação: só em demandas que vieram de um pedido do cliente */}
              {!isNew && task?.origem === 'cliente' && (
                <div className="bg-white p-4 rounded-2xl border-2 border-[#ba327f] shadow-sm">
                  <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-4">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-[#ba327f] mb-1">Solicitação</label>
                      {isAdminRole ? (
                        <TextoAuto
                          placeholder="O que o cliente pediu..."
                          value={descricao}
                          onChange={(e) => setDescricao(e.target.value)}
                          className="w-full text-xs bg-neutral-50 border border-neutral-300 rounded-xl p-2.5 text-neutral-800 focus:outline-none focus:ring-2 focus:ring-[#ba327f]"
                        />
                      ) : (
                        <p className="text-xs text-neutral-800 leading-relaxed whitespace-pre-line">{descricao || 'Não informado.'}</p>
                      )}
                    </div>
                    <div className="sm:w-44">
                      <label className="block text-xs font-bold uppercase tracking-wider text-[#ba327f] mb-1">Prazo desejado</label>
                      {isAdminRole ? (
                        <input
                          type="date"
                          value={previsaoEntrega}
                          onChange={(e) => setPrevisaoEntrega(e.target.value)}
                          className="w-full text-xs font-semibold bg-neutral-100 border border-neutral-300 rounded-xl px-3 py-1.5 text-neutral-800 focus:outline-none focus:ring-2 focus:ring-[#ba327f]"
                        />
                      ) : (
                        <p className="text-xs font-semibold text-neutral-800 py-1.5">{formatarData(previsaoEntrega) || 'A definir'}</p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Descrição: itens com texto e imagem opcional (arrastar, colar ou ícone) */}
              <div className={`${caixa} space-y-3`}>
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500">Descrição {slides.length > 1 ? `(${slides.length})` : ''}</label>
                  {isAdminRole && (
                    <button
                      type="button"
                      onClick={handleAddSlide}
                      className="flex items-center gap-1 text-xs font-bold text-[#0025ff] hover:underline"
                    >
                      <Plus className="w-3.5 h-3.5" /> Adicionar item
                    </button>
                  )}
                </div>

                {slides.length === 0 ? (
                  isAdminRole ? (
                    <button
                      type="button"
                      onClick={handleAddSlide}
                      className="w-full py-6 text-center text-xs text-neutral-400 border-2 border-dashed border-neutral-200 rounded-xl hover:border-neutral-400 hover:text-neutral-600"
                    >
                      + Escrever a descrição
                    </button>
                  ) : (
                    <p className="text-xs text-neutral-400 italic">Sem descrição.</p>
                  )
                ) : (
                  <div className="space-y-3">
                    {slides.map((slide, idx) => (
                      <div
                        key={slide.id}
                        onDragOver={(e) => {
                          if (!isAdminRole) return;
                          e.preventDefault();
                          setArrastandoItem(idx);
                        }}
                        onDragLeave={() => setArrastandoItem((a) => (a === idx ? null : a))}
                        onDrop={(e) => {
                          if (!isAdminRole) return;
                          e.preventDefault();
                          setArrastandoItem(null);
                          imagemNoItem(idx, imagemDoEvento(e.dataTransfer.items, e.dataTransfer.files));
                        }}
                        className={`rounded-xl border p-3 flex flex-col gap-2.5 transition-colors ${
                          arrastandoItem === idx ? 'border-2 border-dashed border-[#1d1d1b] bg-[#cfd53f]/10' : 'border-neutral-200 bg-neutral-50'
                        }`}
                      >
                        <div className="min-w-0 space-y-1">
                          {slides.length > 1 && <span className="text-[10px] font-black text-neutral-400">#{idx + 1}</span>}
                          {isAdminRole ? (
                            // Com link no texto: mostra o link clicável; clicar no resto volta a editar.
                            <EditavelComLinks
                              valor={slide.texto || ''}
                              className="w-full text-xs bg-white border border-neutral-300 rounded-xl p-2.5 text-neutral-800 leading-relaxed"
                              renderEditor={({ autoFocus, onFocus, onBlur }) => (
                                <TextoAuto
                                  autoFocus={autoFocus}
                                  onFocus={onFocus}
                                  onBlur={onBlur}
                                  placeholder="Escreva aqui. Para pôr uma imagem: arraste, cole (Ctrl+V) ou use o ícone."
                                  value={slide.texto || ''}
                                  onChange={(e) => handleUpdateSlide(idx, 'texto', e.target.value)}
                                  onPaste={(e) => {
                                    const f = imagemDoEvento(e.clipboardData.items, e.clipboardData.files);
                                    if (f) {
                                      e.preventDefault();
                                      imagemNoItem(idx, f);
                                    }
                                  }}
                                  className="w-full text-xs bg-white border border-neutral-300 rounded-xl p-2.5 text-neutral-800 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
                                />
                              )}
                            />
                          ) : (
                            slide.texto && <TextoComLinks texto={slide.texto} className="text-xs text-neutral-800 whitespace-pre-line leading-relaxed break-words" />
                          )}
                        </div>

                        {(slide.imagem || isAdminRole) && (
                          <div className="flex items-end gap-2">
                            {slide.imagem ? (
                              <div className="relative group">
                                <button type="button" onClick={() => setVendo({ nome: slide.imagem_nome || `Imagem ${idx + 1}`, url: slide.imagem! })} title="Ver ampliada">
                                  <img src={slide.imagem} alt={`Imagem ${idx + 1}`} className="max-h-72 max-w-full w-auto object-contain rounded-lg border border-neutral-200 bg-white cursor-zoom-in" />
                                </button>
                                {isAdminRole && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      handleUpdateSlide(idx, 'imagem', '');
                                      handleUpdateSlide(idx, 'imagem_nome', '');
                                    }}
                                    className="absolute top-1 right-1 p-1 rounded-full bg-white/90 text-rose-600 opacity-0 group-hover:opacity-100 shadow"
                                    title="Tirar imagem"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            ) : null}
                            {isAdminRole && (
                              <div className="flex items-center gap-1">
                                <label className="p-2 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-100 text-neutral-600 cursor-pointer" title={slide.imagem ? 'Trocar imagem' : 'Pôr imagem'}>
                                  <ImageIcon className="w-4 h-4" />
                                  <input
                                    type="file"
                                    accept="image/png,image/jpeg,image/webp"
                                    className="hidden"
                                    onChange={(e) => {
                                      imagemNoItem(idx, e.target.files?.[0]);
                                      e.target.value = '';
                                    }}
                                  />
                                </label>
                                {slides.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveSlide(idx)}
                                    className="p-2 rounded-lg text-neutral-400 hover:text-rose-600"
                                    title="Excluir item"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Objetivo | Legenda */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className={caixa}>
                  <label className={rotulo}>Objetivo</label>
                  {isAdminRole ? (
                    <TextoAuto
                      placeholder="Ex: Divulgar novos produtos e impulsionar visitas ao site."
                      value={objetivo}
                      onChange={(e) => setObjetivo(e.target.value)}
                      className={campo}
                    />
                  ) : (
                    <p className="text-xs text-neutral-700 leading-relaxed whitespace-pre-line">{objetivo || 'Não informado.'}</p>
                  )}
                </div>
                <div className={caixa}>
                  <label className={rotulo}>Legenda</label>
                  {isAdminRole ? (
                    <TextoAuto
                      placeholder="Texto completo para publicação..."
                      value={legenda}
                      onChange={(e) => setLegenda(e.target.value)}
                      className={campo}
                    />
                  ) : (
                    <div className="text-xs text-neutral-800 leading-relaxed whitespace-pre-line">
                      {legenda || 'Nenhuma legenda redigida ainda.'}
                    </div>
                  )}
                </div>
              </div>
            </form>

            {/* ===== DIREITA (fica parada; rola sozinha se precisar) ===== */}
            <div className="space-y-4 min-w-0 p-4 sm:p-6 lg:pl-0 lg:overflow-y-auto">
              {/* Aprovação (quando a demanda espera o cliente) */}
              {!isNew && task && <AcoesDemanda task={task} onDone={onClose} mostrarLink={false} />}

              {/* Comentários */}
              {!isNew && task && (
                <div className={`${caixa} space-y-3`}>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-800 flex items-center gap-2">
                    <MessageSquare className="w-4 h-4 text-[#ba327f]" />
                    Comentários ({visibleComments.length})
                  </h3>
                  {visibleComments.length === 0 ? (
                    <p className="text-xs text-neutral-400 py-2">Nenhum comentário ainda.</p>
                  ) : (
                    <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                      {visibleComments.map((comm) => (
                        <div
                          key={comm.id}
                          className={`p-2.5 rounded-xl text-xs space-y-1 ${
                            comm.autor_tipo === 'cliente'
                              ? 'bg-amber-50 border border-amber-200'
                              : comm.publico
                              ? 'bg-neutral-50 border border-neutral-200'
                              : 'bg-purple-50 border border-purple-200'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-neutral-900 truncate">
                              {comm.autor_nome}
                              {!comm.publico && (
                                <span className="ml-1.5 px-1.5 rounded bg-purple-200 text-purple-900 font-bold text-[9px] uppercase">🔒 Interna</span>
                              )}
                            </span>
                            <span className="flex items-center gap-1 text-[10px] text-neutral-400 shrink-0">
                              {formatarData(comm.criado_em)}
                              {(role === 'admin' || (!comm.publico && !!comm.autor_uid && comm.autor_uid === currentUser?.id)) && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (confirm('Excluir este comentário?')) deleteTaskComment(task.id, comm);
                                  }}
                                  className="p-0.5 rounded text-neutral-400 hover:text-rose-600"
                                  title="Excluir comentário"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              )}
                            </span>
                          </div>
                          {!((comm.imagem || comm.imagens?.length) && (comm.texto === '(imagem)' || comm.texto === '(imagens)')) && (
                            <TextoComMencoes texto={comm.texto} mencoes={comm.mencoes} className="text-neutral-700 leading-snug whitespace-pre-line break-words" />
                          )}
                          {!!comm.imagens?.length && (
                            <div className="mt-1 flex flex-wrap gap-1.5">
                              {comm.imagens.map((id, i) =>
                                midias[id] ? (
                                  <button
                                    key={id}
                                    type="button"
                                    onClick={() => setVendo({ nome: `Imagem ${i + 1} de ${comm.autor_nome}`, url: midias[id] })}
                                    title="Ver ampliada"
                                  >
                                    <img src={midias[id]} alt={`Imagem ${i + 1} de ${comm.autor_nome}`} className="h-20 w-20 object-cover rounded-lg border border-neutral-200 bg-white cursor-zoom-in" />
                                  </button>
                                ) : (
                                  <span key={id} className="h-20 w-20 rounded-lg border border-neutral-200 bg-neutral-100 animate-pulse" />
                                )
                              )}
                            </div>
                          )}
                          {comm.imagem && (
                            <button type="button" onClick={() => setVendo({ nome: `Imagem de ${comm.autor_nome}`, url: comm.imagem! })} title="Ver ampliada">
                              <img src={comm.imagem} alt={`Imagem de ${comm.autor_nome}`} className="mt-1 max-h-40 rounded-lg border border-neutral-200 bg-white cursor-zoom-in" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  <form onSubmit={handleAddCommentSubmit} className="space-y-2 pt-2 border-t border-neutral-100">
                    <div className="flex gap-1.5">
                      <CampoMencao
                        paraCima
                        placeholder={isClientRole ? 'Escrever um comentário...' : 'Escrever um comentário... (@ para marcar)'}
                        value={newCommentText}
                        onChange={setNewCommentText}
                        onPaste={(e) => {
                          const imgs = Array.from(e.clipboardData.files).filter((f) => f.type.startsWith('image/'));
                          if (imgs.length) {
                            e.preventDefault();
                            escolherImagensComentario(imgs);
                          }
                        }}
                        pessoas={task ? pessoasMarcaveis(isClientRole || isCommentPublic ? task.cliente_id : null) : []}
                        className="w-full text-xs bg-neutral-50 border border-neutral-300 rounded-xl px-3 py-2 text-neutral-800 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
                      />
                      <label className="flex items-center px-2.5 rounded-xl border border-neutral-300 bg-white hover:bg-neutral-100 text-neutral-600 cursor-pointer shrink-0" title="Anexar imagens ao comentário (pode escolher várias)">
                        <ImageIcon className="w-3.5 h-3.5" />
                        <input
                          type="file"
                          multiple
                          accept="image/png,image/jpeg,image/webp"
                          className="hidden"
                          onChange={(e) => {
                            escolherImagensComentario(e.target.files);
                            e.target.value = '';
                          }}
                        />
                      </label>
                      <button
                        type="submit"
                        disabled={lendoImagens || (!newCommentText.trim() && comentarioImagens.length === 0)}
                        className="bg-[#1d1d1b] text-white hover:bg-[#cfd53f] hover:text-[#1d1d1b] px-3 rounded-xl disabled:opacity-40 shrink-0"
                        aria-label="Enviar comentário"
                      >
                        <Send className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {(comentarioImagens.length > 0 || lendoImagens) && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {comentarioImagens.map((url, i) => (
                          <span key={i} className="relative">
                            <img src={url} alt={`Imagem ${i + 1} a enviar`} className="h-12 w-12 object-cover rounded-lg border border-neutral-200" />
                            <button
                              type="button"
                              onClick={() => setComentarioImagens((l) => l.filter((_, j) => j !== i))}
                              className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-rose-600 text-white flex items-center justify-center"
                              title="Remover esta imagem"
                              aria-label={`Remover imagem ${i + 1}`}
                            >
                              <X className="w-2.5 h-2.5" />
                            </button>
                          </span>
                        ))}
                        {lendoImagens && <span className="text-[11px] text-neutral-500">Preparando imagens…</span>}
                      </div>
                    )}
                    {!isClientRole && (
                      <label className="flex items-center gap-1.5 text-[11px] text-neutral-600 cursor-pointer">
                        <input type="checkbox" checked={isCommentPublic} onChange={(e) => setIsCommentPublic(e.target.checked)} />
                        Visível para o cliente (sem marcar, é nota interna)
                      </label>
                    )}
                  </form>
                </div>
              )}

              {/* Anexos */}
              {!isNew && task && (
                <div className={`${caixa} space-y-3`}>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-800 flex items-center gap-2">
                    <Paperclip className="w-4 h-4 text-[#0025ff]" />
                    Anexos ({(task.arquivos || []).length})
                  </h3>
                  {(task.arquivos || []).length === 0 ? (
                    <p className="text-xs text-neutral-400">Nenhum anexo.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {(task.arquivos || []).map((file) => (
                        <div key={file.id} className="p-2 rounded-xl bg-neutral-50 border border-neutral-200 flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => setVendo(file)}
                            className="flex items-center gap-2 min-w-0 text-left text-xs font-semibold text-neutral-800 hover:text-[#0025ff]"
                            title={tipoVisualizacao(file) === 'nenhuma' ? 'Este tipo só baixando' : 'Ver sem baixar'}
                          >
                            {tipoVisualizacao(file) === 'imagem' ? (
                              <img src={file.url} alt="" className="w-10 h-10 rounded-md object-cover border border-neutral-200 bg-white shrink-0" />
                            ) : (
                              <FileText className="w-4 h-4 text-[#0025ff] shrink-0" />
                            )}
                            <span className="min-w-0">
                              <span className="block truncate">{file.nome}</span>
                              <span className="block text-[10px] font-normal text-neutral-500 truncate">
                                {[
                                  file.autor_nome ? `por ${file.autor_nome}${file.autor_tipo === 'cliente' ? ' (cliente)' : ''}` : 'autor não registrado',
                                  formatarData(file.criado_em),
                                ]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </span>
                            </span>
                          </button>
                          <span className="flex items-center gap-1 shrink-0">
                            <a href={file.url} download={file.nome} target="_blank" rel="noreferrer" className="p-1 rounded-md text-neutral-400 hover:text-black" title="Baixar">
                              <Download className="w-3.5 h-3.5" />
                            </a>
                            {!isClientRole && (
                              <button
                                type="button"
                                onClick={() => removeTaskAttachment(task.id, file.id)}
                                className="p-1 rounded-md text-neutral-400 hover:text-rose-600"
                                title="Excluir anexo"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                  {!isClientRole && (
                    <FileUploader
                      compact
                      buttonText="Anexar arquivo"
                      helperText="imagens ou PDF/planilhas até 500 KB (maior: link do Drive)"
                      onFileUploaded={(uploaded) => {
                        addTaskAttachment(task.id, {
                          id: `att_${crypto.randomUUID()}`,
                          nome: uploaded.nome,
                          url: uploaded.url,
                          tamanho: uploaded.tamanho,
                          tipo_mime: uploaded.tipo_mime,
                          criado_em: hojeLocal(),
                        });
                      }}
                    />
                  )}
                </div>
              )}

              {/* Links: linha do Google Drive e link público */}
              {(linkDrive || canEditTaskStatusAndDrive || (isAdminRole && !isNew)) && (
                <div className={`${caixa} space-y-3`}>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-800">Links</h3>

                  {/* Google Drive: a agência cola o link na linha; todos abrem pelo ícone */}
                  {(linkDrive || canEditTaskStatusAndDrive) && (
                    <div className="flex items-center gap-2">
                      {linkDrive ? (
                        <a href={linkDrive} target="_blank" rel="noopener noreferrer" className={iconeBtn + ' shrink-0'} title="Abrir no Google Drive">
                          <IconeDrive className="w-5 h-5" />
                        </a>
                      ) : (
                        <span className={iconeBtn + ' shrink-0 opacity-50'} title="Sem link do Drive">
                          <IconeDrive className="w-5 h-5 grayscale" />
                        </span>
                      )}
                      {canEditTaskStatusAndDrive ? (
                        <input
                          type="url"
                          placeholder="Cole aqui o link do Google Drive"
                          value={linkDrive}
                          onChange={(e) => setLinkDrive(e.target.value)}
                          className={campo}
                          aria-label="Link do Google Drive"
                        />
                      ) : (
                        <a href={linkDrive} target="_blank" rel="noopener noreferrer" className="text-xs font-bold text-[#0025ff] hover:underline">
                          Abrir no Google Drive
                        </a>
                      )}
                    </div>
                  )}

                  {/* Link público (administração) */}
                  {isAdminRole && !isNew && task && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          if (linkPublico) return copiarTexto(linkPublico);
                          const token = await shareTask(task.id);
                          if (token) copiarTexto(`${window.location.origin}/d/${token}`);
                        }}
                        className={`${iconeBtn} shrink-0 ${linkPublico ? 'text-[#0025ff] border-[#0025ff]/40' : 'text-neutral-500'}`}
                        title={linkPublico ? 'Copiar link público' : 'Gerar e copiar link público'}
                      >
                        <Link2 className="w-5 h-5" />
                      </button>
                      <span className="text-xs text-neutral-600 flex-1 min-w-0">
                        {linkPublico ? 'Link público ativo (clique no ícone para copiar)' : 'Gerar link público (quem tiver o link vê sem login)'}
                      </span>
                      {linkPublico && (
                        <button
                          type="button"
                          onClick={async () => {
                            if (!confirm('Desativar o link público? Quem tiver o endereço não conseguirá mais abrir.')) return;
                            await revokeShare(task.id);
                            avisar('Link público desativado.');
                          }}
                          className="text-[11px] font-bold text-rose-600 hover:underline shrink-0"
                        >
                          desativar
                        </button>
                      )}
                    </div>
                  )}
                  {avisoLink && <p className="text-[11px] font-bold text-emerald-700 break-all">{avisoLink}</p>}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Rodapé */}
        <div className="px-6 py-4 bg-white border-t border-neutral-200 flex items-center justify-between gap-3 shrink-0">
          <div>
            {!isNew && task && canDeleteTask && (
              <button
                type="button"
                onClick={() => {
                  if (confirm('Tem certeza que deseja excluir esta demanda?')) {
                    deleteTask(task.id);
                    onClose();
                  }
                }}
                className="text-red-600 hover:text-red-700 text-xs font-bold uppercase tracking-wider px-3 py-2 rounded-lg hover:bg-red-50"
              >
                Excluir Demanda
              </button>
            )}
          </div>
          <div className="flex items-center gap-3">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wider text-neutral-600 hover:bg-neutral-100">
              {isClientRole ? 'Fechar' : 'Cancelar'}
            </button>
            {!isClientRole && (
              <button
                type="submit"
                form="task-form"
                disabled={salvando}
                className="disabled:opacity-50 bg-[#1d1d1b] text-white hover:bg-[#cfd53f] hover:text-[#1d1d1b] px-6 py-2.5 rounded-full text-xs font-bold uppercase tracking-wider shadow-md"
              >
                {isNew ? 'Criar Demanda' : isEquipeRole ? 'Salvar (Status e Drive)' : 'Salvar Alterações'}
              </button>
            )}
          </div>
        </div>
      </div>
      {vendo && <VisualizadorArquivo arquivo={vendo} onClose={() => setVendo(null)} />}
    </div>
  );
};
