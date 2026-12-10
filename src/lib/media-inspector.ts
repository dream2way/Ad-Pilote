export interface InspectedMediaFile {
  filename: string;
  format: "Reel Video" | "Single Image";
  dimensions?: string;
  aspectRatio?: string;
  durationSeconds?: number;
  sizeLabel: string;
  previewUrl: string;
  frames: Array<{ mimeType: string; data: string }>;
  thumbnailBlob: Blob | null;
}

function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function computeAspectRatioLabel(width: number, height: number): string {
  if (!width || !height) return "Unknown";
  const ratio = width / height;
  if (Math.abs(ratio - 9 / 16) < 0.08) return "9:16 (Vertical Reels/Stories)";
  if (Math.abs(ratio - 4 / 5) < 0.08) return "4:5 (Portrait Feed)";
  if (Math.abs(ratio - 1) < 0.08) return "1:1 (Square)";
  if (Math.abs(ratio - 16 / 9) < 0.1) return "16:9 (Landscape)";
  return `${width}:${height}`;
}

function canvasToFrame(
  source: CanvasImageSource,
  srcWidth: number,
  srcHeight: number,
  maxEdge = 480
): Promise<{ frame: { mimeType: string; data: string } | null; blob: Blob | null }> {
  return new Promise((resolve) => {
    try {
      const scale = Math.min(1, maxEdge / Math.max(srcWidth, srcHeight, 1));
      const width = Math.max(1, Math.round(srcWidth * scale));
      const height = Math.max(1, Math.round(srcHeight * scale));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve({ frame: null, blob: null });
        return;
      }
      ctx.drawImage(source, 0, 0, width, height);
      const dataUrl = canvas.toDataURL("image/jpeg", 0.68);
      const base64 = dataUrl.split(",")[1] || "";
      canvas.toBlob(
        (blob) => {
          resolve({
            frame: base64 ? { mimeType: "image/jpeg", data: base64 } : null,
            blob,
          });
        },
        "image/jpeg",
        0.78
      );
    } catch {
      resolve({ frame: null, blob: null });
    }
  });
}

export async function inspectUploadedMediaFile(file: File): Promise<InspectedMediaFile> {
  const previewUrl = URL.createObjectURL(file);
  const sizeLabel = formatFileSize(file.size);
  const isVideo = file.type.startsWith("video/");

  if (!isVideo) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = async () => {
        const w = img.naturalWidth || 0;
        const h = img.naturalHeight || 0;
        const { frame, blob } = await canvasToFrame(img, w, h, 512);
        resolve({
          filename: file.name,
          format: "Single Image",
          dimensions: w && h ? `${w}×${h}` : undefined,
          aspectRatio: computeAspectRatioLabel(w, h),
          sizeLabel,
          previewUrl,
          frames: frame ? [frame] : [],
          thumbnailBlob: blob,
        });
      };
      img.onerror = () => {
        resolve({
          filename: file.name,
          format: "Single Image",
          sizeLabel,
          previewUrl,
          frames: [],
          thumbnailBlob: null,
        });
      };
      img.src = previewUrl;
    });
  }

  return new Promise((resolve) => {
    const video = document.createElement("video");
    video.preload = "metadata";
    video.muted = true;
    video.playsInline = true;

    let settled = false;
    const finishFallback = () => {
      if (settled) return;
      settled = true;
      resolve({
        filename: file.name,
        format: "Reel Video",
        sizeLabel,
        previewUrl,
        frames: [],
        thumbnailBlob: null,
      });
    };

    const timer = window.setTimeout(finishFallback, 4500);

    video.onloadedmetadata = async () => {
      const w = video.videoWidth || 0;
      const h = video.videoHeight || 0;
      const durationSeconds =
        Number.isFinite(video.duration) && video.duration > 0
          ? Math.round(video.duration * 10) / 10
          : undefined;

      const seekAt = (sec: number) =>
        new Promise<{ frame: { mimeType: string; data: string } | null; blob: Blob | null }>(
          (resSeek) => {
            const target = Math.min(Math.max(sec, 0.1), Math.max((video.duration || 1) - 0.1, 0.1));
            const onSeeked = async () => {
              video.removeEventListener("seeked", onSeeked);
              resSeek(await canvasToFrame(video, w, h, 420));
            };
            video.addEventListener("seeked", onSeeked);
            try {
              video.currentTime = target;
            } catch {
              video.removeEventListener("seeked", onSeeked);
              resSeek({ frame: null, blob: null });
            }
          }
        );

      const first = await seekAt(0.5);
      const second = durationSeconds && durationSeconds > 3 ? await seekAt(2.5) : null;
      window.clearTimeout(timer);
      if (settled) return;
      settled = true;

      const frames = [first.frame, second?.frame].filter(
        (f): f is { mimeType: string; data: string } => Boolean(f)
      );

      resolve({
        filename: file.name,
        format: "Reel Video",
        dimensions: w && h ? `${w}×${h}` : undefined,
        aspectRatio: computeAspectRatioLabel(w, h),
        durationSeconds,
        sizeLabel,
        previewUrl,
        frames,
        thumbnailBlob: first.blob,
      });
    };

    video.onerror = () => {
      window.clearTimeout(timer);
      finishFallback();
    };

    video.src = previewUrl;
  });
}
