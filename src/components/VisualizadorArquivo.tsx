import React, { useEffect, useState } from 'react';
import { X, Download, ExternalLink } from 'lucide-react';

export interface ArquivoVisualizavel {
  nome: string;
  url: string;
  tipo_mime?: string;
}

const ext = (nome: string) => (nome.split('.').pop() || '').toLowerCase();

/** Que tipo de visualização dá para fazer dentro do portal. */
export const tipoVisualizacao = (a: ArquivoVisualizavel): 'imagem' | 'pdf' | 'link' | 'nenhuma' => {
  const mime = a.tipo_mime || (a.url.startsWith('data:') ? a.url.slice(5, a.url.indexOf(';')) : '');
  if (mime.startsWith('image/') || ['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(ext(a.nome))) return 'imagem';
  if (mime === 'application/pdf' || ext(a.nome) === 'pdf') return a.url.startsWith('data:') || a.url.startsWith('blob:') ? 'pdf' : 'link';
  if (/^https?:\/\//.test(a.url)) return 'link';
  return 'nenhuma';
};

/**
 * Mostra imagem ou PDF numa janela por cima, sem baixar. O Chrome não deixa abrir
 * arquivos guardados no portal (data:) numa aba nova; aqui o PDF vira um endereço temporário (blob:).
 */
export const VisualizadorArquivo: React.FC<{ arquivo: ArquivoVisualizavel; onClose: () => void }> = ({ arquivo, onClose }) => {
  const tipo = tipoVisualizacao(arquivo);
  const [urlPdf, setUrlPdf] = useState<string | null>(null);

  useEffect(() => {
    if (tipo !== 'pdf') return;
    let criada: string | null = null;
    let ativo = true;
    fetch(arquivo.url)
      .then((r) => r.blob())
      .then((b) => {
        criada = URL.createObjectURL(new Blob([b], { type: 'application/pdf' }));
        if (ativo) setUrlPdf(criada);
      })
      .catch(() => setUrlPdf(null));
    return () => {
      ativo = false;
      if (criada) URL.revokeObjectURL(criada);
    };
  }, [arquivo.url, tipo]);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[70] bg-black/85 flex flex-col" onClick={onClose}>
      <div className="flex items-center justify-between gap-3 px-4 py-3 text-white shrink-0" onClick={(e) => e.stopPropagation()}>
        <span className="text-sm font-bold truncate">{arquivo.nome}</span>
        <span className="flex items-center gap-2 shrink-0">
          <a
            href={arquivo.url}
            download={arquivo.nome}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-bold"
          >
            <Download className="w-3.5 h-3.5" /> Baixar
          </a>
          <button type="button" onClick={onClose} className="p-2 rounded-full hover:bg-white/10" aria-label="Fechar">
            <X className="w-5 h-5" />
          </button>
        </span>
      </div>
      <div className="flex-1 min-h-0 flex items-center justify-center p-3 sm:p-6" onClick={(e) => e.stopPropagation()}>
        {tipo === 'imagem' ? (
          <img src={arquivo.url} alt={arquivo.nome} className="max-w-full max-h-full object-contain rounded-lg bg-white" />
        ) : tipo === 'pdf' ? (
          urlPdf ? (
            <iframe src={urlPdf} title={arquivo.nome} className="w-full h-full max-w-5xl bg-white rounded-lg" />
          ) : (
            <p className="text-white text-sm">Abrindo o PDF…</p>
          )
        ) : tipo === 'link' ? (
          <a href={arquivo.url} target="_blank" rel="noreferrer" className="flex items-center gap-2 text-white font-bold hover:underline">
            Abrir em outra aba <ExternalLink className="w-4 h-4" />
          </a>
        ) : (
          <p className="text-white text-sm text-center max-w-sm">
            Este tipo de arquivo não abre no navegador. Use o botão "Baixar".
          </p>
        )}
      </div>
    </div>
  );
};
