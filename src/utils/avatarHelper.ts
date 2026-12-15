import { Ionicons } from '@expo/vector-icons';
import { File } from 'expo-file-system';
import { Platform } from 'react-native';

export interface AvatarIconOption {
  id: keyof typeof Ionicons.glyphMap;
  label: string;
}

export const PREDEFINED_AVATAR_ICONS: AvatarIconOption[] = [
  { id: 'wallet-outline', label: 'Cartera' },
  { id: 'person-circle-outline', label: 'Perfil' },
  { id: 'sparkles-outline', label: 'Meta' },
  { id: 'shield-checkmark-outline', label: 'Seguro' },
  { id: 'rocket-outline', label: 'Impulso' },
  { id: 'diamond-outline', label: 'Ahorro' },
  { id: 'leaf-outline', label: 'Balance' },
  { id: 'planet-outline', label: 'Global' },
  { id: 'briefcase-outline', label: 'Trabajo' },
  { id: 'school-outline', label: 'Estudio' },
];

export const MAX_RAW_AVATAR_BYTES = 3 * 1024 * 1024; // 3 MB archivo original máx.
export const MAX_STORED_AVATAR_BYTES = 220 * 1024; // 220 KB tras optimización
const MAX_AVATAR_DIMENSION_PX = 256;

const ALLOWED_IMAGE_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);

export interface AvatarPickResult {
  ok: boolean;
  canceled?: boolean;
  dataUri?: string;
  sizeBytes?: number;
  error?: string;
}

export function isValidAvatarIcon(icon?: string): icon is keyof typeof Ionicons.glyphMap {
  return Boolean(icon && PREDEFINED_AVATAR_ICONS.some((item) => item.id === icon));
}

export function isValidAvatarDataUri(uri?: string): boolean {
  if (typeof uri !== 'string' || !uri.trim()) return false;
  if (!/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(uri.trim())) {
    return false;
  }
  return estimateDataUriBytes(uri) <= MAX_STORED_AVATAR_BYTES + 4096;
}

export function estimateDataUriBytes(dataUri: string): number {
  const commaIdx = dataUri.indexOf(',');
  if (commaIdx === -1) return dataUri.length;
  const base64 = dataUri.slice(commaIdx + 1).trim();
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((base64.length * 3) / 4) - padding);
}

export function formatAvatarSizeKb(bytes: number): string {
  const kb = Math.max(1, Math.round(bytes / 1024));
  return `${kb} KB`;
}

