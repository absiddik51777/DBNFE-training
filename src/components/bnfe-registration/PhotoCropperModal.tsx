import React, { useEffect, useRef, useState } from 'react';
import { RotateCw, ZoomIn, ZoomOut, Check, X, Move } from 'lucide-react';
import { getDataUrlByteSize } from './bnfeTypesAndValidation';

interface PhotoCropperModalProps {
  isOpen: boolean;
  imageSource: string;
  onCancel: () => void;
  onConfirm: (jpegDataUrl: string, sizeBytes: number) => void;
}

const PREVIEW_W = 240;
const PREVIEW_H = 280; // Square-ish passport ratio (~6:7)
const MAX_TARGET_BYTES = 100 * 1024;

export const PhotoCropperModal: React.FC<PhotoCropperModalProps> = ({
  isOpen,
  imageSource,
  onCancel,
  onConfirm,
}) => {
  const [imgEl, setImgEl] = useState<HTMLImageElement | null>(null);
  const [loadError, setLoadError] = useState('');
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [processing, setProcessing] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragStateRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  }>({ active: false, startX: 0, startY: 0, originX: 0, originY: 0 });

  useEffect(() => {
    if (!isOpen || !imageSource) return;
    setLoadError('');
    setZoom(1);
    setRotation(0);
    setOffset({ x: 0, y: 0 });

    const img = new Image();
    if (/^https?:\/\//i.test(imageSource)) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => setImgEl(img);
    img.onerror = () => {
      setImgEl(null);
      setLoadError(
        'ছবিটি লোড বা ক্রপ করা যায়নি (বাহ্যিক লিংকে CORS সীমাবদ্ধতা থাকতে পারে)। অনুগ্রহ করে ডিভাইস থেকে ছবি আপলোড বা ক্যামেরা দিয়ে তুলুন।'
      );
    };
    img.src = imageSource;
  }, [isOpen, imageSource]);

  const drawScene = (
    ctx: CanvasRenderingContext2D,
    targetW: number,
    targetH: number,
    img: HTMLImageElement,
    currentZoom: number,
    currentRotDeg: number,
    currentOffset: { x: number; y: number }
  ) => {
    ctx.clearRect(0, 0, targetW, targetH);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetW, targetH);

    const rotRad = (currentRotDeg * Math.PI) / 180;
    const isSwapped = Math.abs(currentRotDeg) % 180 === 90;
    const naturalW = img.naturalWidth || img.width || 1;
    const naturalH = img.naturalHeight || img.height || 1;
    const effW = isSwapped ? naturalH : naturalW;
    const effH = isSwapped ? naturalW : naturalH;

    // Cover crop base scale
    const baseScale = Math.max(targetW / effW, targetH / effH);
    const scale = baseScale * currentZoom;
    const ratio = targetW / PREVIEW_W;

    ctx.save();
    ctx.translate(
      targetW / 2 + currentOffset.x * ratio,
      targetH / 2 + currentOffset.y * ratio
    );
    ctx.rotate(rotRad);
    ctx.scale(scale, scale);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, -naturalW / 2, -naturalH / 2);
    ctx.restore();
  };

  useEffect(() => {
    if (!isOpen || !imgEl || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;
    drawScene(ctx, PREVIEW_W, PREVIEW_H, imgEl, zoom, rotation, offset);
  }, [isOpen, imgEl, zoom, rotation, offset]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      originX: offset.x,
      originY: offset.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragStateRef.current.active) return;
    setOffset({
      x: dragStateRef.current.originX + (e.clientX - dragStateRef.current.startX),
      y: dragStateRef.current.originY + (e.clientY - dragStateRef.current.startY),
    });
  };

  const handlePointerUp = () => {
    dragStateRef.current.active = false;
  };

  const handleExportCompressedJpeg = () => {
    if (!imgEl) return;
    setProcessing(true);

    try {
      const dimensionSteps = [
        { w: 360, h: 420 },
        { w: 300, h: 350 },
        { w: 240, h: 280 },
      ];
      const qualities = [0.88, 0.8, 0.72, 0.64, 0.56, 0.48, 0.4];

      let bestDataUrl = '';
      let bestBytes = Infinity;

      for (const dim of dimensionSteps) {
        const outCanvas = document.createElement('canvas');
        outCanvas.width = dim.w;
        outCanvas.height = dim.h;
        const ctx = outCanvas.getContext('2d');
        if (!ctx) continue;

        drawScene(ctx, dim.w, dim.h, imgEl, zoom, rotation, offset);

        for (const q of qualities) {
          const dataUrl = outCanvas.toDataURL('image/jpeg', q);
          const byteSize = getDataUrlByteSize(dataUrl);
          if (byteSize < bestBytes) {
            bestDataUrl = dataUrl;
            bestBytes = byteSize;
          }
          if (byteSize > 0 && byteSize <= MAX_TARGET_BYTES) {
            onConfirm(dataUrl, byteSize);
            return;
          }
        }
      }

      if (bestDataUrl && bestBytes <= MAX_TARGET_BYTES) {
        onConfirm(bestDataUrl, bestBytes);
      } else {
        setLoadError('ছবিটি ১০০ KB এর নিচে সংকুচিত করা সম্ভব হয়নি। অন্য একটি ছবি চেষ্টা করুন।');
      }
    } finally {
      setProcessing(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bnfe-cropper-title"
    >
      <div className="w-full max-w-md bg-theme-surface border border-theme-border rounded-2xl p-5 space-y-4 shadow-xl">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 id="bnfe-cropper-title" className="text-base font-bold text-theme-text-primary">
              পাসপোর্ট ছবি ক্রপ ও সংকোচন
            </h3>
            <p className="text-xs text-theme-text-secondary">
              আঙুল বা মাউস দিয়ে ছবি সরান এবং জুম ঠিক করুন (সর্বোচ্চ ১০০ KB JPEG)
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="ক্রপার বন্ধ করুন"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-theme-border text-theme-text-secondary hover:bg-theme-surface-hover focus-visible:outline-2 focus-visible:outline-theme-primary cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {loadError ? (
          <div className="p-4 rounded-xl bg-theme-danger-soft border border-theme-danger-border text-theme-danger text-sm">
            {loadError}
          </div>
        ) : (
          <>
            <div className="flex flex-col items-center space-y-3">
              <div className="relative rounded-xl overflow-hidden border-2 border-theme-primary bg-white touch-none">
                <canvas
                  ref={canvasRef}
                  width={PREVIEW_W}
                  height={PREVIEW_H}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  className="block cursor-grab active:cursor-grabbing"
                />
                <span className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 px-2.5 py-1 rounded-md bg-slate-900/75 text-white text-[11px] flex items-center gap-1 whitespace-nowrap">
                  <Move size={12} />
                  <span>টেনে অবস্থান ঠিক করুন</span>
                </span>
              </div>

              <div className="w-full flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.8, Number((z - 0.15).toFixed(2))))}
                  aria-label="জুম কমান"
                  className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-theme-border bg-theme-surface-subtle text-theme-text-primary hover:bg-theme-surface-hover focus-visible:outline-2 focus-visible:outline-theme-primary cursor-pointer"
                >
                  <ZoomOut size={16} />
                </button>
                <input
                  type="range"
                  min={0.8}
                  max={3}
                  step={0.05}
                  value={zoom}
                  onChange={(e) => setZoom(Number(e.target.value))}
                  aria-label="ছবি জুম স্লাইডার"
                  className="flex-1 accent-theme-primary h-2 cursor-pointer"
                />
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(3, Number((z + 0.15).toFixed(2))))}
                  aria-label="জুম বাড়ান"
                  className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-theme-border bg-theme-surface-subtle text-theme-text-primary hover:bg-theme-surface-hover focus-visible:outline-2 focus-visible:outline-theme-primary cursor-pointer"
                >
                  <ZoomIn size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => setRotation((r) => (r + 90) % 360)}
                  aria-label="৯০ ডিগ্রি ঘোরান"
                  className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-theme-border bg-theme-surface-subtle text-theme-text-primary hover:bg-theme-surface-hover focus-visible:outline-2 focus-visible:outline-theme-primary cursor-pointer"
                  title="৯০° ঘোরান"
                >
                  <RotateCw size={16} />
                </button>
              </div>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={onCancel}
                className="flex-1 min-h-[44px] px-4 py-2 rounded-xl border border-theme-border bg-theme-surface text-theme-text-secondary font-medium text-sm hover:bg-theme-surface-hover focus-visible:outline-2 focus-visible:outline-theme-primary cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="button"
                disabled={!imgEl || processing}
                onClick={handleExportCompressedJpeg}
                className="flex-1 min-h-[44px] px-4 py-2 rounded-xl bg-theme-primary hover:bg-theme-primary-hover text-theme-primary-fg font-semibold text-sm inline-flex items-center justify-center gap-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-theme-primary cursor-pointer disabled:opacity-50"
              >
                <Check size={16} />
                <span>{processing ? 'প্রক্রিয়াকরণ...' : 'ক্রপ ও সংরক্ষণ'}</span>
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
