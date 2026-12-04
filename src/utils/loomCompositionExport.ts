import type {
  CompositionEdition,
  LoomComposition,
} from "../types/loomComposition";
import { compositionRef, editionRef } from "./loomCompositionCompiler";
const xml = (value: string) =>
  String(value).replace(
    /[&<>"']/g,
    (ch) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&apos;",
      })[ch]!,
  );
export const safeImageUrl = (url: string) =>
  /^https:\/\//i.test(url) ||
  /^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/=\s]+$/i.test(url);
export function compositionEditionSvg(
  c: LoomComposition,
  e: CompositionEdition,
  page = 0,
): string {
  if (!Number.isInteger(page) || page < 0 || page >= e.pages)
    throw new Error("Edition page unavailable.");
  const parts = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${e.width}" height="${e.height}" viewBox="0 0 ${e.width} ${e.height}" role="img" aria-labelledby="title desc"><title id="title">${xml(c.name)} / page ${page + 1}</title><desc id="desc">${xml(c.intent.brief)}</desc><rect width="100%" height="100%" fill="${xml(e.background)}"/>`,
  ];
  for (const layer of e.layers.filter((l) => l.page === page)) {
    if (layer.role === "image") {
      if (!layer.imageUrl || !safeImageUrl(layer.imageUrl))
        throw new Error("Use a supported HTTPS or raster image source.");
      parts.push(
        `<image href="${xml(layer.imageUrl)}" x="${layer.x}" y="${layer.y}" width="${layer.width}" height="${layer.height}" preserveAspectRatio="xMidYMid meet"><title>${xml(layer.content)}</title></image>`,
      );
    } else {
      const lines = layer.content.split("\n");
      parts.push(
        `<text x="${layer.x}" y="${layer.y + layer.fontSize}" font-family="${e.typography === "serif" ? "Georgia, serif" : "Arial, sans-serif"}" font-size="${layer.fontSize}" font-weight="${layer.role === "title" || layer.role === "metric" ? 600 : 400}" fill="${xml(layer.role === "caption" ? e.accent : e.foreground)}">${lines.map((line, i) => `<tspan x="${layer.x}" dy="${i ? Math.ceil(layer.fontSize * 1.4) : 0}">${xml(line)}</tspan>`).join("")}</text>`,
      );
    }
  }
  parts.push(
    `<metadata>${xml(JSON.stringify({ composition: compositionRef(c), edition: editionRef(e), bindings: e.bindingRefs }))}</metadata></svg>`,
  );
  return parts.join("");
}
export function exportCompositionJsonLd(c: LoomComposition) {
  return {
    "@context": {
      "@version": 1.1,
      "@vocab": "https://schema.org/",
      compositionData: { "@id": "https://schema.org/text", "@type": "@json" },
    },
    "@id": compositionRef(c),
    "@type": "CreativeWork",
    name: c.name,
    version: c.revision,
    conditionsOfAccess: "Private composition export",
    isBasedOn: c.bindings.map((b) => ({ "@id": b.ref })),
    hasPart: c.editions.map((e) => ({
      "@id": editionRef(e),
      "@type": "CreativeWork",
      creativeWorkStatus: e.status,
      version: e.revision,
    })),
    compositionData: c,
  };
}
export function downloadCompositionFile(
  content: string,
  filename: string,
  mime: string,
): void {
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export async function editionPagePng(
  c: LoomComposition,
  e: CompositionEdition,
  page: number,
): Promise<string> {
  // Embed remote assets before drawing; CORS or failed fetches must be surfaced, never silently omit imagery.
  const materialized = structuredClone(e);
  for (const l of materialized.layers.filter(
    (l) => l.page === page && l.imageUrl?.startsWith("https:"),
  )) {
    const response = await fetch(l.imageUrl!);
    if (!response.ok)
      throw new Error(
        "An image could not be embedded for export. The edition remains saved.",
      );
    const blob = await response.blob();
    if (!/^image\/(png|jpeg|webp|gif)$/.test(blob.type))
      throw new Error(
        "Raster export requires a PNG, JPEG, WebP or GIF source.",
      );
    l.imageUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }
  const url = URL.createObjectURL(
    new Blob([compositionEditionSvg(c, materialized, page)], {
      type: "image/svg+xml",
    }),
  );
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = e.width;
    canvas.height = e.height;
    canvas.getContext("2d")!.drawImage(image, 0, 0);
    return canvas.toDataURL("image/png");
  } finally {
    URL.revokeObjectURL(url);
  }
}
export async function downloadEditionPng(
  c: LoomComposition,
  e: CompositionEdition,
  page: number,
): Promise<void> {
  const a = document.createElement("a");
  a.href = await editionPagePng(c, e, page);
  a.download = `${c.id}-${e.id}-page-${page + 1}.png`;
  a.click();
}
export async function downloadEditionPdf(
  c: LoomComposition,
  e: CompositionEdition,
): Promise<void> {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({
    orientation: e.width > e.height ? "landscape" : "portrait",
    unit: "pt",
    format: [e.width, e.height],
  });
  for (let page = 0; page < e.pages; page++) {
    if (page)
      pdf.addPage(
        [e.width, e.height],
        e.width > e.height ? "landscape" : "portrait",
      );
    pdf.addImage(
      await editionPagePng(c, e, page),
      "PNG",
      0,
      0,
      e.width,
      e.height,
    );
  }
  pdf.save(`${c.id}-${e.id}.pdf`);
}
