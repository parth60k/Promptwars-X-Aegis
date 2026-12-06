import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { HunarCard } from "../components/HunarCard";
import { buildStandaloneHunarCardSvg } from "../lib/hunarCardExport";
import { LanguageProvider } from "../lib/i18n";
import {
  buildPublicProfileUrl,
  buildWhatsAppContactUrl,
  formatShortPublicUrl,
  resolvePublicAppOrigin,
} from "../lib/publicUrl";
import { copyTextToClipboard, sharePublicProfile } from "../lib/shareProfile";

test("QR public URL resolves configured or runtime non-localhost origin without tokens", () => {
  const deployedUrl = buildPublicProfileUrl(
    "us-1001",
    "https://ustaad.example.org/",
    "http://localhost:5173"
  );
  assert.equal(deployedUrl, "https://ustaad.example.org/worker/US-1001/public");
  assert.equal(
    formatShortPublicUrl(deployedUrl),
    "ustaad.example.org/worker/US-1001/public"
  );

  // When env still holds localhost but accessed from LAN IP / deployed host, use runtime origin
  const lanUrl = buildPublicProfileUrl(
    "US-1002",
    "http://localhost:5173",
    "http://192.168.1.42:5173"
  );
  assert.equal(lanUrl, "http://192.168.1.42:5173/worker/US-1002/public");

  // Never appends query tokens or secrets
  assert.equal(lanUrl.includes("?"), false);
  assert.equal(lanUrl.includes("token"), false);
  assert.equal(
    resolvePublicAppOrigin("http://localhost:5173", "http://localhost:5173"),
    "http://localhost:5173"
  );
  assert.equal(buildWhatsAppContactUrl("+91 98200 10001"), "https://wa.me/919820010001");
});

test("HunarCard renders QR SVG, short URL, confirmed count, and public profile navigation", () => {
  const html = renderToStaticMarkup(
    <LanguageProvider>
      <MemoryRouter>
        <HunarCard
          showOpenPublicLink={true}
          worker={{
            public_id: "US-1001",
            name: "Ramesh Kulkarni",
            primary_trade: "electrician",
            location: "Akurdi",
            confirmed_project_count: 2,
            submitted_project_count: 1,
            phone: null,
            show_phone_publicly: false,
            is_demo: false,
          }}
        />
      </MemoryRouter>
    </LanguageProvider>
  );

  assert.match(html, /<svg[\s>]/);
  assert.match(html, /Ramesh Kulkarni/);
  assert.match(html, /US-1001/);
  assert.match(html, /\/worker\/US-1001\/public/);
  assert.match(html, /2 Client-confirmed projects/);
  assert.match(html, /1 worker-submitted/);
  assert.match(html, /href="\/worker\/US-1001\/public"/);
});

test("copyTextToClipboard writes public URL to clipboard", async () => {
  let written = "";
  const ok = await copyTextToClipboard(
    "https://ustaad.example.org/worker/US-1001/public",
    {
      writeText: async (val: string) => {
        written = val;
      },
    }
  );
  assert.equal(ok, true);
  assert.equal(written, "https://ustaad.example.org/worker/US-1001/public");
});

test("sharePublicProfile uses Web Share API when supported and falls back to copy", async () => {
  let sharedUrl = "";
  const nativeOutcome = await sharePublicProfile(
    {
      title: "Ramesh — USTAAD",
      text: "Check my work profile",
      url: "https://ustaad.example.org/worker/US-1001/public",
    },
    {
      share: async (data: ShareData) => {
        sharedUrl = data.url ?? "";
      },
    },
    null
  );
  assert.equal(nativeOutcome, "shared");
  assert.equal(sharedUrl, "https://ustaad.example.org/worker/US-1001/public");

  let copiedText = "";
  const fallbackOutcome = await sharePublicProfile(
    {
      title: "Ramesh — USTAAD",
      text: "Check my work profile",
      url: "https://ustaad.example.org/worker/US-1001/public",
    },
    {},
    {
      writeText: async (val: string) => {
        copiedText = val;
      },
    }
  );
  assert.equal(fallbackOutcome, "copied");
  assert.equal(copiedText, "https://ustaad.example.org/worker/US-1001/public");
});

test("Print stylesheet hides navigation/buttons and preserves Hunar Card proportions", () => {
  const css = fs.readFileSync(path.resolve("src/index.css"), "utf-8");
  assert.match(css, /@media print/);
  assert.match(css, /\.no-print,\s*\.print-hide\s*\{\s*display:\s*none !important;/);
  assert.match(css, /\.hunar-card-print-root/);
  assert.match(css, /print-color-adjust:\s*exact/);

  const html = renderToStaticMarkup(
    <LanguageProvider>
      <MemoryRouter>
        <HunarCard
          showOpenPublicLink={true}
          worker={{
            public_id: "US-1001",
            name: "Ramesh Kulkarni",
            primary_trade: "electrician",
            location: "Akurdi",
            confirmed_project_count: 1,
            submitted_project_count: 0,
            phone: null,
            show_phone_publicly: false,
            is_demo: false,
          }}
        />
      </MemoryRouter>
    </LanguageProvider>
  );
  assert.match(html, /class="hunar-card-print-root /);
  assert.match(html, /class="no-print /);
});

test("Downloaded Hunar Card SVG embeds QR graphic and reserves emerald for confirmed > 0", () => {
  const confirmedSvg = buildStandaloneHunarCardSvg({
    workerName: "Ramesh Kulkarni",
    primaryTrade: "electrician",
    location: "Akurdi",
    publicId: "US-1001",
    confirmedCount: 2,
    submittedCount: 1,
    shortUrl: "ustaad.example.org/worker/US-1001/public",
    qrViewBox: "0 0 29 29",
    qrInnerSvg: '<path d="M0 0h29v29H0z" fill="#fff"/>',
    isDemo: false,
  });
  assert.match(confirmedSvg, /USTAAD/);
  assert.match(confirmedSvg, /US-1001/);
  assert.match(confirmedSvg, /2 Client-confirmed projects/);
  assert.match(confirmedSvg, /#047857/);
  assert.match(confirmedSvg, /<path d="M0 0h29v29H0z"/);

  const zeroConfirmedSvg = buildStandaloneHunarCardSvg({
    workerName: "Ramesh Kulkarni",
    primaryTrade: "electrician",
    location: "Akurdi",
    publicId: "US-1001",
    confirmedCount: 0,
    submittedCount: 1,
    shortUrl: "ustaad.example.org/worker/US-1001/public",
    qrViewBox: "0 0 29 29",
    qrInnerSvg: '<path d="M0 0h29v29H0z" fill="#fff"/>',
    isDemo: false,
  });
  assert.equal(zeroConfirmedSvg.includes("#047857"), false);
  assert.match(zeroConfirmedSvg, /0 Client-confirmed projects/);
});
