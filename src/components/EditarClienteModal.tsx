import React, { useState } from 'react';
import { X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Client } from '../types';
import { ErroCadastro } from './NovaSenhaField';
import { TrocarAcesso } from './TrocarAcesso';
import { CredencialCliente } from './CredencialCliente';
import { CampoWhatsapp } from './CampoWhatsapp';

interface EditarClienteModalProps {
  client: Client;
  onClose: () => void;
  /** Já abre a parte de login e senha (ex.: vindo de "Definir senha"). */
  abrirAcesso?: boolean;
}

const inputClass =
  'w-full text-xs bg-neutral-50 border border-neutral-300 rounded-xl px-3 py-2 text-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]';
const labelClass = 'block text-xs font-bold uppercase tracking-wider text-neutral-600 mb-1';

/** Edição do cadastro do cliente pela administração: dados, acesso e exclusão. */
export const EditarClienteModal: React.FC<EditarClienteModalProps> = ({ client: clientProp, onClose, abrirAcesso }) => {
  const { updateClientInfo, setClientAtivo, deleteClient, clients, usuarios, gruposWhatsapp } = useApp();
  // Versão ao vivo (o login muda na hora quando a senha/login são trocados aqui).
  const client = clients.find((c) => c.id === clientProp.id) || clientProp;
  const [nome, setNome] = useState(client.nome_empresa);
  const [plano, setPlano] = useState<Client['plano']>(client.plano);
  const [briefingTipo, setBriefingTipo] = useState<'posicionamento' | 'redes'>(client.briefing_tipo || 'redes');
  const [contato, setContato] = useState(client.contato || '');
  const [grupo, setGrupo] = useState(client.grupo_whatsapp || '');
  // Sugestão: grupo cujo nome contém o nome do cliente (ex.: "Marketing | TORC").
  const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const sugerido = gruposWhatsapp.find((g) => semAcento(g.nome).includes(semAcento(client.nome_empresa).split(' ')[0]));
  const [confirmacao, setConfirmacao] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  const ativo = client.ativo !== false;

  const run = async (acao: () => Promise<void>, fechar = true) => {
    setSalvando(true);
    setErro(null);
    try {
      await acao();
      if (fechar) onClose();
    } catch {
      setErro('Não foi possível concluir. Verifique a conexão e tente de novo.');
    } finally {
      setSalvando(false);
    }
  };

  const handleSalvar = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nome.trim()) return;
    run(() =>
      updateClientInfo(client.id, {
        nome_empresa: nome.trim(),
        plano,
        briefing_tipo: briefingTipo,
        contato: contato.trim() || undefined,
        grupo_whatsapp: grupo,
      })
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm overflow-y-auto">
      <div className="bg-white rounded-3xl p-6 w-full max-w-lg shadow-2xl border border-neutral-200 space-y-5 my-auto">
        <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
          <div>
            <h3 className="font-display text-xl uppercase tracking-tight text-neutral-900">Editar Cliente</h3>
            <p className="text-xs text-neutral-500">{client.nome_empresa}</p>
          </div>
          <button onClick={onClose} className="text-neutral-400 hover:text-black p-1" title="Fechar" aria-label="Fechar">
            <X className="w-5 h-5" />
          </button>
        </div>

        <CredencialCliente client={client} />
        <CampoWhatsapp uid={client.uid || usuarios.find((u) => u.role === 'cliente' && u.cliente_id === client.id)?.id} />

        <form onSubmit={handleSalvar} className="space-y-4">
          <div>
            <label className={labelClass}>Nome da empresa / marca</label>
            <input type="text" required value={nome} onChange={(e) => setNome(e.target.value)} className={inputClass} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Plano</label>
              <select value={plano} onChange={(e) => setPlano(e.target.value as Client['plano'])} className={inputClass}>
                <option value="start">Start</option>
                <option value="thunder">Thunder</option>
                <option value="rocket">Rocket</option>
                <option value="branding">Branding</option>
                <option value="personalizado">Personalizado</option>
                <option value="">Sem plano</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>Tipo de briefing</label>
              <select
                value={briefingTipo}
                onChange={(e) => setBriefingTipo(e.target.value as 'posicionamento' | 'redes')}
                className={inputClass}
              >
                <option value="redes">Gestão de Redes</option>
                <option value="posicionamento">Posicionamento de Marca</option>
              </select>
            </div>
          </div>
          <div>
            <label className={labelClass}>E-mail de contato</label>
            <input type="email" value={contato} onChange={(e) => setContato(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Grupo do WhatsApp</label>
            <select value={grupo} onChange={(e) => setGrupo(e.target.value)} className={inputClass}>
              <option value="">Nenhum (avisos vão para o grupo da equipe)</option>
              {grupo && !gruposWhatsapp.some((g) => g.id === grupo) && <option value={grupo}>Grupo atual</option>}
              {gruposWhatsapp.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.nome}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-neutral-500 mt-1">
              {gruposWhatsapp.length === 0
                ? 'A lista de grupos aparece quando o robô de avisos estiver ligado.'
                : 'Quem for marcado (@) em comentários que o cliente vê é avisado neste grupo.'}
              {!grupo && sugerido && (
                <>
                  {' '}
                  <button type="button" onClick={() => setGrupo(sugerido.id)} className="font-bold text-[#ba327f] hover:underline">
                    Usar "{sugerido.nome}"
                  </button>
                </>
              )}
            </p>
          </div>

          <ErroCadastro message={erro} />

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-full text-xs font-bold uppercase text-neutral-600 hover:bg-neutral-100"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={salvando}
              className="bg-[#1d1d1b] text-white hover:bg-[#cfd53f] hover:text-[#1d1d1b] px-6 py-2.5 rounded-full text-xs font-bold uppercase tracking-wider transition-colors disabled:opacity-50"
            >
              Salvar alterações
            </button>
          </div>
        </form>

        <TrocarAcesso tipo="cliente" id={client.id} usuarioAtual={client.usuario} inicialAberto={abrirAcesso} />

        {/* Acesso */}
        <div className="border-t border-neutral-100 pt-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-neutral-800">{ativo ? 'Acesso ativo' : 'Acesso desativado'}</p>
            <p className="text-[11px] text-neutral-500">
              {ativo
                ? 'Desativar impede o login na hora, sem apagar nada.'
                : 'O cliente não consegue entrar. Os dados continuam guardados.'}
            </p>
          </div>
          <button
            type="button"
            disabled={salvando}
            onClick={() => run(() => setClientAtivo(client.id, !ativo))}
            className={`px-4 py-2 rounded-full text-xs font-bold uppercase shrink-0 disabled:opacity-50 ${
              ativo ? 'bg-amber-100 text-amber-900 hover:bg-amber-200' : 'bg-emerald-100 text-emerald-900 hover:bg-emerald-200'
            }`}
          >
            {ativo ? 'Desativar acesso' : 'Reativar acesso'}
          </button>
        </div>

        {/* Exclusão */}
        <div className="border border-rose-200 bg-rose-50 rounded-2xl p-4 space-y-2">
          <p className="text-xs font-bold text-rose-900">Excluir cliente</p>
          <p className="text-[11px] text-rose-800">
            Apaga o cliente, todas as demandas, solicitações, a jornada e os arquivos dele. Não dá para desfazer.
            Para confirmar, digite o login <strong>{client.usuario}</strong>.
          </p>
          <div className="flex gap-2">
            <input
              type="text"
              value={confirmacao}
              onChange={(e) => setConfirmacao(e.target.value)}
              placeholder={client.usuario}
              className="flex-1 text-xs bg-white border border-rose-300 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-rose-400"
            />
            <button
              type="button"
              disabled={salvando || confirmacao.trim() !== client.usuario}
              onClick={() => run(() => deleteClient(client.id))}
              className="px-4 py-2 rounded-full text-xs font-bold uppercase bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-40"
            >
              Excluir
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
