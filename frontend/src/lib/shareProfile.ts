export async function copyTextToClipboard(
  text: string,
  clipboardImpl?: { writeText: (value: string) => Promise<void> } | null
): Promise<boolean> {
  const targetClipboard =
    clipboardImpl !== undefined
      ? clipboardImpl
      : typeof navigator !== "undefined"
      ? navigator.clipboard
      : null;

  if (targetClipboard && typeof targetClipboard.writeText === "function") {
    try {
      await targetClipboard.writeText(text);
      return true;
    } catch {
      // Fall through to DOM fallback
    }
  }

  if (typeof document !== "undefined" && document.body) {
    try {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.setAttribute("readonly", "");
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(textarea);
      return ok;
    } catch {
      return false;
    }
  }

  return false;
}

export type ShareProfileOutcome = "shared" | "copied" | "cancelled" | "failed";

export async function sharePublicProfile(
  params: { title: string; text: string; url: string },
  navImpl?: { share?: (data: ShareData) => Promise<void> } | null,
  clipboardImpl?: { writeText: (value: string) => Promise<void> } | null
): Promise<ShareProfileOutcome> {
  const targetNav =
    navImpl !== undefined
      ? navImpl
      : typeof navigator !== "undefined"
      ? navigator
      : null;

  if (targetNav && typeof targetNav.share === "function") {
    try {
      await targetNav.share(params);
      return "shared";
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        return "cancelled";
      }
      // Fall back to copying link if Web Share fails in this environment
    }
  }

  const copied = await copyTextToClipboard(params.url, clipboardImpl);
  return copied ? "copied" : "failed";
}
