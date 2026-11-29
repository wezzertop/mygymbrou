import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

/**
 * Comprime y recorta una foto de perfil a un cuadrado de máximo 400x400px (JPEG)
 * y la sube a Supabase Storage (bucket "avatars") o devuelve DataURL en modo Demo / fallback.
 */
export async function uploadAvatarFile(
  file: File,
  userId: string,
  isDemoMode: boolean
): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Selecciona una imagen válida (JPG, PNG o WEBP).");
  }
  if (file.size > 6 * 1024 * 1024) {
    throw new Error("La imagen no debe superar los 6 MB.");
  }

  const { blob, dataUrl } = await compressAvatarSquare(file, 400);

  if (!isDemoMode && isSupabaseConfigured() && userId) {
    try {
      const supabase = createClient();
      const path = `${userId}/avatar-${Date.now()}.jpg`;
      const { error } = await supabase.storage
        .from("avatars")
        .upload(path, blob, {
          contentType: "image/jpeg",
          upsert: true,
        });

      if (!error) {
        const { data } = supabase.storage.from("avatars").getPublicUrl(path);
        if (data?.publicUrl) {
          return data.publicUrl;
        }
      }
    } catch {
      // fallback a DataURL comprimido si el bucket aún no existe
    }
  }

  return dataUrl;
}

function compressAvatarSquare(
  file: File,
  size: number
): Promise<{ blob: Blob; dataUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("No se pudo leer la imagen."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Formato de imagen no compatible."));
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("No se pudo procesar la imagen."));
          return;
        }
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

        const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error("Error al comprimir la imagen."));
              return;
            }
            resolve({ blob, dataUrl });
          },
          "image/jpeg",
          0.85
        );
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
