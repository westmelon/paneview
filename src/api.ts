import { convertFileSrc, invoke } from "@tauri-apps/api/core";
import type { FileEntry, FileMetadata } from "./types";

const hasTauriRuntime = () =>
  typeof window !== "undefined" &&
  ("__TAURI_INTERNALS__" in window || "__TAURI__" in window);

const demoRoot = "Demo Library";

const demoEntries: Record<string, FileEntry[]> = {
  [demoRoot]: [
    { name: "Stills", path: `${demoRoot}/Stills`, kind: "directory" },
    { name: "Footage", path: `${demoRoot}/Footage`, kind: "directory" },
    {
      name: "sample-photo.jpg",
      path: `${demoRoot}/sample-photo.jpg`,
      kind: "image",
      extension: "jpg",
      size: 1843200,
      modified: 1760000000,
    },
  ],
  [`${demoRoot}/Stills`]: [
    {
      name: "contact-sheet.png",
      path: `${demoRoot}/Stills/contact-sheet.png`,
      kind: "image",
      extension: "png",
      size: 928000,
      modified: 1760000500,
    },
  ],
  [`${demoRoot}/Footage`]: [
    {
      name: "review-clip.mp4",
      path: `${demoRoot}/Footage/review-clip.mp4`,
      kind: "video",
      extension: "mp4",
      size: 12480000,
      modified: 1760000800,
    },
  ],
};

export const isTauri = hasTauriRuntime;

export async function selectRootDirectory(): Promise<string | null> {
  if (!hasTauriRuntime()) return demoRoot;
  return invoke<string | null>("select_root_directory");
}

export async function listDirectory(path: string): Promise<FileEntry[]> {
  if (!hasTauriRuntime()) return demoEntries[path] ?? [];
  return invoke<FileEntry[]>("list_directory", { path });
}

export async function getFileMetadata(path: string): Promise<FileMetadata> {
  if (!hasTauriRuntime()) {
    const entry = Object.values(demoEntries)
      .flat()
      .find((item) => item.path === path);
    if (!entry) {
      throw new Error("Demo file not found");
    }
    return {
      name: entry.name,
      path: entry.path,
      kind: entry.kind,
      extension: entry.extension,
      size: entry.size,
      modified: entry.modified,
    };
  }
  return invoke<FileMetadata>("get_file_metadata", { path });
}

export async function getRecentRoots(): Promise<string[]> {
  if (!hasTauriRuntime()) return [demoRoot];
  return invoke<string[]>("get_recent_roots");
}

export async function saveRecentRoot(path: string): Promise<string[]> {
  if (!hasTauriRuntime()) return [path];
  return invoke<string[]>("save_recent_root", { path });
}

export async function getFavorites(): Promise<string[]> {
  if (!hasTauriRuntime()) return [];
  return invoke<string[]>("get_favorites");
}

export async function toggleFavorite(path: string): Promise<string[]> {
  if (!hasTauriRuntime()) return [path];
  return invoke<string[]>("toggle_favorite", { path });
}

export function mediaUrl(path: string): string {
  if (!hasTauriRuntime()) {
    const label = path.split("/").pop() ?? "Preview";
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800">
      <defs>
        <linearGradient id="bg" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stop-color="#0a84ff"/>
          <stop offset="1" stop-color="#2e8f57"/>
        </linearGradient>
      </defs>
      <rect width="1200" height="800" rx="24" fill="url(#bg)"/>
      <rect x="72" y="72" width="1056" height="656" rx="18" fill="rgba(255,255,255,.16)" stroke="rgba(255,255,255,.42)" stroke-width="3"/>
      <circle cx="275" cy="262" r="82" fill="#ffffff" opacity=".82"/>
      <path d="M112 668 405 388 596 555 724 434 1088 668Z" fill="#ffffff" opacity=".78"/>
      <text x="600" y="140" text-anchor="middle" fill="#ffffff" font-family="-apple-system, BlinkMacSystemFont, Segoe UI, sans-serif" font-size="42" font-weight="700">${label}</text>
    </svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }
  return convertFileSrc(path);
}
