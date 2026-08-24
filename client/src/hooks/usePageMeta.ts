import { useEffect } from "react";

export function usePageMeta({ title, description, noIndex = false, jsonLd }: { title: string; description?: string; noIndex?: boolean; jsonLd?: Record<string, unknown> }) {
  useEffect(() => {
    document.title = title;
    let descriptionElement = document.querySelector('meta[name="description"]') as HTMLMetaElement | null;
    if (!descriptionElement) { descriptionElement = document.createElement("meta"); descriptionElement.name = "description"; document.head.appendChild(descriptionElement); }
    if (description) descriptionElement.content = description;
    let robots = document.querySelector('meta[name="robots"]') as HTMLMetaElement | null;
    if (noIndex) { if (!robots) { robots = document.createElement("meta"); robots.name = "robots"; document.head.appendChild(robots); } robots.content = "noindex, nofollow"; }
    else if (robots) robots.remove();
    let canonical = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonical) { canonical = document.createElement("link"); canonical.rel = "canonical"; document.head.appendChild(canonical); }
    canonical.href = `${window.location.origin}${window.location.pathname}`;
    const existingJsonLd = document.getElementById("page-jsonld");
    if (jsonLd) { const script = (existingJsonLd ?? document.createElement("script")) as HTMLScriptElement; script.id = "page-jsonld"; script.type = "application/ld+json"; script.textContent = JSON.stringify(jsonLd); if (!existingJsonLd) document.head.appendChild(script); }
    else existingJsonLd?.remove();
  }, [title, description, noIndex, jsonLd]);
}
