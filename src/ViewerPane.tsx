import {
  FileImage,
  FileVideo,
  Info,
  Link2,
  Link2Off,
  Maximize2,
  Repeat,
  RotateCw,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { PointerEvent } from "react";
import { mediaUrl } from "./api";
import { formatBytes, formatDate, formatDuration } from "./format";
import type { FileEntry, FileMetadata, LayoutMode, ViewerState, WorkspacePane } from "./types";

const syncImageDragEvent = "paneview:sync-image-drag";

interface SyncImageDragDetail {
  sourcePaneId: string;
  groupKey: string;
  deltaX: number;
  deltaY: number;
  dragging: boolean;
}

export function ViewerPane({
  active,
  layout,
  metadata,
  pane,
  controlsLocked,
  syncDragEnabled,
  syncDragGroupKey,
  showSyncToggle,
  syncToggleAvailable,
  syncToggleEnabled,
  onActivate,
  onClose,
  onDropFile,
  onSyncDragCommit,
  onSyncToggle,
  onViewerChange,
}: {
  active: boolean;
  layout: LayoutMode;
  metadata?: FileMetadata;
  pane: WorkspacePane;
  controlsLocked: boolean;
  syncDragEnabled: boolean;
  syncDragGroupKey?: string;
  showSyncToggle: boolean;
  syncToggleAvailable: boolean;
  syncToggleEnabled: boolean;
  onActivate: () => void;
  onClose: () => void;
  onDropFile: (file: FileEntry) => void;
  onSyncDragCommit: (deltaX: number, deltaY: number) => void;
  onSyncToggle: (enabled: boolean) => void;
  onViewerChange: (viewer: Partial<ViewerState>) => void;
}) {
  const [dropActive, setDropActive] = useState(false);
  const file = pane.file;

  return (
    <article
      className={`${active ? "viewer-pane active" : "viewer-pane"} ${dropActive ? "drop-active" : ""}`}
      onClick={onActivate}
      onDragOver={(event) => {
        if (controlsLocked) return;
        event.preventDefault();
        setDropActive(true);
      }}
      onDragLeave={() => setDropActive(false)}
      onDrop={(event) => {
        event.preventDefault();
        setDropActive(false);
        if (controlsLocked) return;
        const raw = event.dataTransfer.getData("application/x-media-file");
        if (!raw) return;
        onDropFile(JSON.parse(raw) as FileEntry);
      }}
    >
      {file ? (
        <>
          <PaneHeader
            file={file}
            metadata={metadata}
            controlsLocked={controlsLocked}
            showSyncToggle={showSyncToggle}
            syncToggleAvailable={syncToggleAvailable}
            syncToggleEnabled={syncToggleEnabled}
            viewer={pane.viewer}
            onClose={onClose}
            onSyncToggle={onSyncToggle}
            onViewerChange={onViewerChange}
          />
          {file.kind === "image" ? (
            <ImageViewer
              file={file}
              controlsLocked={controlsLocked}
              paneId={pane.id}
              syncDragEnabled={syncDragEnabled}
              syncDragGroupKey={syncDragGroupKey}
              viewer={pane.viewer}
              onSyncDragCommit={onSyncDragCommit}
              onViewerChange={onViewerChange}
            />
          ) : (
            <VideoViewer file={file} viewer={pane.viewer} onViewerChange={onViewerChange} />
          )}
        </>
      ) : (
        <div className="empty-pane">
          <div className="empty-pane-icon">{layout === "tabs" ? <FileImage size={34} /> : <Info size={34} />}</div>
          <span>{pane.id.replace("pane-", "Pane ")}</span>
        </div>
      )}
    </article>
  );
}

function PaneHeader({
  file,
  metadata,
  controlsLocked,
  showSyncToggle,
  syncToggleAvailable,
  syncToggleEnabled,
  viewer,
  onClose,
  onSyncToggle,
  onViewerChange,
}: {
  file: FileEntry;
  metadata?: FileMetadata;
  controlsLocked: boolean;
  showSyncToggle: boolean;
  syncToggleAvailable: boolean;
  syncToggleEnabled: boolean;
  viewer: ViewerState;
  onClose: () => void;
  onSyncToggle: (enabled: boolean) => void;
  onViewerChange: (viewer: Partial<ViewerState>) => void;
}) {
  return (
    <header className="pane-header">
      <div className="file-title">
        {file.kind === "image" ? <FileImage size={16} /> : <FileVideo size={16} />}
        <span title={file.path}>{file.name}</span>
      </div>
      <div className="metadata-line">
        <span>{metadata?.extension?.toUpperCase() ?? file.extension?.toUpperCase() ?? file.kind}</span>
        <span>{formatBytes(metadata?.size ?? file.size)}</span>
        <span>{formatDate(metadata?.modified ?? file.modified)}</span>
        {viewer.naturalWidth && viewer.naturalHeight ? (
          <span>
            {viewer.naturalWidth}x{viewer.naturalHeight}
          </span>
        ) : null}
        {file.kind === "video" && viewer.duration ? <span>{formatDuration(viewer.duration)}</span> : null}
      </div>
      <div className="pane-actions">
        {showSyncToggle ? (
          <button
            className={syncToggleEnabled ? "icon-button sync-button active" : "icon-button sync-button"}
            disabled={!syncToggleAvailable}
            onClick={(event) => {
              event.stopPropagation();
              onSyncToggle(!syncToggleEnabled);
            }}
            title={
              syncToggleAvailable
                ? syncToggleEnabled
                  ? "关闭同步"
                  : "开启同步"
                : "需要另一个像素一致的可见图片 panel"
            }
            aria-label={syncToggleEnabled ? "关闭同步" : "开启同步"}
          >
            {syncToggleEnabled ? <Link2 size={15} /> : <Link2Off size={15} />}
          </button>
        ) : null}
        {file.kind === "image" ? (
          <>
            <button
              className="icon-button"
              disabled={controlsLocked}
              onClick={(event) => {
                event.stopPropagation();
                onViewerChange({ fit: !viewer.fit, offsetX: 0, offsetY: 0, scale: 1 });
              }}
              title={viewer.fit ? "原始尺寸" : "适应窗口"}
              aria-label={viewer.fit ? "原始尺寸" : "适应窗口"}
            >
              <Maximize2 size={15} />
            </button>
            <button
              className="icon-button"
              disabled={controlsLocked}
              onClick={(event) => {
                event.stopPropagation();
                onViewerChange({ fit: false, scale: Math.max(0.2, viewer.scale - 0.2) });
              }}
              title="缩小"
              aria-label="缩小"
            >
              <ZoomOut size={15} />
            </button>
            <button
              className="icon-button"
              disabled={controlsLocked}
              onClick={(event) => {
                event.stopPropagation();
                onViewerChange({ fit: false, scale: Math.min(6, viewer.scale + 0.2) });
              }}
              title="放大"
              aria-label="放大"
            >
              <ZoomIn size={15} />
            </button>
            <button
              className="icon-button"
              disabled={controlsLocked}
              onClick={(event) => {
                event.stopPropagation();
                onViewerChange({ rotation: (viewer.rotation + 90) % 360 });
              }}
              title="旋转"
              aria-label="旋转"
            >
              <RotateCw size={15} />
            </button>
          </>
        ) : (
          <>
            <button
              className="icon-button"
              disabled={controlsLocked}
              onClick={(event) => {
                event.stopPropagation();
                onViewerChange({ muted: !viewer.muted });
              }}
              title={viewer.muted ? "取消静音" : "静音"}
              aria-label={viewer.muted ? "取消静音" : "静音"}
            >
              {viewer.muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
            </button>
            <button
              className={viewer.loop ? "icon-button active" : "icon-button"}
              disabled={controlsLocked}
              onClick={(event) => {
                event.stopPropagation();
                onViewerChange({ loop: !viewer.loop });
              }}
              title="循环"
              aria-label="循环"
            >
              <Repeat size={15} />
            </button>
            <select
              className="rate-select"
              disabled={controlsLocked}
              value={viewer.playbackRate}
              onChange={(event) => onViewerChange({ playbackRate: Number(event.target.value) })}
              onClick={(event) => event.stopPropagation()}
              aria-label="播放速度"
            >
              {[0.5, 1, 1.25, 1.5, 2].map((rate) => (
                <option key={rate} value={rate}>
                  {rate}x
                </option>
              ))}
            </select>
          </>
        )}
        <button
          className="icon-button"
          onClick={(event) => {
            event.stopPropagation();
            onClose();
          }}
          title="关闭"
          aria-label="关闭"
        >
          <X size={15} />
        </button>
      </div>
    </header>
  );
}

function ImageViewer({
  file,
  controlsLocked,
  paneId,
  syncDragEnabled,
  syncDragGroupKey,
  viewer,
  onSyncDragCommit,
  onViewerChange,
}: {
  file: FileEntry;
  controlsLocked: boolean;
  paneId: string;
  syncDragEnabled: boolean;
  syncDragGroupKey?: string;
  viewer: ViewerState;
  onSyncDragCommit: (deltaX: number, deltaY: number) => void;
  onViewerChange: (viewer: Partial<ViewerState>) => void;
}) {
  const imageRef = useRef<HTMLImageElement>(null);
  const dragState = useRef<{
    x: number;
    y: number;
    offsetX: number;
    offsetY: number;
    nextOffsetX: number;
    nextOffsetY: number;
  } | null>(null);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    if (!dragState.current && imageRef.current) {
      imageRef.current.style.transform = imageTransform(viewer);
    }
  }, [viewer]);

  useEffect(() => {
    if (!syncDragEnabled || !syncDragGroupKey) return;

    const onSyncDrag = (event: Event) => {
      const detail = (event as CustomEvent<SyncImageDragDetail>).detail;
      if (
        !detail ||
        detail.sourcePaneId === paneId ||
        detail.groupKey !== syncDragGroupKey ||
        !imageRef.current
      ) {
        return;
      }

      const nextOffsetX = viewer.offsetX + detail.deltaX;
      const nextOffsetY = viewer.offsetY + detail.deltaY;

      imageRef.current.style.transform = imageTransform(viewer, nextOffsetX, nextOffsetY);
      imageRef.current.classList.toggle("dragging", detail.dragging);
    };

    window.addEventListener(syncImageDragEvent, onSyncDrag);
    return () => window.removeEventListener(syncImageDragEvent, onSyncDrag);
  }, [paneId, syncDragEnabled, syncDragGroupKey, viewer]);

  const finishDrag = (event: PointerEvent<HTMLImageElement>) => {
    const drag = dragState.current;
    if (!drag) return;

    const deltaX = drag.nextOffsetX - drag.offsetX;
    const deltaY = drag.nextOffsetY - drag.offsetY;

    dispatchSyncImageDrag(paneId, syncDragGroupKey, deltaX, deltaY, false);
    event.currentTarget.classList.remove("dragging");
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    dragState.current = null;

    if (syncDragEnabled && syncDragGroupKey && !controlsLocked) {
      onSyncDragCommit(deltaX, deltaY);
    } else {
      onViewerChange({
        offsetX: drag.nextOffsetX,
        offsetY: drag.nextOffsetY,
      });
    }
  };

  return (
    <div
      className="media-stage image-stage"
      onWheel={(event) => {
        if (controlsLocked) {
          event.preventDefault();
          return;
        }
        event.preventDefault();
        const delta = event.deltaY > 0 ? -0.12 : 0.12;
        onViewerChange({
          fit: false,
          scale: Math.min(6, Math.max(0.2, viewer.scale + delta)),
        });
      }}
    >
      {loadError ? (
        <div className="unsupported-state">无法预览</div>
      ) : (
        <img
          ref={imageRef}
          src={mediaUrl(file.path)}
          alt={file.name}
          draggable={false}
          onLoad={(event) =>
            onViewerChange({
              naturalWidth: event.currentTarget.naturalWidth,
              naturalHeight: event.currentTarget.naturalHeight,
            })
          }
          onError={() => setLoadError(true)}
          onPointerDown={(event) => {
            if (controlsLocked) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            dragState.current = {
              x: event.clientX,
              y: event.clientY,
              offsetX: viewer.offsetX,
              offsetY: viewer.offsetY,
              nextOffsetX: viewer.offsetX,
              nextOffsetY: viewer.offsetY,
            };
            event.currentTarget.classList.add("dragging");
          }}
          onPointerMove={(event) => {
            const drag = dragState.current;
            if (!drag) return;
            event.preventDefault();

            drag.nextOffsetX = drag.offsetX + event.clientX - drag.x;
            drag.nextOffsetY = drag.offsetY + event.clientY - drag.y;
            event.currentTarget.style.transform = imageTransform(
              viewer,
              drag.nextOffsetX,
              drag.nextOffsetY,
            );
            dispatchSyncImageDrag(
              paneId,
              syncDragGroupKey,
              drag.nextOffsetX - drag.offsetX,
              drag.nextOffsetY - drag.offsetY,
              syncDragEnabled && !controlsLocked,
            );
          }}
          onPointerCancel={finishDrag}
          onPointerUp={finishDrag}
          className={`${viewer.fit ? "preview-image fit" : "preview-image actual"} ${controlsLocked ? "locked" : ""}`}
          style={{
            transform: imageTransform(viewer),
          }}
        />
      )}
    </div>
  );
}

