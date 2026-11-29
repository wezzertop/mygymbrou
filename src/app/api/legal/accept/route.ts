import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  CURRENT_PRIVACY_VERSION,
  CURRENT_TERMS_VERSION,
} from "@/lib/legal";

export async function POST(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Sesión requerida para registrar la aceptación legal." },
        { status: 401 }
      );
    }

    let body: {
      terms_version?: string;
      privacy_version?: string;
      acceptance_context?: string;
    } = {};
    try {
      body = await request.json();
    } catch {
      body = {};
    }

    const termsVersion = body.terms_version || CURRENT_TERMS_VERSION;
    const privacyVersion = body.privacy_version || CURRENT_PRIVACY_VERSION;
    const context = body.acceptance_context || "app_gate";
    const acceptedAt = new Date().toISOString();

    const forwardedFor = request.headers.get("x-forwarded-for");
    const ipAddress =
      (forwardedFor ? forwardedFor.split(",")[0]?.trim() : null) ||
      request.headers.get("x-real-ip") ||
      null;
    const userAgent = request.headers.get("user-agent") || null;

    // 1. Insertar registro auditable en legal_acceptances (si la tabla existe)
    const { error: logErr } = await supabase.from("legal_acceptances").insert({
      user_id: user.id,
      terms_version: termsVersion,
      privacy_version: privacyVersion,
      accepted_at: acceptedAt,
      acceptance_context: context,
      ip_address: ipAddress,
      user_agent: userAgent,
    });
    if (logErr) {
      console.warn("[legal/accept] legal_acceptances insert:", logErr.message);
    }

    // 2. Persistir también en user_metadata de Supabase Auth (funciona en todos los dispositivos
    //    de inmediato, incluso antes de ejecutar la migración SQL de columnas nuevas)
    await supabase.auth.updateUser({
      data: {
        terms_version: termsVersion,
        privacy_version: privacyVersion,
        terms_accepted_at: acceptedAt,
        privacy_accepted_at: acceptedAt,
      },
    });

    // 3. Actualizar versión y timestamps en profiles
    const { error: profErr } = await supabase
      .from("profiles")
      .update({
        terms_accepted_at: acceptedAt,
        terms_version: termsVersion,
        privacy_version: privacyVersion,
        privacy_accepted_at: acceptedAt,
      })
      .eq("id", user.id);

    if (profErr) {
      // Fallback si las columnas nuevas aún no están migradas en profiles
      await supabase
        .from("profiles")
        .update({ terms_accepted_at: acceptedAt })
        .eq("id", user.id);
    }

    return NextResponse.json({
      ok: true,
      accepted_at: acceptedAt,
      terms_version: termsVersion,
      privacy_version: privacyVersion,
    });
  } catch (err) {
    console.error("[legal/accept] unexpected error:", err);
    return NextResponse.json(
      { error: "No se pudo registrar la aceptación legal." },
      { status: 500 }
    );
  }
}
