// Turns a pasted video link into an embeddable player URL. Only providers on
// this list are ever put in an iframe, so a post can't embed an arbitrary page.

export type VideoEmbed = { provider: "youtube" | "vimeo" | "loom"; embedUrl: string; watchUrl: string };

export function parseVideoUrl(raw: string): VideoEmbed | null {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  const host = url.hostname.replace(/^www\.|^m\./, "");

  const yt = (id: string | null | undefined): VideoEmbed | null =>
    id && /^[\w-]{11}$/.test(id)
      ? { provider: "youtube", embedUrl: `https://www.youtube-nocookie.com/embed/${id}`, watchUrl: `https://www.youtube.com/watch?v=${id}` }
      : null;

  if (host === "youtu.be") return yt(url.pathname.slice(1).split("/")[0]);
  if (host === "youtube.com" || host === "youtube-nocookie.com") {
    if (url.pathname === "/watch") return yt(url.searchParams.get("v"));
    const m = url.pathname.match(/^\/(?:embed|shorts|live)\/([\w-]{11})/);
    return yt(m?.[1]);
  }

  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const id = url.pathname.match(/(?:^|\/)(\d{6,12})(?:\/|$)/)?.[1];
    return id ? { provider: "vimeo", embedUrl: `https://player.vimeo.com/video/${id}`, watchUrl: `https://vimeo.com/${id}` } : null;
  }

  if (host === "loom.com") {
    const id = url.pathname.match(/^\/(?:share|embed)\/([a-f0-9]{32})/)?.[1];
    return id ? { provider: "loom", embedUrl: `https://www.loom.com/embed/${id}`, watchUrl: `https://www.loom.com/share/${id}` } : null;
  }

  return null;
}
