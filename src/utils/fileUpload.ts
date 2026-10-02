/**
 * Envio de arquivos no plano gratuito do Firebase: o arquivo vira texto (data URL)
 * e é gravado dentro do próprio documento (demanda, etapa...). Cada documento
 * aceita no máximo ~1 MB, então imagens são comprimidas e outros arquivos têm
 * limite baixo. Arquivos maiores vão por link do Google Drive.
 */

export interface UploadedFileResult {
  nome: string;
  url: string;
  tamanho?: number;
  tipo_mime?: string;
  publico?: boolean;
}

// Tamanho máximo do arquivo já convertido em texto (folga para o resto do documento).
export const MAX_DATA_URL_CHARS = 700_000;
// Arquivos que não são imagem (PDF, DOC...) não são comprimidos: limite do original.
export const MAX_ARQUIVO_KB = 500;

export const LINK_DRIVE_DICA =
  'Envie o arquivo para o Google Drive e cole o link no campo "Link do Drive" da demanda.';

const kb = (bytes: number) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`);

const loadImage = (file: File): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Não foi possível ler esta imagem.'));
    };
    img.src = url;
  });

/** Redimensiona mantendo a proporção e devolve o data URL. */
const renderImage = (img: HTMLImageElement, maxLado: number, formato: 'image/png' | 'image/jpeg', quality: number) => {
  const escala = Math.min(1, maxLado / Math.max(img.width, img.height));
  const width = Math.max(1, Math.round(img.width * escala));
  const height = Math.max(1, Math.round(img.height * escala));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Não foi possível processar a imagem.');
  if (formato === 'image/jpeg') {
    // JPEG não tem transparência: fundo branco em vez de preto.
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
  }
  ctx.drawImage(img, 0, 0, width, height);
  return canvas.toDataURL(formato, quality);
};

/**
 * Comprime a imagem até caber no limite: tenta tamanhos e qualidades menores.
 * PNG continua PNG se couber (preserva transparência de logos); senão vira JPEG.
 */
export const compressImageFile = async (file: File): Promise<string> => {
  const img = await loadImage(file);
  const tentativas: Array<[number, 'image/png' | 'image/jpeg', number]> = [
    ...(file.type === 'image/png' ? ([[1280, 'image/png', 1]] as Array<[number, 'image/png', number]>) : []),
    [1600, 'image/jpeg', 0.82],
    [1280, 'image/jpeg', 0.78],
    [1024, 'image/jpeg', 0.72],
    [800, 'image/jpeg', 0.65],
  ];
  for (const [lado, formato, q] of tentativas) {
    const dataUrl = renderImage(img, lado, formato, q);
    if (dataUrl.length <= MAX_DATA_URL_CHARS) return dataUrl;
  }
  throw new Error(`A imagem "${file.name}" continua grande demais mesmo comprimida. ${LINK_DRIVE_DICA}`);
};

/** Lê o arquivo para gravar no banco: imagens comprimidas; outros até MAX_ARQUIVO_KB. */
export const readFileAsDataURL = (file: File): Promise<string> => {
  if (file.type.startsWith('image/') && file.type !== 'image/svg+xml' && file.type !== 'image/gif') {
    return compressImageFile(file);
  }
  if (file.size > MAX_ARQUIVO_KB * 1024) {
    return Promise.reject(
      new Error(`"${file.name}" tem ${kb(file.size)}; pelo portal cabem até ${MAX_ARQUIVO_KB} KB. ${LINK_DRIVE_DICA}`)
    );
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error('Erro ao carregar arquivo'));
    reader.readAsDataURL(file);
  });
};
