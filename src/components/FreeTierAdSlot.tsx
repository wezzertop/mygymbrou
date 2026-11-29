"use client";

import React from "react";
import { useApp } from "@/context/AppContext";
import { getPlanCapabilities } from "@/lib/saas-plans";

interface FreeTierAdSlotProps {
  viewerRole?: "coach" | "student";
  className?: string;
}

const AD_320X50_SRCDOC = `<!DOCTYPE html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <style>
      html, body {
        margin: 0;
        padding: 0;
        background: #0b0c0e;
        overflow: hidden;
        display: flex;
        align-items: center;
        justify-content: center;
        width: 320px;
        height: 50px;
      }
    </style>
    <script>
      (function () {
        var lastUserClickAt = 0;
        window.addEventListener("pointerdown", function () { lastUserClickAt = Date.now(); }, true);
        window.addEventListener("click", function () { lastUserClickAt = Date.now(); }, true);
        var nativeOpen = window.open;
        window.open = function () {
          if (Date.now() - lastUserClickAt > 1200) {
            return null;
          }
          return nativeOpen.apply(window, arguments);
        };
      })();
    </script>
  </head>
  <body>
    <script>
      atOptions = {
        'key' : '6924177a6988076ac6e719ab7e506c9e',
        'format' : 'iframe',
        'height' : 50,
        'width' : 320,
        'params' : {}
      };
    </script>
    <script data-cfasync="false" src="https://czernik.org/22/6924177a6988076ac6e719ab7e506c9e"></script>
  </body>
</html>`;

/**
 * Banner discreto y compacto 320x50 ubicado en la parte superior (solo Plan Free).
 * Sin contorno voluminoso ni aperturas automáticas: solo abre enlace si el usuario hace clic.
 */
export function FreeTierAdSlot({
  className = "",
}: FreeTierAdSlotProps) {
  const { hydrated, coachProfile } = useApp();

  const { hasAds } = getPlanCapabilities(coachProfile.saas_plan_tier);

  if (!hydrated || !hasAds) {
    return null;
  }

  return (
    <aside
      aria-label="Espacio publicitario Plan Free"
      className={`flex w-full items-center justify-center ${className}`}
    >
      <div className="flex h-[50px] w-full max-w-[320px] items-center justify-center overflow-hidden rounded-lg bg-[#0b0c0e]">
        <iframe
          title="Anuncio MiGymBrou"
          srcDoc={AD_320X50_SRCDOC}
          width={320}
          height={50}
          scrolling="no"
          frameBorder={0}
          className="h-[50px] w-[320px] border-0"
          sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox allow-same-origin"
        />
      </div>
    </aside>
  );
}
