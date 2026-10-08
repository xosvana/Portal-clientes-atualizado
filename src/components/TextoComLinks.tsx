import React from 'react';

// Endereços no texto: http(s)://... ou www....
const RE_LINK = /(https?:\/\/[^\s<>"]+|www\.[^\s<>"]+)/gi;
// Pontuação colada no fim ("veja https://x.com.") não faz parte do link.
const PONTA = /[.,;:!?)\]}'"»]+$/;

export const temLink = (texto?: string) => !!texto && new RegExp(RE_LINK.source, 'i').test(texto);

/** Quebra o texto em pedaços de texto e de link (para mostrar os links clicáveis). */
export const comLinks = (texto: string): React.ReactNode[] => {
  const partes: React.ReactNode[] = [];
  let ultimo = 0;
  for (const m of texto.matchAll(RE_LINK)) {
    let url = m[0];
    const sobra = PONTA.exec(url)?.[0] || '';
    if (sobra) url = url.slice(0, -sobra.length);
    const ini = m.index ?? 0;
    if (ini > ultimo) partes.push(texto.slice(ultimo, ini));
    partes.push(
      <a
        key={ini}
        href={url.startsWith('www.') ? `https://${url}` : url}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) => e.stopPropagation()}
        className="text-[#0025ff] underline break-all hover:text-[#ba327f]"
      >
        {url}
      </a>
    );
    ultimo = ini + url.length;
  }
  if (ultimo < texto.length) partes.push(texto.slice(ultimo));
  return partes;
};

/** Texto só para leitura, com os links clicáveis. */
export const TextoComLinks: React.FC<{ texto: string; className?: string }> = ({ texto, className }) => (
  <p className={className}>{comLinks(texto)}</p>
);

/**
 * Campo editável que mostra os links clicáveis quando não está sendo editado:
 * clicar no link abre; clicar no resto do texto volta a editar.
 */
export const EditavelComLinks: React.FC<{
  valor: string;
  className?: string;
  renderEditor: (props: { autoFocus: boolean; onFocus: () => void; onBlur: () => void }) => React.ReactNode;
}> = ({ valor, className, renderEditor }) => {
  // Enquanto o campo está em foco (digitando, colando um link), continua sendo o editor.
  const [editando, setEditando] = React.useState(false);
  if (editando || !temLink(valor))
    return <>{renderEditor({ autoFocus: editando, onFocus: () => setEditando(true), onBlur: () => setEditando(false) })}</>;
  return (
    <div
      role="textbox"
      tabIndex={0}
      title="Clique para editar"
      onClick={() => setEditando(true)}
      onFocus={(e) => {
        if (e.target === e.currentTarget) setEditando(true);
      }}
      className={`${className} whitespace-pre-wrap break-words cursor-text`}
    >
      {comLinks(valor)}
    </div>
  );
};
