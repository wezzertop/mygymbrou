import { NextResponse } from "next/server";

const ALLOWED_HOST_PATTERNS = [
  /^raw\.githubusercontent\.com$/i,
  /^images\.unsplash\.com$/i,
  /^cdn\.jsdelivr\.net$/i,
  /^[a-z0-9-]+\.supabase\.co$/i,
  /^migymbrou\.com$/i,
  /^www\.migymbrou\.com$/i,
];

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

function isAllowedUrl(raw: string): URL | null {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
    const hostAllowed = ALLOWED_HOST_PATTERNS.some((rx) =>
      rx.test(parsed.hostname)
    );
    return hostAllowed ? parsed : null;
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawUrl = searchParams.get("url");

  if (!rawUrl) {
    return NextResponse.json({ error: "Falta parámetro url." }, { status: 400 });
  }

  const parsed = isAllowedUrl(rawUrl);
  if (!parsed) {
    return NextResponse.json(
      { error: "Origen de imagen no permitido." },
      { status: 403 }
    );
  }

  try {
    const upstream = await fetch(parsed.toString(), {
      headers: {
        Accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
      },
      next: { revalidate: 86400 },
    });

    if (!upstream.ok) {
      return NextResponse.json(
        { error: "No se pudo obtener la imagen." },
        { status: upstream.status }
      );
    }

    const contentType =
      upstream.headers.get("content-type") || "image/jpeg";
    if (!contentType.toLowerCase().startsWith("image/")) {
      return NextResponse.json(
        { error: "El recurso no es una imagen válida." },
        { status: 415 }
      );
    }

    const buffer = await upstream.arrayBuffer();
    if (buffer.byteLength > MAX_BYTES) {
      return NextResponse.json(
        { error: "La imagen excede el tamaño máximo permitido." },
        { status: 413 }
      );
    }

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=86400, immutable",
        "Access-Control-Allow-Origin": "*",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Error al cargar la imagen remota." },
      { status: 502 }
    );
  }
}
