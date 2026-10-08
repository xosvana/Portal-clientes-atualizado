import React, { useEffect, useState } from 'react';
import { MessageCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';

/** WhatsApp da pessoa: para marcá-la (@) nos avisos enviados aos grupos. Só a administração edita. */
export const CampoWhatsapp: React.FC<{ uid?: string }> = ({ uid }) => {
  const { usuarios, setWhatsapp, role } = useApp();
  const atual = usuarios.find((u) => u.id === uid)?.whatsapp || '';
  const [valor, setValor] = useState(atual);
  const [salvo, setSalvo] = useState(false);
  useEffect(() => setValor(atual), [atual]);

  if (role !== 'admin' || !uid) return null;
  const mudou = valor.replace(/\D/g, '') !== atual && !(atual.startsWith('55') && atual.slice(2) === valor.replace(/\D/g, ''));

  return (
    <div className="p-3 rounded-2xl bg-neutral-50 border border-neutral-200 space-y-1.5">
      <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 flex items-center gap-1">
        <MessageCircle className="w-3 h-3" /> WhatsApp para avisos
      </label>
      <div className="flex gap-2">
        <input
          type="tel"
          inputMode="tel"
          value={valor}
          onChange={(e) => {
            setValor(e.target.value);
            setSalvo(false);
          }}
          placeholder="(16) 99999-9999"
          className="flex-1 min-w-0 text-sm bg-white border border-neutral-300 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
        />
        <button
          type="button"
          disabled={!mudou}
          onClick={async () => {
            await setWhatsapp(uid, valor);
            setSalvo(true);
          }}
          className="px-4 rounded-xl text-xs font-bold uppercase bg-[#1d1d1b] text-white hover:bg-[#cfd53f] hover:text-[#1d1d1b] disabled:opacity-40"
        >
          Salvar
        </button>
      </div>
      <p className="text-[11px] text-neutral-500">
        {salvo ? 'Salvo.' : 'Usado para marcar a pessoa (@) nos avisos que vão para os grupos do WhatsApp. Vazio = aparece só o nome.'}
      </p>
    </div>
  );
};
