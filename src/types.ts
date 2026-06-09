export type EntryKind = "directory" | "image" | "video";
export type MediaKind = "image" | "video";
export type FilterMode = "all" | MediaKind;
export type LayoutMode = "single" | "split" | "quad" | "tabs";

export interface FileEntry {
  name: string;
  path: string;
  kind: EntryKind;
  extension?: string | null;
  size?: number | null;
  modified?: number | null;
}

export interface FileMetadata {
  name: string;
  path: string;
  kind: EntryKind;
  extension?: string | null;
  size?: number | null;
  modified?: number | null;
}

export interface ViewerState {
  fit: boolean;
  scale: number;
  offsetX: number;
  offsetY: number;
  rotation: number;
  muted: boolean;
  loop: boolean;
  playbackRate: number;
  naturalWidth?: number;
  naturalHeight?: number;
  duration?: number;
}

export interface WorkspacePane {
  id: string;
  file?: FileEntry;
  viewer: ViewerState;
}

export const defaultViewerState = (): ViewerState => ({
  fit: true,
  scale: 1,
  offsetX: 0,
  offsetY: 0,
  rotation: 0,
  muted: false,
  loop: false,
  playbackRate: 1,
});