function dispatchSyncImageDrag(
  sourcePaneId: string,
  groupKey: string | undefined,
  deltaX: number,
  deltaY: number,
  dragging: boolean,
) {
  if (!groupKey) return;

  window.dispatchEvent(
    new CustomEvent<SyncImageDragDetail>(syncImageDragEvent, {
      detail: {
        sourcePaneId,
        groupKey,
        deltaX,
        deltaY,
        dragging,
      },
    }),
  );
}

function imageTransform(viewer: ViewerState, offsetX = viewer.offsetX, offsetY = viewer.offsetY) {
  return `translate3d(${offsetX}px, ${offsetY}px, 0) scale(${viewer.fit ? 1 : viewer.scale}) rotate(${viewer.rotation}deg)`;
}

function VideoViewer({
  file,
  viewer,
  onViewerChange,
}: {
  file: FileEntry;
  viewer: ViewerState;
  onViewerChange: (viewer: Partial<ViewerState>) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = viewer.playbackRate;
    }
  }, [viewer.playbackRate]);

  return (
    <div className="media-stage video-stage">
      {loadError ? (
        <div className="unsupported-state">无法预览</div>
      ) : (
        <video
          ref={videoRef}
          src={mediaUrl(file.path)}
          controls
          loop={viewer.loop}
          muted={viewer.muted}
          onLoadedMetadata={(event) =>
            onViewerChange({
              naturalWidth: event.currentTarget.videoWidth,
              naturalHeight: event.currentTarget.videoHeight,
              duration: event.currentTarget.duration,
            })
          }
          onError={() => setLoadError(true)}
        />
      )}
    </div>
  );
}
