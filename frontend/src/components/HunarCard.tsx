import { useRef, useState } from "react";
import {
  BadgeCheck,
  Check,
  Copy,
  Download,
  ExternalLink,
  MapPin,
  Phone,
  Printer,
  Share2,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { Link } from "react-router-dom";
import { downloadHunarCardImage } from "../lib/hunarCardExport";
import { useLanguage } from "../lib/i18n";
import { buildPublicProfileUrl, formatShortPublicUrl } from "../lib/publicUrl";
import { copyTextToClipboard, sharePublicProfile } from "../lib/shareProfile";
import type { WorkerPublicResponse } from "../types/api";

export type HunarCardWorker = Pick<
  WorkerPublicResponse,
  | "public_id"
  | "name"
  | "primary_trade"
  | "location"
  | "confirmed_project_count"
  | "submitted_project_count"
  | "phone"
  | "show_phone_publicly"
  | "is_demo"
>;

interface HunarCardProps {
  worker: HunarCardWorker;
  showOpenPublicLink?: boolean;
}

export function HunarCard({ worker, showOpenPublicLink = false }: HunarCardProps) {
  const { t } = useLanguage();
  const hc = t.hunarCard;
  const qrContainerRef = useRef<HTMLDivElement | null>(null);

  const [copied, setCopied] = useState(false);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);

  const publicUrl = buildPublicProfileUrl(worker.public_id);
  const shortUrl = formatShortPublicUrl(publicUrl);
  const hasConfirmed = worker.confirmed_project_count > 0;

  const handleCopy = async () => {
    const ok = await copyTextToClipboard(publicUrl);
    if (ok) {
      setCopied(true);
      setActionFeedback(hc.copiedToast);
      window.setTimeout(() => {
        setCopied(false);
        setActionFeedback(null);
      }, 2500);
    } else {
      setActionFeedback("Copy failed — copy the short link shown on the card.");
    }
  };

  const handleShare = async () => {
    const outcome = await sharePublicProfile({
      title: `${worker.name} — USTAAD Hunar Card`,
      text: `View ${worker.name}'s work profile (${worker.primary_trade}, ${worker.location}) on USTAAD`,
      url: publicUrl,
    });
    if (outcome === "shared") {
      setActionFeedback(hc.sharedToast);
      window.setTimeout(() => setActionFeedback(null), 2500);
    } else if (outcome === "copied") {
      setCopied(true);
      setActionFeedback(hc.copiedToast);
      window.setTimeout(() => {
        setCopied(false);
        setActionFeedback(null);
      }, 2500);
    } else if (outcome === "failed") {
      setActionFeedback("Sharing is unavailable here — copy the public URL below.");
    }
  };

  const handleDownload = async () => {
    const svgEl = qrContainerRef.current?.querySelector("svg");
    if (!svgEl) return;
    setIsDownloading(true);
    setActionFeedback(null);
    try {
      const format = await downloadHunarCardImage(svgEl, {
        workerName: worker.name,
        primaryTrade: worker.primary_trade,
        location: worker.location,
        publicId: worker.public_id,
        confirmedCount: worker.confirmed_project_count,
        submittedCount: worker.submitted_project_count,
        shortUrl,
        isDemo: worker.is_demo,
      });
      setActionFeedback(
        format === "png" ? hc.downloadedPngToast : hc.downloadedSvgToast
      );
      window.setTimeout(() => setActionFeedback(null), 2500);
    } finally {
      setIsDownloading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-4">
      <div className="hunar-card-print-root mx-auto w-full max-w-[380px] overflow-hidden rounded-[20px] border border-border-strong bg-surface shadow-elevated">
        <div className="flex items-center justify-between bg-accent px-5 py-4 text-[#FEFDF9]">
          <div>
            <div className="font-serif text-xl font-medium tracking-tight">USTAAD</div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#E9E4D2]">
              {hc.cardLabel}
            </div>
          </div>
          <span className="rounded-lg bg-accent-dark px-3 py-1.5 font-mono text-xs font-bold text-[#FEFDF9]">
            {worker.public_id}
          </span>
        </div>

        <div className="px-6 py-6 text-center">
          <h3 className="font-serif text-[1.65rem] font-medium leading-tight tracking-tight text-ink">
            {worker.name}
          </h3>
          <p className="mt-1.5 inline-flex items-center justify-center gap-1.5 text-sm font-medium capitalize text-ink-soft">
            <span>{worker.primary_trade}</span>
            <span aria-hidden="true" className="text-border-strong">
              ·
            </span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5 text-accent-dark" aria-hidden="true" />
              {worker.location}
            </span>
          </p>

          <div
            ref={qrContainerRef}
            className="mx-auto mt-5 inline-flex rounded-2xl border border-border bg-white p-3.5 shadow-card"
          >
            <QRCodeSVG
              value={publicUrl}
              size={180}
              level="M"
              marginSize={4}
              bgColor="#FFFFFF"
              fgColor="#262720"
              title={`QR code for ${worker.name}'s public USTAAD profile`}
            />
          </div>

          <p className="mt-3 text-xs font-medium text-muted">{hc.scanPrompt}</p>
          <p className="mt-1 font-mono text-[11px] font-semibold break-all text-ink-soft select-all">
            {shortUrl}
          </p>

          <div className="mt-4 flex flex-col items-center gap-2">
            {hasConfirmed ? (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-confirmed-border bg-confirmed-surface px-3.5 py-1.5 text-xs font-semibold text-confirmed">
                <BadgeCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                {worker.confirmed_project_count}{" "}
                {worker.confirmed_project_count === 1
                  ? hc.confirmedSingular
                  : hc.confirmedPlural}
              </span>
            ) : (
              <span className="inline-flex items-center rounded-lg border border-border bg-subtle/75 px-3.5 py-1.5 text-xs font-medium text-muted">
                0 {hc.confirmedPlural}
              </span>
            )}

            {worker.submitted_project_count > 0 && (
              <span className="text-xs text-muted">
                {worker.submitted_project_count} {hc.submittedAwaitingLabel}
              </span>
            )}
          </div>

          {worker.show_phone_publicly && worker.phone && (
            <div className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-border bg-canvas px-3 py-1.5 text-xs font-medium text-ink">
              <Phone className="h-3.5 w-3.5 text-accent-dark" aria-hidden="true" />
              <span>{worker.phone}</span>
            </div>
          )}

          {worker.is_demo && (
            <p className="mt-4 border-t border-border pt-3 text-xs font-medium text-warning">
              {hc.demoCardNotice}
            </p>
          )}
        </div>
      </div>

      <div className="no-print mx-auto w-full max-w-[380px] space-y-2.5">
        {actionFeedback && (
          <p
            role="status"
            className="rounded-lg border border-border bg-subtle/75 px-3.5 py-2 text-center text-xs font-medium text-ink"
          >
            {actionFeedback}
          </p>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => void handleDownload()}
            disabled={isDownloading}
            className="btn-olive"
          >
            <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
            {hc.downloadCta}
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="btn-secondary"
          >
            <Printer className="h-4 w-4 shrink-0" aria-hidden="true" />
            {hc.printCta}
          </button>

          <button
            type="button"
            onClick={() => void handleShare()}
            className="btn-secondary"
          >
            <Share2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            {hc.shareCta}
          </button>

          <button
            type="button"
            onClick={() => void handleCopy()}
            className="btn-secondary"
          >
            {copied ? (
              <Check className="h-4 w-4 shrink-0 text-accent-dark" aria-hidden="true" />
            ) : (
              <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            {copied ? hc.copiedCta : hc.copyCta}
          </button>
        </div>

        {showOpenPublicLink && (
          <Link
            to={`/worker/${worker.public_id}/public`}
            className="btn-secondary w-full"
          >
            <ExternalLink className="h-4 w-4 shrink-0 text-accent-dark" aria-hidden="true" />
            {hc.openPublicProfileCta}
          </Link>
        )}
      </div>
    </div>
  );
}
