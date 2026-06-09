import {
  Clock,
  Columns2,
  FileImage,
  FileVideo,
  Files,
  Folder,
  FolderOpen,
  Grid2X2,
  Image,
  Search,
  Square,
  Star,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import {
  getFavorites,
  getFileMetadata,
  getRecentRoots,
  listDirectory,
  saveRecentRoot,
  selectRootDirectory,
  toggleFavorite,
} from "./api";
import { basename, formatBytes } from "./format";
import type {
  FileEntry,
  FileMetadata,
  FilterMode,
  LayoutMode,
  ViewerState,
  WorkspacePane,
} from "./types";
import { defaultViewerState } from "./types";
import { ViewerPane } from "./ViewerPane";

const paneIds = ["pane-1", "pane-2", "pane-3", "pane-4"];
const workspaceStorageKey = "paneview.workspace";

function emptyPanes(): WorkspacePane[] {
  return paneIds.map((id) => ({
    id,
    viewer: defaultViewerState(),
  }));
}

function loadWorkspace(): {
  layout: LayoutMode;
  activePaneId: string;
  panes: WorkspacePane[];
} {
  try {
    const raw = localStorage.getItem(workspaceStorageKey);
    if (!raw) throw new Error("empty");
    const parsed = JSON.parse(raw) as {
      layout?: LayoutMode;
      activePaneId?: string;
      panes?: WorkspacePane[];
    };
    const panes = emptyPanes().map((pane, index) => ({
      ...pane,
      ...parsed.panes?.[index],
      viewer: {
        ...defaultViewerState(),
        ...parsed.panes?.[index]?.viewer,
      },
    }));
    return {
      layout: parsed.layout ?? "single",
      activePaneId: parsed.activePaneId ?? panes[0].id,
      panes,
    };
  } catch {
    return {
      layout: "single",
      activePaneId: paneIds[0],
      panes: emptyPanes(),
    };
  }
}

function App() {
  const initialWorkspace = useMemo(loadWorkspace, []);
  const [rootPath, setRootPath] = useState<string>("");
  const [expandedPaths, setExpandedPaths] = useState<Set<string>>(new Set());
  const [entriesByPath, setEntriesByPath] = useState<Record<string, FileEntry[]>>({});
  const [selectedPath, setSelectedPath] = useState<string>("");
  const [filter, setFilter] = useState<FilterMode>("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [recentRoots, setRecentRoots] = useState<string[]>([]);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [layout, setLayout] = useState<LayoutMode>(initialWorkspace.layout);
  const [activePaneId, setActivePaneId] = useState(initialWorkspace.activePaneId);
  const [panes, setPanes] = useState<WorkspacePane[]>(initialWorkspace.panes);
  const [metadataByPath, setMetadataByPath] = useState<Record<string, FileMetadata>>({});
  const [error, setError] = useState<string>("");
  const [isChoosingRoot, setIsChoosingRoot] = useState(false);
  const [firstPaneSyncEnabled, setFirstPaneSyncEnabled] = useState(false);

  const activePane = panes.find((pane) => pane.id === activePaneId) ?? panes[0];
  const isFavoriteRoot = rootPath ? favorites.includes(rootPath) : false;

  const refreshCollections = useCallback(async () => {
    const [recent, favorite] = await Promise.all([getRecentRoots(), getFavorites()]);
    setRecentRoots(recent);
    setFavorites(favorite);
  }, []);

  const loadPath = useCallback(async (path: string) => {
    const entries = await listDirectory(path);
    setEntriesByPath((current) => ({ ...current, [path]: entries }));
  }, []);

  const openRoot = useCallback(
    async (path: string) => {
      if (!path) return;
      setError("");
      setRootPath(path);
      setExpandedPaths(new Set([path]));
      setEntriesByPath({});
      await loadPath(path);
      setRecentRoots(await saveRecentRoot(path));
    },
    [loadPath],
  );

  const chooseRoot = useCallback(async () => {
    setIsChoosingRoot(true);
    try {
      const path = await selectRootDirectory();
      if (path) await openRoot(path);
    } catch (event) {
      setError(String(event));
    } finally {
      setIsChoosingRoot(false);
    }
  }, [openRoot]);

  const toggleDirectory = useCallback(
    async (path: string) => {
      setSelectedPath(path);
      if (expandedPaths.has(path)) {
        const next = new Set(expandedPaths);
        next.delete(path);
        setExpandedPaths(next);
        return;
      }
      setExpandedPaths((current) => new Set(current).add(path));
      if (!entriesByPath[path]) {
        try {
          await loadPath(path);
        } catch (event) {
          setError(String(event));
        }
      }
    },
    [entriesByPath, expandedPaths, loadPath],
  );

  const ensureMetadata = useCallback(async (file: FileEntry) => {
    try {
      const metadata = await getFileMetadata(file.path);
      setMetadataByPath((current) => ({ ...current, [file.path]: metadata }));
    } catch (event) {
      setError(String(event));
    }
  }, []);

  const openFileInPane = useCallback(
    async (file: FileEntry, targetPaneId?: string) => {
      if (file.kind === "directory") {
        await toggleDirectory(file.path);
        return;
      }

      setSelectedPath(file.path);
      setError("");
      const visibleIds =
        layout === "single"
          ? [activePane.id]
          : layout === "split"
            ? paneIds.slice(0, 2)
            : paneIds;
      const target =
        targetPaneId ??
        panes.find((pane) => visibleIds.includes(pane.id) && !pane.file)?.id ??
        activePane.id;

      setActivePaneId(target);
      setPanes((current) =>
        current.map((pane) =>
          pane.id === target
            ? {
                ...pane,
                file,
                viewer: defaultViewerState(),
              }
            : pane,
        ),
      );
      await ensureMetadata(file);
    },
    [activePane.id, ensureMetadata, layout, panes, toggleDirectory],
  );

  const toggleRootFavorite = useCallback(async () => {
    if (!rootPath) return;
    setFavorites(await toggleFavorite(rootPath));
  }, [rootPath]);

  useEffect(() => {
    void refreshCollections();
  }, [refreshCollections]);

  useEffect(() => {
    localStorage.setItem(
      workspaceStorageKey,
      JSON.stringify({
        layout,
        activePaneId,
        panes,
      }),
    );
  }, [activePaneId, layout, panes]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      const mod = event.metaKey || event.ctrlKey;

      if (mod && key === "o") {
        event.preventDefault();
        void chooseRoot();
        return;
      }

      if (event.target instanceof HTMLInputElement) return;

      if (key === "1") setLayout("single");
      if (key === "2") setLayout("split");
      if (key === "4") setLayout("quad");
      if (key === "t") setLayout("tabs");
      if (key === "f") {
        setPanes((current) =>
          current.map((pane) =>
            pane.id === activePaneId
              ? { ...pane, viewer: { ...pane.viewer, fit: !pane.viewer.fit } }
              : pane,
          ),
        );
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activePaneId, chooseRoot]);

  const visiblePanes = useMemo(() => {
    if (layout === "single") {
      return [activePane];
    }
    if (layout === "split") {
      return panes.slice(0, 2);
    }
    if (layout === "tabs") {
      const openedActive = panes.find((pane) => pane.id === activePaneId && pane.file);
      return [openedActive ?? panes.find((pane) => pane.file) ?? activePane];
    }
    return panes;
  }, [activePane, layout, panes]);

  const firstVisiblePaneId = visiblePanes[0]?.id ?? "";
  const firstPaneSyncKey = imageDimensionKey(visiblePanes[0]);
  const firstPaneSyncGroupIds = useMemo(() => {
    if (!firstPaneSyncKey) return new Set<string>();
    return new Set(
      visiblePanes
        .filter((pane) => imageDimensionKey(pane) === firstPaneSyncKey)
        .map((pane) => pane.id),
    );
  }, [firstPaneSyncKey, visiblePanes]);
  const firstPaneSyncAvailable = Boolean(firstPaneSyncKey && firstPaneSyncGroupIds.size >= 2);

  const applyFirstPaneSync = useCallback(
    (enabled: boolean) => {
      if (enabled) {
        setPanes((current) => syncPanesToFirst(current, firstVisiblePaneId, firstPaneSyncKey, firstPaneSyncGroupIds));
      }
      setFirstPaneSyncEnabled(enabled);
    },
    [firstPaneSyncGroupIds, firstPaneSyncKey, firstVisiblePaneId],
  );

  const commitFirstPaneDrag = useCallback(
    (sourcePaneId: string, deltaX: number, deltaY: number) => {
      if (!firstPaneSyncEnabled || sourcePaneId !== firstVisiblePaneId) return;

      setPanes((current) => {
        return current.map((pane) => {
          if (!firstPaneSyncGroupIds.has(pane.id)) {
            return pane;
          }

          return {
            ...pane,
            viewer: {
              ...pane.viewer,
              offsetX: pane.viewer.offsetX + deltaX,
              offsetY: pane.viewer.offsetY + deltaY,
            },
          };
        });
      });
    },
    [firstPaneSyncEnabled, firstPaneSyncGroupIds, firstVisiblePaneId],
  );

  const updatePaneViewer = useCallback(
    (paneId: string, viewer: Partial<ViewerState>) => {
      setPanes((current) => {
        const sourcePane = current.find((pane) => pane.id === paneId);
        const shouldSyncFromFirst =
          firstPaneSyncEnabled &&
          paneId === firstVisiblePaneId &&
          sourcePane &&
          imageDimensionKey(sourcePane) === firstPaneSyncKey;

        return current.map((pane) => {
          if (pane.id === paneId) {
            return { ...pane, viewer: { ...pane.viewer, ...viewer } };
          }

          if (!shouldSyncFromFirst || !firstPaneSyncGroupIds.has(pane.id)) {
            return pane;
          }

          return {
            ...pane,
            viewer: {
              ...pane.viewer,
              ...syncViewerFields({ ...sourcePane.viewer, ...viewer }),
            },
          };
        });
      });
    },
    [firstPaneSyncEnabled, firstPaneSyncGroupIds, firstPaneSyncKey, firstVisiblePaneId],
  );

  useEffect(() => {
    if (!firstPaneSyncAvailable && firstPaneSyncEnabled) {
      setFirstPaneSyncEnabled(false);
    }
  }, [firstPaneSyncAvailable, firstPaneSyncEnabled]);

  const filterCounts = useMemo(() => {
    const entries = Object.values(entriesByPath).flat();
    return {
      all: entries.filter((entry) => entry.kind !== "directory").length,
      image: entries.filter((entry) => entry.kind === "image").length,
      video: entries.filter((entry) => entry.kind === "video").length,
    };
  }, [entriesByPath]);

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <header className="sidebar-header">
          <button className="primary-button" disabled={isChoosingRoot} onClick={chooseRoot}>
            <FolderOpen size={16} />
            <span>{isChoosingRoot ? "选择中" : "选择目录"}</span>
          </button>
          <button
            className="icon-button"
            disabled={!rootPath}
            onClick={toggleRootFavorite}
            title={isFavoriteRoot ? "取消收藏" : "收藏当前目录"}
            aria-label={isFavoriteRoot ? "取消收藏" : "收藏当前目录"}
          >
            <Star size={16} fill={isFavoriteRoot ? "currentColor" : "none"} />
          </button>
        </header>

        <div className="search-box">
          <Search size={15} />
          <input
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder="搜索"
          />
        </div>

        <div className="filter-tabs" role="tablist" aria-label="文件过滤">
          <FilterButton
            active={filter === "all"}
            count={filterCounts.all}
            icon={<Files size={15} />}
            label="全部"
            onClick={() => setFilter("all")}
          />
          <FilterButton
            active={filter === "image"}
            count={filterCounts.image}
            icon={<FileImage size={15} />}
            label="图片"
            onClick={() => setFilter("image")}
          />
          <FilterButton
            active={filter === "video"}
            count={filterCounts.video}
            icon={<FileVideo size={15} />}
            label="视频"
            onClick={() => setFilter("video")}
          />
        </div>

        <section className="collection-section">
          <SectionTitle icon={<Star size={14} />} label="收藏" />
          <PathList paths={favorites} active={rootPath} onOpen={openRoot} />
        </section>

        <section className="collection-section">
          <SectionTitle icon={<Clock size={14} />} label="最近" />
          <PathList paths={recentRoots} active={rootPath} onOpen={openRoot} />
        </section>

        <section className="tree-section">
          <div className="root-line">
            <Folder size={15} />
            <span>{rootPath ? basename(rootPath) : "未选择目录"}</span>
          </div>
          {rootPath ? (
            <FileTree
              depth={0}
              entriesByPath={entriesByPath}
              expandedPaths={expandedPaths}
              filter={filter}
              parentPath={rootPath}
              searchTerm={searchTerm}
              selectedPath={selectedPath}
              onOpenFile={openFileInPane}
              onToggleDirectory={toggleDirectory}
            />
          ) : (
            <div className="empty-tree">PaneView</div>
          )}
        </section>
      </aside>

      <section className="workspace-shell">
        <header className="workspace-toolbar">
          <div className="path-summary">
            <span>{rootPath || "Demo Library"}</span>
            {error ? <strong>{error}</strong> : null}
          </div>
          <div className="layout-switcher" role="toolbar" aria-label="工作区布局">
            <LayoutButton
              active={layout === "single"}
              icon={<Square size={16} />}
              label="单屏"
              onClick={() => setLayout("single")}
            />
            <LayoutButton
              active={layout === "split"}
              icon={<Columns2 size={16} />}
              label="双栏"
              onClick={() => setLayout("split")}
            />
            <LayoutButton
              active={layout === "quad"}
              icon={<Grid2X2 size={16} />}
              label="四宫格"
              onClick={() => setLayout("quad")}
            />
            <LayoutButton
              active={layout === "tabs"}
              icon={<Files size={16} />}
              label="标签页"
              onClick={() => setLayout("tabs")}
            />
          </div>
        </header>

        {layout === "tabs" ? (
          <div className="tab-strip">
            {panes
              .filter((pane) => pane.file)
              .map((pane) => (
                <button
                  key={pane.id}
                  className={pane.id === activePaneId ? "tab active" : "tab"}
                  onClick={() => setActivePaneId(pane.id)}
                >
                  {pane.file?.kind === "image" ? <Image size={14} /> : <FileVideo size={14} />}
                  <span>{pane.file?.name}</span>
                </button>
              ))}
          </div>
        ) : null}

        <div className={`workspace-grid layout-${layout}`}>
          {visiblePanes.map((pane) => (
            <ViewerPane
              key={pane.id}
              active={pane.id === activePaneId}
              layout={layout}
              metadata={pane.file ? metadataByPath[pane.file.path] : undefined}
              pane={pane}
              controlsLocked={firstPaneSyncEnabled && pane.id !== firstVisiblePaneId}
              showSyncToggle={pane.id === firstVisiblePaneId && pane.file?.kind === "image"}
              syncDragEnabled={firstPaneSyncEnabled}
              syncDragGroupKey={firstPaneSyncGroupIds.has(pane.id) ? firstPaneSyncKey ?? undefined : undefined}
              syncToggleAvailable={firstPaneSyncAvailable}
              syncToggleEnabled={firstPaneSyncEnabled}
              onActivate={() => setActivePaneId(pane.id)}
              onClose={() =>
                setPanes((current) =>
                  current.map((item) =>
                    item.id === pane.id ? { ...item, file: undefined, viewer: defaultViewerState() } : item,
                  ),
                )
              }
              onSyncDragCommit={(deltaX, deltaY) => commitFirstPaneDrag(pane.id, deltaX, deltaY)}
              onSyncToggle={applyFirstPaneSync}
              onDropFile={(file) => void openFileInPane(file, pane.id)}
              onViewerChange={(viewer) => updatePaneViewer(pane.id, viewer)}
            />
          ))}
        </div>
      </section>
    </main>
  );
}

function syncPanesToFirst(
  panes: WorkspacePane[],
  firstPaneId: string,
  firstPaneSyncKey: string | null,
  groupIds: Set<string>,
): WorkspacePane[] {
  const firstPane = panes.find((pane) => pane.id === firstPaneId);
  if (!firstPane || !firstPaneSyncKey) return panes;

  const syncedViewer = syncViewerFields(firstPane.viewer);
  return panes.map((pane) =>
    pane.id !== firstPaneId && groupIds.has(pane.id)
      ? { ...pane, viewer: { ...pane.viewer, ...syncedViewer } }
      : pane,
  );
}

function syncViewerFields(viewer: ViewerState): Partial<ViewerState> {
  return {
    fit: viewer.fit,
    offsetX: viewer.offsetX,
    offsetY: viewer.offsetY,
    rotation: viewer.rotation,
    scale: viewer.scale,
  };
}

function imageDimensionKey(pane: WorkspacePane): string | null {
  if (pane.file?.kind !== "image" || !pane.viewer.naturalWidth || !pane.viewer.naturalHeight) {
    return null;
  }

  return `${pane.viewer.naturalWidth}x${pane.viewer.naturalHeight}`;
}

function FilterButton({
  active,
  count,
  icon,
  label,
  onClick,
}: {
  active: boolean;
  count: number;
  icon: ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button className={active ? "filter-tab active" : "filter-tab"} onClick={onClick}>
      {icon}
      <span>{label}</span>
      <small>{count}</small>
    </button>
  );
}

function LayoutButton({
  active,
  icon,
  label,
  onClick,
}: {
  active: boolean;
  icon: ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      className={active ? "layout-button active" : "layout-button"}
      onClick={onClick}
      title={label}
      aria-label={label}
    >
      {icon}
    </button>
  );
}

function SectionTitle({ icon, label }: { icon: ReactNode; label: string }) {
  return (
    <div className="section-title">
      {icon}
      <span>{label}</span>
    </div>
  );
}

function PathList({
  active,
  onOpen,
  paths,
}: {
  active: string;
  onOpen: (path: string) => Promise<void>;
  paths: string[];
}) {
  if (!paths.length) {
    return <div className="empty-list">—</div>;
  }

  return (
    <div className="path-list">
      {paths.slice(0, 6).map((path) => (
        <button
          className={path === active ? "path-row active" : "path-row"}
          key={path}
          onClick={() => void onOpen(path)}
          title={path}
        >
          <Folder size={14} />
          <span>{basename(path)}</span>
        </button>
      ))}
    </div>
  );
}

function FileTree({
  depth,
  entriesByPath,
  expandedPaths,
  filter,
  parentPath,
  searchTerm,
  selectedPath,
  onOpenFile,
  onToggleDirectory,
}: {
  depth: number;
  entriesByPath: Record<string, FileEntry[]>;
  expandedPaths: Set<string>;
  filter: FilterMode;
  parentPath: string;
  searchTerm: string;
  selectedPath: string;
  onOpenFile: (file: FileEntry) => Promise<void>;
  onToggleDirectory: (path: string) => Promise<void>;
}) {
  const term = searchTerm.trim().toLowerCase();
  const entries = (entriesByPath[parentPath] ?? []).filter((entry) => {
    if (entry.kind !== "directory" && filter !== "all" && entry.kind !== filter) return false;
    if (!term) return true;
    return entry.kind === "directory" || entry.name.toLowerCase().includes(term);
  });

  if (!entries.length) {
    return <div className="empty-list tree-indent" style={{ "--depth": depth } as CSSProperties}>—</div>;
  }

  return (
    <div className="tree-list">
      {entries.map((entry) => {
        const expanded = expandedPaths.has(entry.path);
        const selected = selectedPath === entry.path;
        const Icon = entry.kind === "directory" ? (expanded ? FolderOpen : Folder) : entry.kind === "image" ? FileImage : FileVideo;

        return (
          <div key={entry.path}>
            <button
              className={selected ? "tree-row selected" : "tree-row"}
              draggable={entry.kind !== "directory"}
              onClick={() => {
                if (entry.kind === "directory") {
                  void onToggleDirectory(entry.path);
                } else {
                  void onOpenFile(entry);
                }
              }}
              onDoubleClick={() => void onOpenFile(entry)}
              onDragStart={(event) => {
                if (entry.kind === "directory") return;
                event.dataTransfer.setData("application/x-media-file", JSON.stringify(entry));
                event.dataTransfer.effectAllowed = "copy";
              }}
              style={{ "--depth": depth } as CSSProperties}
              title={`${entry.name}${entry.size ? ` · ${formatBytes(entry.size)}` : ""}`}
            >
              <span className="tree-toggle">
                {entry.kind === "directory" ? (expanded ? "▾" : "▸") : ""}
              </span>
              <Icon size={15} />
              <span>{entry.name}</span>
            </button>
            {entry.kind === "directory" && expanded ? (
              <FileTree
                depth={depth + 1}
                entriesByPath={entriesByPath}
                expandedPaths={expandedPaths}
                filter={filter}
                parentPath={entry.path}
                searchTerm={searchTerm}
                selectedPath={selectedPath}
                onOpenFile={onOpenFile}
                onToggleDirectory={onToggleDirectory}
              />
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

export default App;
