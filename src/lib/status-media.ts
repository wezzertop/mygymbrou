import { createClient } from "@/lib/supabase/client";

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_RAW_BYTES = 8 * 1024 * 1024; // 8 MB antes de comprimir

/**
 * Comprime y optimiza una imagen vertical/cuadrada para estados de 24 horas
 * (máximo 1080px en el lado más largo, formato JPEG ligero).
 */
function compressStatusImage(file: File, maxDim = 1080): Promise<{ blob: Blob; dataUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("No se pudo leer la imagen."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Archivo de imagen inválido."));
      img.onload = () => {
        let targetW = img.width;
        let targetH = img.height;
        if (targetW > maxDim || targetH > maxDim) {
          if (targetW >= targetH) {
            targetH = Math.round((targetH * maxDim) / targetW);
            targetW = maxDim;
          } else {
            targetW = Math.round((targetW * maxDim) / targetH);
            targetH = maxDim;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("No se pudo procesar la imagen."));
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.84);
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error("Error al comprimir la imagen."));
              return;
            }
            resolve({ blob, dataUrl });
          },
          "image/jpeg",
          0.84
        );
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export async function uploadStatusImage(
  file: File,
  userId: string | undefined,
  isDemoMode: boolean
): Promise<string> {
  if (!ALLOWED_TYPES.includes(file.type)) {
    throw new Error("Formato no soportado. Usa JPG, PNG o WEBP.");
  }
  if (file.size > MAX_RAW_BYTES) {
    throw new Error("La imagen excede 8 MB. Elige una más ligera.");
  }

  const { blob, dataUrl } = await compressStatusImage(file, 1080);

  if (isDemoMode || !userId) {
    return dataUrl;
  }

  try {
    const supabase = createClient();
    const path = `${userId}/status-${Date.now()}.jpg`;
    const { error } = await supabase.storage
      .from("status-media")
      .upload(path, blob, {
        upsert: true,
        contentType: "image/jpeg",
      });
    if (!error) {
      // Preferir URL firmada de 24h (bucket privado con RLS estricto)
      const { data: signed } = await supabase.storage
        .from("status-media")
        .createSignedUrl(path, 60 * 60 * 24);
      if (signed?.signedUrl) {
        return signed.signedUrl;
      }
      const { data: pub } = supabase.storage
        .from("status-media")
        .getPublicUrl(path);
      if (pub?.publicUrl) {
        return pub.publicUrl;
      }
    }
  } catch {
    // Fallback automático si el bucket aún no se ha provisionado
  }

  return dataUrl;
}
