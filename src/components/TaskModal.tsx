import React, { useState } from 'react';
import { formatarData, hojeLocal } from '../utils/datas';
import { useApp } from '../context/AppContext';
import { AcoesDemanda } from './AcoesDemanda';
import { Task, TaskFormat, TaskStatus, FORMAT_LABELS, STATUS_META, corTexto, NovaDemandaDefaults } from '../types';
import { FileUploader } from './FileUploader';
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
} from 'lucide-react';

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
  const [comentarioImagem, setComentarioImagem] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  // Comentário da agência nasce interno; marcar a caixa torna visível para o cliente.
  const [isCommentPublic, setIsCommentPublic] = useState(false);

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
    if (!task || (!newCommentText.trim() && !comentarioImagem)) return;

    await addComment(task.id, newCommentText, isClientRole ? true : isCommentPublic, comentarioImagem || undefined);
    setNewCommentText('');
    setComentarioImagem(null);
  };

  const escolherImagemComentario = async (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      alert('Envie uma imagem (JPG ou PNG). Para outros arquivos, use um link do Google Drive no comentário.');
      return;
    }
    try {
      setComentarioImagem(await compressImageFile(file));
    } catch {
      alert('Não foi possível ler essa imagem. Tente outra.');
    }
  };

  const currentClient = clients.find((c) => c.id === clientId) || clients[0];
  const statusInfo = STATUS_META[status] || STATUS_META.tarefa;

  // Filter comments for client view: clients only see public comments!
  const visibleComments = (task?.comentarios || []).filter((c) => {
    if (isClientRole) return c.publico;
    return true;
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/70 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-4xl bg-white rounded-3xl shadow-2xl overflow-hidden border border-neutral-200 my-auto max-h-[92vh] flex flex-col">
        {/* Top Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-[#1d1d1b] text-white shrink-0">
          <div className="flex items-center gap-3">
            <span
              className="w-3.5 h-3.5 rounded-full shrink-0"
              style={{ backgroundColor: statusInfo.color }}
            />
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#cfd53f]">
                  {currentClient?.nome_empresa} · {FORMAT_LABELS[formato]}
                </span>
                {isClientRole && (
                  <span className="px-2 py-0.2 rounded-full text-[9px] font-bold bg-neutral-800 text-neutral-300 uppercase">
                    Modo Leitura (Cliente)
                  </span>
                )}
                {isEquipeRole && (
                  <span className="px-2 py-0.2 rounded-full text-[9px] font-bold bg-blue-900 text-blue-200 uppercase">
                    Equipe ({currentTeamMember?.nome})
                  </span>
                )}
              </div>
              <h2 className="text-lg font-display tracking-tight text-white leading-tight">
                {isNew ? '+ Nova Demanda' : nome || 'Detalhes da Demanda'}
              </h2>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full text-neutral-400 hover:text-white hover:bg-neutral-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1 bg-[#f9f9f9]">
          <form id="task-form" onSubmit={handleSave} className="space-y-6">
            {/* Row 1: Client, Format, Date, Status */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 bg-white p-4 rounded-2xl border border-neutral-200 shadow-sm">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 mb-1">
                  Cliente
                </label>
                {isAdminRole && isNew ? (
                  <select
                    value={clientId}
                    onChange={(e) => setClientId(Number(e.target.value))}
                    className="w-full text-xs font-semibold bg-neutral-100 border border-neutral-300 rounded-xl px-3 py-2 text-neutral-800 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
                  >
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nome_empresa}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="text-xs font-bold text-neutral-800 py-1.5">
                    {currentClient?.nome_empresa}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 mb-1">
                  Formato
                </label>
                {isAdminRole ? (
                  <select
                    value={formato}
                    onChange={(e) => setFormato(e.target.value as TaskFormat)}
                    className="w-full text-xs font-semibold bg-neutral-100 border border-neutral-300 rounded-xl px-3 py-2 text-neutral-800 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
                  >
                    {Object.entries(FORMAT_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-neutral-200 text-neutral-800">
                    {FORMAT_LABELS[formato]}
                  </span>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 mb-1">
                  Data de Publicação
                </label>
                {isAdminRole ? (
                  <input
                    type="date"
                    value={data}
                    onChange={(e) => setData(e.target.value)}
                    className="w-full text-xs font-semibold bg-neutral-100 border border-neutral-300 rounded-xl px-3 py-1.5 text-neutral-800 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
                  />
                ) : (
                  <div className="text-xs font-semibold text-neutral-800 py-1.5 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-neutral-400" />
                    {formatarData(data)}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 mb-1">
                  Status
                </label>
                {canEditTaskStatusAndDrive ? (
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as TaskStatus)}
                    className="w-full text-xs font-semibold bg-neutral-100 border border-neutral-300 rounded-xl px-3 py-2 text-neutral-800 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
                  >
                    {Object.entries(STATUS_META).map(([k, meta]) => (
                      <option key={k} value={k}>
                        {meta.label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span
                    className="inline-block px-3 py-1 rounded-full text-xs font-bold"
                    style={{ backgroundColor: statusInfo.color, color: corTexto(statusInfo.color) }}
                  >
                    {statusInfo.label}
                  </span>
                )}
              </div>
            </div>

            {/* Task Name */}
            <div className="bg-white p-4 rounded-2xl border border-neutral-200 shadow-sm">
              <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 mb-1">
                Nome da Demanda / Título
              </label>
              {isAdminRole ? (
                <input
                  type="text"
                  required
                  placeholder="Ex: Carrossel Dia das Mães - 5 Dicas Especiais"
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  className="w-full text-sm font-semibold bg-neutral-50 border border-neutral-300 rounded-xl px-3.5 py-2 text-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
                />
              ) : (
                <h3 className="text-base font-bold text-neutral-900">{nome}</h3>
              )}
            </div>

            {/* Calendários do cliente em que a demanda aparece (pode ser mais de um) */}
            {(() => {
              const doCliente = calendarios.filter((c) => c.cliente_id === clientId);
              if (doCliente.length === 0) return null;
              const validos = cals.filter((id) => doCliente.some((c) => c.id === id));
              if (!isAdminRole && validos.length === 0) return null;
              return (
                <div className="bg-white p-4 rounded-2xl border border-neutral-200 shadow-sm">
                  <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 mb-2">Calendários</label>
                  <div className="flex flex-wrap gap-1.5">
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
                </div>
              );
            })()}

            {/* Objetivo & Link do Drive */}
            <div className={`grid grid-cols-1 ${!isClientRole || linkDrive ? 'sm:grid-cols-2' : ''} gap-4`}>
              <div className="bg-white p-4 rounded-2xl border border-neutral-200 shadow-sm">
                <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 mb-1">
                  Objetivo Estratégico
                </label>
                {isAdminRole ? (
                  <textarea
                    rows={2}
                    placeholder="Ex: Divulgar novos produtos e impulsionar visitas ao site."
                    value={objetivo}
                    onChange={(e) => setObjetivo(e.target.value)}
                    className="w-full text-xs bg-neutral-50 border border-neutral-300 rounded-xl p-2.5 text-neutral-800 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
                  />
                ) : (
                  <p className="text-xs text-neutral-700 leading-relaxed">
                    {objetivo || 'Não informado.'}
                  </p>
                )}
              </div>

              {/* Link do Google Drive: o cliente vê o botão (como no portal antigo); a agência edita */}
              {isClientRole && linkDrive && (
                <div className="bg-white p-4 rounded-2xl border border-neutral-200 shadow-sm flex flex-col justify-center">
                  <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 mb-2">
                    Demanda no Google Drive
                  </label>
                  <a
                    href={linkDrive}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0025ff] hover:underline"
                  >
                    Abrir no Google Drive <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              )}
              {!isClientRole && (
                <div className="bg-white p-4 rounded-2xl border border-neutral-200 shadow-sm">
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500">
                      Link do Google Drive (demanda pronta)
                    </label>
                    <span className="text-[10px] text-neutral-400 font-semibold">
                      (O cliente vê o botão)
                    </span>
                  </div>
                  <div className="flex items-center gap-2 mt-1">
                    <input
                      type="url"
                      placeholder="https://drive.google.com/..."
                      value={linkDrive}
                      onChange={(e) => setLinkDrive(e.target.value)}
                      className="w-full text-xs bg-neutral-50 border border-neutral-300 rounded-xl p-2 text-neutral-800 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
                    />
                    {linkDrive && (
                      <a
                        href={linkDrive}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-[#0025ff] shrink-0"
                        title="Abrir no Google Drive"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Pedido / descrição, conteúdo e prazo desejado (vêm do pedido do cliente e do portal antigo) */}
            {(isAdminRole || descricao || conteudo || previsaoEntrega) && (
              <div className="bg-white p-4 rounded-2xl border border-neutral-200 shadow-sm space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 mb-1">
                      Descrição / Pedido
                    </label>
                    {isAdminRole ? (
                      <textarea
                        rows={3}
                        placeholder="O que foi pedido, contexto, referências..."
                        value={descricao}
                        onChange={(e) => setDescricao(e.target.value)}
                        className="w-full text-xs bg-neutral-50 border border-neutral-300 rounded-xl p-2.5 text-neutral-800 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
                      />
                    ) : (
                      <p className="text-xs text-neutral-700 leading-relaxed whitespace-pre-line">
                        {descricao || 'Não informado.'}
                      </p>
                    )}
                  </div>
                  <div className="sm:w-44">
                    <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 mb-1">
                      Prazo desejado
                    </label>
                    {isAdminRole ? (
                      <input
                        type="date"
                        value={previsaoEntrega}
                        onChange={(e) => setPrevisaoEntrega(e.target.value)}
                        className="w-full text-xs font-semibold bg-neutral-100 border border-neutral-300 rounded-xl px-3 py-1.5 text-neutral-800 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
                      />
                    ) : (
                      <p className="text-xs font-semibold text-neutral-800 py-1.5">
                        {formatarData(previsaoEntrega) || 'A definir'}
                      </p>
                    )}
                  </div>
                </div>
                {(isAdminRole || conteudo) && (
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 mb-1">
                      Conteúdo / Roteiro
                    </label>
                    {isAdminRole ? (
                      <textarea
                        rows={3}
                        placeholder="Roteiro, texto das telas, pauta..."
                        value={conteudo}
                        onChange={(e) => setConteudo(e.target.value)}
                        className="w-full text-xs bg-neutral-50 border border-neutral-300 rounded-xl p-2.5 text-neutral-800 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
                      />
                    ) : (
                      <div className="text-xs text-neutral-800 leading-relaxed bg-neutral-50 p-3 rounded-xl whitespace-pre-line border border-neutral-100">
                        {conteudo}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Legenda (Copy do Post) */}
            <div className="bg-white p-4 rounded-2xl border border-neutral-200 shadow-sm">
              <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 mb-1">
                Legenda / Copy do Post
              </label>
              {isAdminRole ? (
                <textarea
                  rows={3}
                  placeholder="Texto completo para publicação no Instagram/LinkedIn..."
                  value={legenda}
                  onChange={(e) => setLegenda(e.target.value)}
                  className="w-full text-xs bg-neutral-50 border border-neutral-300 rounded-xl p-3 text-neutral-800 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
                />
              ) : (
                <div className="text-xs text-neutral-800 leading-relaxed bg-neutral-50 p-3 rounded-xl whitespace-pre-line border border-neutral-100">
                  {legenda || 'Nenhuma legenda redigida ainda.'}
                </div>
              )}
            </div>

            {/* Slides / Lâminas de Conteúdo */}
            <div className="bg-white p-5 rounded-2xl border border-neutral-200 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold uppercase tracking-wider text-neutral-800 flex items-center gap-2">
                    <Layers className="w-4 h-4 text-[#cfd53f]" />
                    Lâminas & Artes do Conteúdo ({slides.length})
                  </h3>
                  <p className="text-xs text-neutral-400">
                    Textos de cada slide, referências visuais e artes anexadas.
                  </p>
                </div>
                {isAdminRole && (
                  <button
                    type="button"
                    onClick={handleAddSlide}
                    className="flex items-center gap-1 bg-[#1d1d1b] text-white hover:bg-[#cfd53f] hover:text-[#1d1d1b] px-3 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    + Adicionar Lâmina
                  </button>
                )}
              </div>

              {slides.length === 0 ? (
                <div className="py-6 text-center text-xs text-neutral-400 border border-dashed rounded-xl">
                  Nenhuma lâmina cadastrada ainda.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {slides.map((slide, idx) => (
                    <div
                      key={slide.id}
                      className="p-3.5 rounded-2xl bg-neutral-50 border border-neutral-200 space-y-2 relative"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-black uppercase text-[#1d1d1b]">
                          Lâmina #{slide.ordem}
                        </span>
                        {isAdminRole && (
                          <button
                            type="button"
                            onClick={() => handleRemoveSlide(idx)}
                            className="text-neutral-400 hover:text-red-600 p-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      {isAdminRole ? (
                        <textarea
                          rows={2}
                          placeholder="Texto ou briefing desta lâmina..."
                          value={slide.texto || ''}
                          onChange={(e) => handleUpdateSlide(idx, 'texto', e.target.value)}
                          className="w-full text-xs bg-white border border-neutral-300 rounded-xl p-2 text-neutral-800 focus:outline-none"
                        />
                      ) : (
                        <p className="text-xs text-neutral-800 bg-white p-2 rounded-xl border border-neutral-100">
                          {slide.texto || 'Sem texto definido.'}
                        </p>
                      )}

                      {slide.imagem && (
                        <div className="relative rounded-xl overflow-hidden border border-neutral-200 bg-neutral-900 group">
                          <img
                            src={slide.imagem}
                            alt={`Lâmina ${slide.ordem}`}
                            className="w-full h-36 object-cover"
                          />
                          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                            <a
                              href={slide.imagem}
                              target="_blank"
                              rel="noreferrer"
                              className="px-3 py-1 bg-white text-black rounded-full text-xs font-bold flex items-center gap-1 shadow"
                            >
                              Ver Ampliado <ExternalLink className="w-3 h-3" />
                            </a>
                            {isAdminRole && (
                              <button
                                type="button"
                                onClick={() => {
                                  handleUpdateSlide(idx, 'imagem', '');
                                  handleUpdateSlide(idx, 'imagem_nome', '');
                                }}
                                className="px-3 py-1 bg-rose-600 text-white rounded-full text-xs font-bold"
                              >
                                Remover
                              </button>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Upload slide art / image */}
                      {isAdminRole && (
                        <div className="pt-1">
                          <FileUploader
                            compact
                            accept="image/*"
                            buttonText={slide.imagem ? "Trocar Arte" : "Carregar Imagem / Arte"}
                            onFileUploaded={(file) => {
                              handleUpdateSlide(idx, 'imagem', file.url);
                              handleUpdateSlide(idx, 'imagem_nome', file.nome);
                            }}
                          />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Anexos & Arquivos da Demanda */}
            <div className="bg-white p-5 rounded-2xl border border-neutral-200 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold uppercase tracking-wider text-neutral-800 flex items-center gap-2">
                    <Paperclip className="w-4 h-4 text-[#0025ff]" />
                    Anexos & Arquivos da Demanda ({(task?.arquivos || []).length})
                  </h3>
                  <p className="text-xs text-neutral-400">
                    PDFs de briefing, fotos originais, relatórios e documentos anexados.
                  </p>
                </div>
              </div>

              {/* Attachments List */}
              {(task?.arquivos || []).length === 0 ? (
                <div className="py-4 text-center text-xs text-neutral-400 border border-dashed rounded-xl">
                  Nenhum anexo adicionado a esta demanda ainda.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {(task?.arquivos || []).map((file) => (
                    <div
                      key={file.id}
                      className="p-3 rounded-xl bg-neutral-50 border border-neutral-200 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-neutral-200 text-neutral-700 flex items-center justify-center shrink-0">
                          {file.tipo_mime?.startsWith('image/') ? (
                            <ImageIcon className="w-4 h-4 text-[#ba327f]" />
                          ) : (
                            <FileText className="w-4 h-4 text-[#0025ff]" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-neutral-800 truncate">{file.nome}</p>
                          {file.tamanho && (
                            <p className="text-[10px] text-neutral-400">
                              {(file.tamanho / 1024).toFixed(0)} KB
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <a
                          href={file.url}
                          download={file.nome}
                          target="_blank"
                          rel="noreferrer"
                          className="p-1.5 rounded-lg bg-white border border-neutral-200 hover:bg-[#cfd53f] text-neutral-700 hover:text-black transition-colors"
                          title="Baixar ou abrir arquivo"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </a>
                        {!isClientRole && task && (
                          <button
                            type="button"
                            onClick={() => removeTaskAttachment(task.id, file.id)}
                            className="p-1.5 rounded-lg hover:bg-rose-100 text-neutral-400 hover:text-rose-600 transition-colors"
                            title="Excluir anexo"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Upload New Attachment (agência; o cliente anexa imagem pelos comentários) */}
              {task && !isClientRole && (
                <div className="pt-2 border-t border-neutral-100">
                  <FileUploader
                    label="Enviar Novo Arquivo / Documento"
                    helperText="imagens ou PDF/planilhas até 500 KB (maior: link do Drive)"
                    buttonText="Selecionar Arquivo para Anexar"
                    onFileUploaded={(uploaded) => {
                      addTaskAttachment(task.id, {
                        id: `att_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
                        nome: uploaded.nome,
                        url: uploaded.url,
                        tamanho: uploaded.tamanho,
                        tipo_mime: uploaded.tipo_mime,
                        criado_em: hojeLocal(),
                      });
                    }}
                  />
                </div>
              )}
            </div>
          </form>

          {/* Aprovação pelo cliente e link público (admin) */}
          {!isNew && task && <AcoesDemanda task={task} onDone={onClose} />}

          {/* Comentários da Demanda (Isolamento de privacidade: clientes só vêem comentários públicos) */}
          {!isNew && task && (
            <div className="bg-white p-5 rounded-2xl border border-neutral-200 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold uppercase tracking-wider text-neutral-800 flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-[#ba327f]" />
                  Comentários & Histórico ({visibleComments.length})
                </h3>
                {isClientRole && (
                  <span className="text-[10px] text-neutral-400">
                    (Histórico de mensagens públicas)
                  </span>
                )}
              </div>

              {visibleComments.length === 0 ? (
                <p className="text-xs text-neutral-400 py-3 text-center">
                  Nenhum comentário registrado nesta demanda.
                </p>
              ) : (
                <div className="space-y-2.5 max-h-52 overflow-y-auto pr-1">
                  {visibleComments.map((comm) => (
                    <div
                      key={comm.id}
                      className={`p-3 rounded-2xl text-xs space-y-1 ${
                        comm.autor_tipo === 'cliente'
                          ? 'bg-amber-50 border border-amber-200'
                          : comm.publico
                          ? 'bg-neutral-50 border border-neutral-200'
                          : 'bg-purple-50 border border-purple-200'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-neutral-900">
                          {comm.autor_nome}
                          {!comm.publico && (
                            <span className="ml-2 px-1.5 py-0.2 rounded bg-purple-200 text-purple-900 font-bold text-[9px] uppercase">
                              🔒 Nota Interna
                            </span>
                          )}
                        </span>
                        <span className="flex items-center gap-1 text-[10px] text-neutral-400">
                          {formatarData(comm.criado_em)}
                          {task &&
                            (role === 'admin' ||
                              (!comm.publico && !!comm.autor_uid && comm.autor_uid === currentUser?.id)) && (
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
                      {!(comm.imagem && comm.texto === '(imagem)') && (
                        <p className="text-neutral-700 leading-snug whitespace-pre-line break-words">{comm.texto}</p>
                      )}
                      {comm.imagem && (
                        <a href={comm.imagem} target="_blank" rel="noreferrer" title="Abrir imagem">
                          <img
                            src={comm.imagem}
                            alt={`Imagem de ${comm.autor_nome}`}
                            className="mt-1 max-h-48 rounded-xl border border-neutral-200 bg-white"
                          />
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Novo comentário: agência (pública ou interna) e cliente (sempre pública) */}
              {
                <form onSubmit={handleAddCommentSubmit} className="space-y-2 pt-2 border-t border-neutral-100">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Adicionar nota ou comentário..."
                      value={newCommentText}
                      onChange={(e) => setNewCommentText(e.target.value)}
                      className="flex-1 text-xs bg-neutral-50 border border-neutral-300 rounded-xl px-3 py-2 text-neutral-800 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
                    />
                    <label
                      className="flex items-center px-3 py-2 rounded-xl border border-neutral-300 bg-white hover:bg-neutral-100 text-neutral-600 cursor-pointer shrink-0"
                      title="Anexar imagem ao comentário"
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          escolherImagemComentario(e.target.files?.[0]);
                          e.target.value = '';
                        }}
                      />
                    </label>
                    <button
                      type="submit"
                      disabled={!newCommentText.trim() && !comentarioImagem}
                      className="bg-[#1d1d1b] text-white hover:bg-[#cfd53f] hover:text-[#1d1d1b] px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors disabled:opacity-40"
                    >
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {comentarioImagem && (
                    <div className="flex items-center gap-2">
                      <img src={comentarioImagem} alt="Imagem a enviar" className="h-14 rounded-lg border border-neutral-200" />
                      <button
                        type="button"
                        onClick={() => setComentarioImagem(null)}
                        className="text-[11px] font-bold text-rose-600 hover:underline"
                      >
                        Remover imagem
                      </button>
                    </div>
                  )}

                  {!isClientRole && (
                    <div className="flex items-center gap-2 text-[11px] text-neutral-600">
                      <label className="flex items-center gap-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isCommentPublic}
                          onChange={(e) => setIsCommentPublic(e.target.checked)}
                          className="rounded text-[#cfd53f]"
                        />
                        <span>Visível para o cliente (sem marcar, vira nota interna da agência)</span>
                      </label>
                    </div>
                  )}
                </form>
              }
            </div>
          )}
        </div>

        {/* Modal Bottom Actions */}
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
                className="text-red-600 hover:text-red-700 text-xs font-bold uppercase tracking-wider px-3 py-2 rounded-lg hover:bg-red-50 transition-colors"
              >
                Excluir Demanda
              </button>
            )}
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wider text-neutral-600 hover:bg-neutral-100 transition-colors"
            >
              {isClientRole ? 'Fechar' : 'Cancelar'}
            </button>

            {!isClientRole && (
              <button
                type="submit"
                form="task-form"
                disabled={salvando}
                className="disabled:opacity-50 bg-[#1d1d1b] text-white hover:bg-[#cfd53f] hover:text-[#1d1d1b] px-6 py-2.5 rounded-full text-xs font-bold uppercase tracking-wider transition-transform hover:-translate-y-0.5 shadow-md"
              >
                {isNew
                  ? 'Criar Demanda'
                  : isEquipeRole
                  ? 'Salvar Atualização (Status & Drive)'
                  : 'Salvar Alterações'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
