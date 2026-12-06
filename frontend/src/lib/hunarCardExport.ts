export interface HunarCardExportMeta {
  workerName: string;
  primaryTrade: string;
  location: string;
  publicId: string;
  confirmedCount: number;
  submittedCount: number;
  shortUrl: string;
  isDemo: boolean;
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function capitalizeWords(text: string): string {
  return text
    .trim()
    .split(/\s+/)
    .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : ""))
    .join(" ");
}

export function extractSvgAttributesAndInner(svgEl: SVGSVGElement): {
  viewBox: string;
  innerSvg: string;
} {
  const viewBox = svgEl.getAttribute("viewBox") || "0 0 180 180";
  const innerSvg = svgEl.innerHTML;
  return { viewBox, innerSvg };
}

export function buildStandaloneHunarCardSvg(
  params: HunarCardExportMeta & { qrViewBox: string; qrInnerSvg: string }
): string {
  const width = 720;
  const height = 940;
  const tradeText = capitalizeWords(params.primaryTrade);
  const hasConfirmed = params.confirmedCount > 0;
  const badgeFill = hasConfirmed ? "#ECFDF5" : "#F0ECE1";
  const badgeStroke = hasConfirmed ? "#C2DBC9" : "#E7E3D9";
  const badgeTextColor = hasConfirmed ? "#047857" : "#6B6B61";
  const confirmedLabel = `${params.confirmedCount} Client-confirmed ${
    params.confirmedCount === 1 ? "project" : "projects"
  }`;
  const submittedLine =
    params.submittedCount > 0
      ? `${params.submittedCount} Worker-submitted (awaiting confirmation)`
      : "";

  const demoTag = params.isDemo
    ? `<text x="360" y="896" text-anchor="middle" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="16" font-weight="600" fill="#8A5A28">Simulated demo identity for prototype evaluation</text>`
    : "";

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect width="${width}" height="${height}" fill="#F7F5EF"/>
  <rect x="32" y="32" width="656" height="876" rx="24" fill="#FEFDF9" stroke="#D4CEBE" stroke-width="2"/>
  <path d="M56 32 H664 A24 24 0 0 1 688 56 V140 H32 V56 A24 24 0 0 1 56 32 Z" fill="#6F7534"/>
  <text x="64" y="84" font-family="Newsreader, Georgia, serif" font-size="30" font-weight="600" fill="#FEFDF9">USTAAD</text>
  <text x="64" y="114" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="15" font-weight="600" fill="#E9E4D2">HUNAR CARD • WORK IDENTITY</text>
  <rect x="504" y="56" width="152" height="52" rx="12" fill="#565B26"/>
  <text x="580" y="89" text-anchor="middle" font-family="ui-monospace, Consolas, monospace" font-size="22" font-weight="700" fill="#FEFDF9">${escapeXml(
    params.publicId
  )}</text>

  <text x="360" y="210" text-anchor="middle" font-family="Newsreader, Georgia, serif" font-size="36" font-weight="600" fill="#262720">${escapeXml(
    params.workerName
  )}</text>
  <text x="360" y="248" text-anchor="middle" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="21" font-weight="500" fill="#6B6B61">${escapeXml(
    tradeText
  )} · ${escapeXml(params.location)}</text>

  <rect x="176" y="286" width="368" height="368" rx="20" fill="#FFFFFF" stroke="#E7E3D9" stroke-width="2"/>
  <svg x="200" y="310" width="320" height="320" viewBox="${escapeXml(params.qrViewBox)}">
    ${params.qrInnerSvg}
  </svg>

  <text x="360" y="692" text-anchor="middle" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="16" font-weight="500" fill="#6B6B61">Scan QR or visit public profile:</text>
  <text x="360" y="722" text-anchor="middle" font-family="ui-monospace, Consolas, monospace" font-size="17" font-weight="600" fill="#262720">${escapeXml(
    params.shortUrl
  )}</text>

  <rect x="140" y="754" width="440" height="52" rx="12" fill="${badgeFill}" stroke="${badgeStroke}" stroke-width="1.5"/>
  <text x="360" y="787" text-anchor="middle" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="19" font-weight="700" fill="${badgeTextColor}">${escapeXml(
    confirmedLabel
  )}</text>

  ${
    submittedLine
      ? `<text x="360" y="840" text-anchor="middle" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="16" fill="#6B6B61">${escapeXml(
          submittedLine
        )}</text>`
      : ""
  }
  ${demoTag}
</svg>`;
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function downloadHunarCardImage(
  qrSvgEl: SVGSVGElement,
  meta: HunarCardExportMeta
): Promise<"png" | "svg"> {
  const { viewBox, innerSvg } = extractSvgAttributesAndInner(qrSvgEl);
  const svgString = buildStandaloneHunarCardSvg({
    ...meta,
    qrViewBox: viewBox,
    qrInnerSvg: innerSvg,
  });

  const safeId = meta.publicId.replace(/[^A-Za-z0-9_-]/g, "");
  const svgBlob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });

  try {
    const svgUrl = URL.createObjectURL(svgBlob);
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("SVG rasterization failed"));
      image.src = svgUrl;
    });

    const canvas = document.createElement("canvas");
    canvas.width = 1440;
    canvas.height = 1880;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      URL.revokeObjectURL(svgUrl);
      triggerBlobDownload(svgBlob, `USTAAD-Hunar-Card-${safeId}.svg`);
      return "svg";
    }

    ctx.fillStyle = "#F7F5EF";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    URL.revokeObjectURL(svgUrl);

    const pngBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((blob) => resolve(blob), "image/png")
    );
    if (!pngBlob) {
      triggerBlobDownload(svgBlob, `USTAAD-Hunar-Card-${safeId}.svg`);
      return "svg";
    }
    triggerBlobDownload(pngBlob, `USTAAD-Hunar-Card-${safeId}.png`);
    return "png";
  } catch {
    triggerBlobDownload(svgBlob, `USTAAD-Hunar-Card-${safeId}.svg`);
    return "svg";
  }
}
