import React, { useMemo, useRef, useState } from 'react';
import { Mencao } from '../types';
import { comLinks } from './TextoComLinks';

const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const ROTULO_TIPO: Record<Mencao['tipo'], string> = { admin: 'Administração', equipe: 'Equipe', cliente: 'Cliente' };

const escaparRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Quem está marcado no texto: só conta quem continua com "@Nome" escrito, com o nome inteiro
 * (o que vem depois não pode ser letra nem número: "@Giulianna" não marca a "Gi").
 */
export const mencoesNoTexto = (texto: string, pessoas: Mencao[]): Mencao[] => {
  const t = semAcento(texto);
  return pessoas.filter(
    (p, i) =>
      new RegExp('@' + escaparRegex(semAcento(p.nome)) + '(?![\\p{L}\\p{N}])', 'u').test(t) &&
      pessoas.findIndex((x) => x.uid === p.uid) === i
  );
};

type Props = {
  value: string;
  onChange: (v: string) => void;
  pessoas: Mencao[];
  multilinha?: boolean;
  rows?: number;
  placeholder?: string;
  className?: string;
  maxLength?: number;
  required?: boolean;
  /** Lista de sugestões abre para cima (campos no pé da tela). */
  paraCima?: boolean;
  onPaste?: (e: React.ClipboardEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
};

/**
 * Campo de texto que marca pessoas: digitar "@" abre a lista; ↑/↓ escolhe, Enter/Tab confirma, Esc fecha.
 */
export const CampoMencao: React.FC<Props> = ({ value, onChange, pessoas, multilinha, rows = 2, placeholder, className, maxLength, required, paraCima, onPaste }) => {
  const ref = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const [busca, setBusca] = useState<{ inicio: number; termo: string } | null>(null);
  const [ativo, setAtivo] = useState(0);

  const sugestoes = useMemo(() => {
    if (!busca) return [];
    const termo = semAcento(busca.termo);
    return pessoas.filter((p) => semAcento(p.nome).split(/\s+/).some((parte) => parte.startsWith(termo)) || semAcento(p.nome).includes(termo)).slice(0, 8);
  }, [busca, pessoas]);

  // Procura um "@termo" logo antes do cursor (o termo vai até o primeiro espaço).
  const atualizarBusca = (texto: string, cursor: number) => {
    const antes = texto.slice(0, cursor);
    const m = /(^|\s)@([^\s@]{0,30})$/.exec(antes);
    if (m && pessoas.length) {
      setBusca({ inicio: cursor - m[2].length - 1, termo: m[2] });
      setAtivo(0);
    } else setBusca(null);
  };

  const escolher = (p: Mencao) => {
    if (!busca) return;
    const fim = busca.inicio + 1 + busca.termo.length;
    const novo = `${value.slice(0, busca.inicio)}@${p.nome} ${value.slice(fim)}`;
    onChange(novo);
    setBusca(null);
    const pos = busca.inicio + p.nome.length + 2;
    requestAnimationFrame(() => {
      ref.current?.focus();
      ref.current?.setSelectionRange(pos, pos);
    });
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!busca || sugestoes.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setAtivo((a) => (a + 1) % sugestoes.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setAtivo((a) => (a - 1 + sugestoes.length) % sugestoes.length);
    } else if (e.key === 'Enter' || e.key === 'Tab') {
      e.preventDefault();
      escolher(sugestoes[ativo]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setBusca(null);
    }
  };

  const comum = {
    ref,
    value,
    placeholder,
    maxLength,
    required,
    className,
    onKeyDown,
    onPaste,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      onChange(e.target.value);
      atualizarBusca(e.target.value, e.target.selectionStart ?? e.target.value.length);
    },
    onClick: (e: React.MouseEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      atualizarBusca(e.currentTarget.value, e.currentTarget.selectionStart ?? 0),
    onBlur: () => setTimeout(() => setBusca(null), 150),
  };

  return (
    <div className="relative flex-1 min-w-0">
      {multilinha ? <textarea rows={rows} {...comum} /> : <input type="text" {...comum} />}
      {busca && sugestoes.length > 0 && (
        <ul
          role="listbox"
          className={`absolute left-0 z-30 w-64 max-w-full bg-white border border-neutral-200 rounded-xl shadow-xl py-1 text-xs ${
            paraCima ? 'bottom-full mb-1' : 'top-full mt-1'
          }`}
        >
          {sugestoes.map((p, i) => (
            <li key={p.uid} role="option" aria-selected={i === ativo}>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  escolher(p);
                }}
                onMouseEnter={() => setAtivo(i)}
                className={`w-full text-left px-3 py-1.5 flex items-center justify-between gap-2 ${i === ativo ? 'bg-[#cfd53f]/30' : ''}`}
              >
                <span className="font-bold text-neutral-800 truncate">{p.nome}</span>
                <span className="text-[10px] text-neutral-400 shrink-0">{ROTULO_TIPO[p.tipo]}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

/** Mostra o texto com os "@Nome" marcados em destaque. */
export const TextoComMencoes: React.FC<{ texto: string; mencoes?: Mencao[]; className?: string }> = ({ texto, mencoes, className }) => {
  // Links no texto ficam clicáveis.
  if (!mencoes?.length) return <p className={className}>{comLinks(texto)}</p>;
  const nomes = [...new Set(mencoes.map((m) => m.nome))].sort((a, b) => b.length - a.length);
  // Destaca só o nome inteiro (em "@Giulianna" não destaca um "@Gi" pela metade).
  const partes = texto.split(new RegExp(`(@(?:${nomes.map(escaparRegex).join('|')})(?![\\p{L}\\p{N}]))`, 'giu'));
  return (
    <p className={className}>
      {partes.map((parte, i) =>
        i % 2 === 1 ? (
          <span key={i} className="font-bold text-[#ba327f]">
            {parte}
          </span>
        ) : (
          <React.Fragment key={i}>{comLinks(parte)}</React.Fragment>
        )
      )}
    </p>
  );
};
