import React, { useState, useRef } from 'react';
import { Upload, X, FileText, Image as ImageIcon, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { readFileAsDataURL, UploadedFileResult, LINK_DRIVE_DICA } from '../utils/fileUpload';

interface FileUploaderProps {
  onFileUploaded: (file: UploadedFileResult) => void;
  accept?: string;
  maxSizeMB?: number;
  label?: string;
  helperText?: string;
  buttonText?: string;
  compact?: boolean;
  /** Aceita vários arquivos de uma vez (cada um chama onFileUploaded). */
  multiple?: boolean;
}

export const FileUploader: React.FC<FileUploaderProps> = ({
  onFileUploaded,
  accept = 'image/*,application/pdf,.doc,.docx,.xls,.xlsx',
  maxSizeMB = 25,
  label = 'Enviar Arquivo ou Imagem',
  helperText = 'imagens (comprimidas automaticamente) ou PDF/docs até 500 KB. Maior que isso: link do Drive.',
  buttonText = 'Selecionar do Computador',
  compact = false,
  multiple = false,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successName, setSuccessName] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleProcessFile = async (file: File) => {
    setError(null);
    setSuccessName(null);

    // Proteção contra arquivos enormes antes mesmo de tentar comprimir.
    if (file.size > maxSizeMB * 1024 * 1024) {
      setError(`O arquivo tem ${(file.size / 1024 / 1024).toFixed(1)} MB, grande demais para o portal. ${LINK_DRIVE_DICA}`);
      return;
    }

    setIsProcessing(true);
    try {
      const dataUrl = await readFileAsDataURL(file);
      const uploadedResult: UploadedFileResult = {
        nome: file.name,
        url: dataUrl,
        tamanho: file.size,
        tipo_mime: file.type,
        publico: true,
      };

      onFileUploaded(uploadedResult);
      setSuccessName(file.name);
      setTimeout(() => setSuccessName(null), 3000);
    } catch (err: any) {
      setError(err?.message || 'Falha ao processar arquivo.');
    } finally {
      setIsProcessing(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const processarLista = async (files: FileList | null) => {
    if (!files || !files[0]) return;
    const lista = multiple ? Array.from(files) : [files[0]];
    for (const f of lista) await handleProcessFile(f);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    processarLista(e.dataTransfer.files);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  if (compact) {
    return (
      <div className="relative inline-block">
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          className="hidden"
          onChange={(e) => processarLista(e.target.files)}
        />
        <button
          type="button"
          disabled={isProcessing}
          onClick={() => inputRef.current?.click()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-[#1d1d1b] hover:bg-neutral-800 text-white border border-neutral-700 transition-colors disabled:opacity-50"
        >
          {isProcessing ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#cfd53f]" />
          ) : (
            <Upload className="w-3.5 h-3.5 text-[#cfd53f]" />
          )}
          <span>{isProcessing ? 'Enviando...' : buttonText}</span>
        </button>
        {error && (
          <p className="text-[10px] text-rose-500 mt-1 font-semibold">{error}</p>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      {label && (
        <label className="block text-xs font-bold uppercase tracking-wider text-neutral-600">
          {label}
        </label>
      )}

      <div
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onClick={() => inputRef.current?.click()}
        className={`border-2 border-dashed rounded-2xl p-4 text-center cursor-pointer transition-all ${
          isDragging
            ? 'border-[#0025ff] bg-[#0025ff]/5 scale-[0.99]'
            : 'border-neutral-300 hover:border-[#1d1d1b] bg-neutral-50/70 hover:bg-neutral-100/70'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          className="hidden"
          onChange={(e) => processarLista(e.target.files)}
        />

        <div className="flex flex-col items-center justify-center gap-1.5">
          {isProcessing ? (
            <div className="w-10 h-10 rounded-full bg-[#cfd53f]/20 flex items-center justify-center">
              <Loader2 className="w-5 h-5 animate-spin text-[#1d1d1b]" />
            </div>
          ) : successName ? (
            <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          ) : (
            <div className="w-10 h-10 rounded-full bg-neutral-200 text-neutral-700 flex items-center justify-center group-hover:bg-[#cfd53f]/30">
              <Upload className="w-5 h-5" />
            </div>
          )}

          <div>
            <p className="text-xs font-bold text-neutral-800">
              {isProcessing
                ? 'Compactando e preparando arquivo...'
                : successName
                ? `Enviado com sucesso: ${successName}`
                : buttonText}
            </p>
            <p className="text-[10px] text-neutral-500 mt-0.5">
              {isProcessing
                ? 'Salvando no banco de dados'
                : 'Arraste ou clique para carregar ' + helperText}
            </p>
          </div>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-1.5 text-xs text-rose-600 bg-rose-50 border border-rose-200 p-2 rounded-xl">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
};