async function optimizeWebImageFile(file: globalThis.File): Promise<AvatarPickResult> {
  const mime = (file.type || '').toLowerCase();
  if (!ALLOWED_IMAGE_MIME.has(mime)) {
    return { ok: false, error: 'Solo se permiten imágenes PNG, JPG o WEBP.' };
  }
  if (file.size > MAX_RAW_AVATAR_BYTES) {
    return {
      ok: false,
      error: `La imagen pesa ${Math.round(file.size / 1024)} KB (máximo 3 MB antes de optimizar).`,
    };
  }

  return new Promise<AvatarPickResult>((resolve) => {
    const reader = new FileReader();
    reader.onerror = () => {
      resolve({ ok: false, error: 'No se pudo leer el archivo de imagen seleccionado.' });
    };
    reader.onload = () => {
      const src = typeof reader.result === 'string' ? reader.result : '';
      if (!src) {
        resolve({ ok: false, error: 'El archivo de imagen está vacío.' });
        return;
      }
      if (typeof Image === 'undefined' || typeof document === 'undefined') {
        const bytes = estimateDataUriBytes(src);
        if (bytes > MAX_STORED_AVATAR_BYTES) {
          resolve({
            ok: false,
            error: `La imagen pesa ${formatAvatarSizeKb(bytes)} y supera el límite ligero de 220 KB.`,
          });
          return;
        }
        resolve({ ok: true, canceled: false, dataUri: src, sizeBytes: bytes });
        return;
      }

      const img = new Image();
      img.onerror = () => {
        resolve({ ok: false, error: 'Archivo de imagen inválido o dañado.' });
      };
      img.onload = () => {
        try {
          const maxSide = Math.max(img.width || 1, img.height || 1);
          const scale = maxSide > MAX_AVATAR_DIMENSION_PX ? MAX_AVATAR_DIMENSION_PX / maxSide : 1;
          const targetW = Math.max(1, Math.round((img.width || MAX_AVATAR_DIMENSION_PX) * scale));
          const targetH = Math.max(1, Math.round((img.height || MAX_AVATAR_DIMENSION_PX) * scale));

          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve({ ok: false, error: 'No se pudo optimizar la imagen en este navegador.' });
            return;
          }
          ctx.drawImage(img, 0, 0, targetW, targetH);

          let quality = 0.8;
          let output = canvas.toDataURL('image/jpeg', quality);
          let bytes = estimateDataUriBytes(output);

          while (bytes > MAX_STORED_AVATAR_BYTES && quality > 0.35) {
            quality = Number((quality - 0.15).toFixed(2));
            output = canvas.toDataURL('image/jpeg', quality);
            bytes = estimateDataUriBytes(output);
          }

          if (bytes > MAX_STORED_AVATAR_BYTES) {
            resolve({
              ok: false,
              error: `Incluso comprimida pesa ${formatAvatarSizeKb(bytes)} (> 220 KB). Elige una imagen más liviana.`,
            });
            return;
          }
          resolve({ ok: true, canceled: false, dataUri: output, sizeBytes: bytes });
        } catch {
          resolve({ ok: false, error: 'No se pudo procesar la imagen seleccionada.' });
        }
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}

function pickWebImageViaDom(): Promise<AvatarPickResult> {
  if (typeof document === 'undefined') {
    return Promise.resolve({
      ok: false,
      error: 'La selección de archivos no está disponible en este entorno.',
    });
  }

  return new Promise<AvatarPickResult>((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/png,image/jpeg,image/webp';
    input.style.display = 'none';

    let settled = false;
    const cleanup = () => {
      if (input.parentNode) {
        input.parentNode.removeChild(input);
      }
      if (typeof window !== 'undefined') {
        window.removeEventListener('focus', handleFocusBack);
      }
    };

    const handleFocusBack = () => {
      setTimeout(() => {
        if (!settled && (!input.files || input.files.length === 0)) {
          settled = true;
          cleanup();
          resolve({ ok: true, canceled: true });
        }
      }, 450);
    };

    input.onchange = () => {
      if (settled) return;
      settled = true;
      const chosen = input.files?.[0];
      cleanup();
      if (!chosen) {
        resolve({ ok: true, canceled: true });
        return;
      }
      void optimizeWebImageFile(chosen).then(resolve);
    };

    document.body.appendChild(input);
    if (typeof window !== 'undefined') {
      window.addEventListener('focus', handleFocusBack, { once: true });
    }
    input.click();
  });
}

export async function pickAndOptimizeAvatarImage(): Promise<AvatarPickResult> {
  if (Platform.OS === 'web') {
    return pickWebImageViaDom();
  }

  try {
    const picked = await File.pickFileAsync({
      mimeTypes: ['image/png', 'image/jpeg', 'image/webp'],
      multipleFiles: false,
    });
    if (picked.canceled || !picked.result) {
      return { ok: true, canceled: true };
    }
    const file = picked.result;
    const mime = (file.type || '').toLowerCase();
    const ext = (file.extension || '').toLowerCase();
    const resolvedMime = ALLOWED_IMAGE_MIME.has(mime)
      ? mime
      : ext === '.png'
        ? 'image/png'
        : ext === '.webp'
          ? 'image/webp'
          : ext === '.jpg' || ext === '.jpeg'
            ? 'image/jpeg'
            : '';

    if (!resolvedMime) {
      return { ok: false, error: 'Solo se admiten imágenes PNG, JPG o WEBP.' };
    }
    if (file.size > MAX_STORED_AVATAR_BYTES) {
      return {
        ok: false,
        error: `La imagen pesa ${formatAvatarSizeKb(file.size)}. Elige una imagen ligera (máximo 220 KB) para cuidar el rendimiento local.`,
      };
    }

    const base64 = await file.base64();
    const dataUri = `data:${resolvedMime};base64,${base64}`;
    const bytes = estimateDataUriBytes(dataUri);
    if (bytes > MAX_STORED_AVATAR_BYTES) {
      return {
        ok: false,
        error: `La imagen pesa ${formatAvatarSizeKb(bytes)} y supera el límite de 220 KB.`,
      };
    }
    return { ok: true, canceled: false, dataUri, sizeBytes: bytes };
  } catch {
    return {
      ok: false,
      error: 'No se pudo abrir la galería o leer la imagen seleccionada.',
    };
  }
}
