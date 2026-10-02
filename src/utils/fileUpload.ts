/**
 * Utility for client-side file upload and image compression.
 * Converts uploaded files into optimized data URLs that can be stored
 * directly in Firestore and synced across all user devices.
 */

export interface UploadedFileResult {
  nome: string;
  url: string;
  tamanho?: number;
  tipo_mime?: string;
  publico?: boolean;
}

/**
 * Compresses an image file using an offscreen canvas and returns a base64 JPEG data URL.
 */
export const compressImageFile = (
  file: File,
  maxWidth = 1280,
  maxHeight = 1280,
  quality = 0.82
): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > maxWidth || height > maxHeight) {
          if (width > height) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          } else {
            width = Math.round((width * maxHeight) / height);
            maxHeight = height;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(e.target?.result as string);
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);
        // If PNG with transparency, keep PNG, otherwise compress to JPEG/WebP
        const format = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        const dataUrl = canvas.toDataURL(format, quality);
        resolve(dataUrl);
      };

      img.onerror = () => reject(new Error('Falha ao processar imagem'));
      img.src = e.target?.result as string;
    };

    reader.onerror = () => reject(new Error('Erro ao ler arquivo'));
    reader.readAsDataURL(file);
  });
};

/**
 * Reads any document or file and returns its base64 data URL.
 */
export const readFileAsDataURL = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    // If file is larger than 2MB, warn or limit
    if (file.size > 2.5 * 1024 * 1024) {
      reject(new Error('O arquivo excede o limite de 2.5MB. Use um link externo ou comprima o arquivo.'));
      return;
    }

    if (file.type.startsWith('image/')) {
      compressImageFile(file).then(resolve).catch(reject);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error('Erro ao carregar arquivo'));
    reader.readAsDataURL(file);
  });
};
