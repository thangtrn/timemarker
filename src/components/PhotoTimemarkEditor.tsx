import { useCallback, useEffect, useRef, useState } from "react";
import {
  Upload,
  Download,
  RotateCw,
  FlipHorizontal,
  FlipVertical,
  SlidersHorizontal,
  Palette,
  MapPin,
  RefreshCw,
  Sparkles,
  Image as ImageIcon,
  Move,
  Check,
} from "lucide-react";
import {
  THEMES,
  defaultTimemark,
  drawStamp,
  drawResizeHandle,
} from "../lib/stamps";
import type { TimemarkData, StampBounds, ThemeId } from "../lib/stamps";
import {
  resolveSourceImageInfo,
  extensionForMime,
  downloadCanvasAs,
} from "../lib/imageFormat";
import type { ExportMime } from "../lib/imageFormat";

type DragState =
  | { mode: "move"; offX: number; offY: number }
  | {
      mode: "resize";
      anchorX: number;
      anchorY: number;
      startDist: number;
      startScale: number;
    };

const PRESET_FILTERS: Record<string, string> = {
  none: "",
  grayscale: "grayscale(100%)",
  sepia: "sepia(85%)",
  invert: "invert(100%)",
  vintage: "sepia(45%) contrast(110%) saturate(120%)",
  cool: "hue-rotate(180deg) saturate(120%)",
};

export default function PhotoTimemarkEditor() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const stampBoundsRef = useRef<StampBounds | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [hasImage, setHasImage] = useState(false);
  const [baseSize, setBaseSize] = useState({ w: 0, h: 0 });
  const [rotation, setRotation] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);

  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [saturation, setSaturation] = useState(100);
  const [preset, setPreset] = useState("none");

  const [tab, setTab] = useState<"adjust" | "timemark">("adjust");

  const [tm, setTm] = useState<TimemarkData>(defaultTimemark());

  // Tracks the uploaded file's format so the download matches it exactly.
  const [sourceInfo, setSourceInfo] = useState<{
    baseName: string;
    mime: ExportMime;
    fellBack: boolean;
  } | null>(null);

  const canvasSize = (() => {
    if (rotation % 180 === 90) return { w: baseSize.h, h: baseSize.w };
    return { w: baseSize.w, h: baseSize.h };
  })();

  const filterString = `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%) ${PRESET_FILTERS[preset]}`;

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const img = imgRef.current;
    if (!canvas || !img || !hasImage) return;
    const { w: cw, h: ch } = canvasSize;
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, cw, ch);

    // JPEG has no alpha channel — paint a white backdrop so no black gaps appear on export.
    if (sourceInfo?.mime === "image/jpeg") {
      ctx.save();
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, cw, ch);
      ctx.restore();
    }

    ctx.save();
    ctx.translate(cw / 2, ch / 2);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
    ctx.filter = filterString;
    ctx.drawImage(
      img,
      -baseSize.w / 2,
      -baseSize.h / 2,
      baseSize.w,
      baseSize.h,
    );
    ctx.restore();

    if (tm.enabled) {
      let px = tm.x,
        py = tm.y;
      if (px == null || py == null) {
        px = 24;
        py = ch - 24 - 150 * tm.scale;
      }
      const { w, h } = drawStamp(
        ctx,
        tm.theme,
        tm,
        px,
        py,
        tm.scale,
        tm.opacity,
      );
      stampBoundsRef.current = { x: px, y: py, w, h };
      drawResizeHandle(ctx, px + w, py + h);
    } else {
      stampBoundsRef.current = null;
    }
  }, [
    hasImage,
    canvasSize,
    rotation,
    flipH,
    flipV,
    filterString,
    tm,
    baseSize,
    sourceInfo,
  ]);

  useEffect(() => {
    draw();
  }, [draw]);

  const handleFile = (file: File | null | undefined) => {
    if (!file) return;
    const info = resolveSourceImageInfo(file);
    setSourceInfo(info);

    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 2200;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        imgRef.current = img;
        setBaseSize({ w, h });
        setRotation(0);
        setFlipH(false);
        setFlipV(false);
        setBrightness(100);
        setContrast(100);
        setSaturation(100);
        setPreset("none");
        setTm((t) => ({ ...t, x: null, y: null }));
        setHasImage(true);
      };
      img.src = e.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const toCanvasCoords = (e: React.MouseEvent | React.TouchEvent) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const point = "touches" in e ? e.touches[0] : e;
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (point.clientX - rect.left) * scaleX,
      y: (point.clientY - rect.top) * scaleY,
    };
  };

  const onPointerDown = (e: React.MouseEvent | React.TouchEvent) => {
    if (!tm.enabled || !stampBoundsRef.current) return;
    const { x, y } = toCanvasCoords(e);
    const b = stampBoundsRef.current;
    const hx = b.x + b.w,
      hy = b.y + b.h;
    const handleR = 18;
    if (Math.hypot(x - hx, y - hy) <= handleR) {
      const startDist = Math.max(1, Math.hypot(hx - b.x, hy - b.y));
      dragRef.current = {
        mode: "resize",
        anchorX: b.x,
        anchorY: b.y,
        startDist,
        startScale: tm.scale,
      };
      return;
    }
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      dragRef.current = { mode: "move", offX: x - b.x, offY: y - b.y };
    }
  };

  const onPointerMove = (e: React.MouseEvent | React.TouchEvent) => {
    if (!dragRef.current) return;
    const { x, y } = toCanvasCoords(e);
    const { w: cw, h: ch } = canvasSize;

    if (dragRef.current.mode === "resize") {
      const { anchorX, anchorY, startDist, startScale } = dragRef.current;
      const dist = Math.hypot(x - anchorX, y - anchorY);
      const newScale = Math.max(
        0.4,
        Math.min(3, startScale * (dist / startDist)),
      );
      setTm((t) => ({ ...t, scale: newScale }));
      return;
    }

    const b = stampBoundsRef.current;
    if (!b) return;
    let nx = x - dragRef.current.offX;
    let ny = y - dragRef.current.offY;
    nx = Math.max(0, Math.min(cw - b.w, nx));
    ny = Math.max(0, Math.min(ch - b.h, ny));
    setTm((t) => ({ ...t, x: nx, y: ny }));
  };

  const onPointerUp = () => {
    dragRef.current = null;
  };

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas || !sourceInfo) return;
    const ext = extensionForMime(sourceInfo.mime);
    downloadCanvasAs(
      canvas,
      sourceInfo.mime,
      `${sourceInfo.baseName}-timemark.${ext}`,
    );
  };

  const resetAdjust = () => {
    setBrightness(100);
    setContrast(100);
    setSaturation(100);
    setPreset("none");
    setRotation(0);
    setFlipH(false);
    setFlipV(false);
  };

  return (
    <div className="min-h-screen w-full bg-neutral-950 text-neutral-100 flex flex-col">
      <div className="flex items-center justify-between px-4 py-3 border-b border-neutral-800 bg-neutral-900">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-md bg-amber-400 flex items-center justify-center">
            <Sparkles size={16} className="text-neutral-900" />
          </div>
          <span className="font-bold tracking-tight text-sm sm:text-base">
            Timemark Editor
          </span>
        </div>
        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 text-xs sm:text-sm px-3 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 transition-colors"
          >
            <Upload size={14} /> Chọn ảnh
          </button>
          <button
            onClick={handleDownload}
            disabled={!hasImage}
            className="flex items-center gap-1.5 text-xs sm:text-sm px-3 py-1.5 rounded-lg bg-amber-400 text-neutral-900 font-semibold hover:bg-amber-300 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <Download size={14} /> Tải xuống{" "}
            {sourceInfo ? `.${extensionForMime(sourceInfo.mime)}` : ""}
          </button>
        </div>
      </div>

      {sourceInfo?.fellBack && hasImage && (
        <div className="px-4 py-2 text-xs bg-amber-400/10 text-amber-300 border-b border-amber-400/20">
          Định dạng ảnh gốc không thể xuất lại nguyên bản trên trình duyệt — ảnh
          sẽ được tải xuống dưới dạng PNG (không mất chất lượng).
        </div>
      )}

      <div className="flex flex-1 flex-col lg:flex-row overflow-hidden">
        <div className="flex-1 flex items-center justify-center p-4 sm:p-8 bg-[radial-gradient(circle_at_center,#171717_0%,#0a0a0a_100%)] min-h-[360px]">
          {!hasImage ? (
            <button
              onClick={() => fileInputRef.current?.click()}
              className="flex flex-col items-center gap-3 border-2 border-dashed border-neutral-700 rounded-2xl px-10 py-16 hover:border-amber-400/60 transition-colors"
            >
              <div className="w-14 h-14 rounded-full bg-neutral-800 flex items-center justify-center">
                <ImageIcon size={26} className="text-neutral-500" />
              </div>
              <div className="text-sm text-neutral-400">
                Kéo & thả ảnh vào đây, hoặc
              </div>
              <div className="text-amber-400 font-semibold text-sm">
                Chọn ảnh từ máy
              </div>
            </button>
          ) : (
            <canvas
              ref={canvasRef}
              className="max-w-full max-h-[70vh] rounded-lg shadow-2xl shadow-black/60 touch-none"
              style={{ cursor: tm.enabled ? "grab" : "default" }}
              onMouseDown={onPointerDown}
              onMouseMove={onPointerMove}
              onMouseUp={onPointerUp}
              onMouseLeave={onPointerUp}
              onTouchStart={onPointerDown}
              onTouchMove={onPointerMove}
              onTouchEnd={onPointerUp}
            />
          )}
        </div>

        <div className="w-full lg:w-[340px] border-t lg:border-t-0 lg:border-l border-neutral-800 bg-neutral-900 flex flex-col">
          <div className="flex border-b border-neutral-800">
            <button
              onClick={() => setTab("adjust")}
              className={`flex-1 flex items-center justify-center gap-1.5 text-xs sm:text-sm py-3 font-medium transition-colors ${tab === "adjust" ? "text-amber-400 border-b-2 border-amber-400" : "text-neutral-400"}`}
            >
              <SlidersHorizontal size={14} /> Chỉnh sửa
            </button>
            <button
              onClick={() => setTab("timemark")}
              className={`flex-1 flex items-center justify-center gap-1.5 text-xs sm:text-sm py-3 font-medium transition-colors ${tab === "timemark" ? "text-amber-400 border-b-2 border-amber-400" : "text-neutral-400"}`}
            >
              <MapPin size={14} /> Timemark
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-6">
            {tab === "adjust" && (
              <>
                <Slider
                  label="Độ sáng"
                  value={brightness}
                  min={40}
                  max={160}
                  onChange={setBrightness}
                />
                <Slider
                  label="Độ tương phản"
                  value={contrast}
                  min={40}
                  max={160}
                  onChange={setContrast}
                />
                <Slider
                  label="Độ bão hòa"
                  value={saturation}
                  min={0}
                  max={200}
                  onChange={setSaturation}
                />

                <div>
                  <div className="text-xs font-semibold text-neutral-400 mb-2 flex items-center gap-1.5">
                    <Palette size={13} /> Bộ lọc
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      ["none", "Gốc"],
                      ["grayscale", "Đen trắng"],
                      ["sepia", "Sepia"],
                      ["invert", "Đảo màu"],
                      ["vintage", "Cổ điển"],
                      ["cool", "Lạnh"],
                    ].map(([id, label]) => (
                      <button
                        key={id}
                        onClick={() => setPreset(id)}
                        className={`text-[11px] py-2 rounded-lg border transition-colors ${preset === id ? "border-amber-400 text-amber-400 bg-amber-400/10" : "border-neutral-700 text-neutral-300 hover:bg-neutral-800"}`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-xs font-semibold text-neutral-400 mb-2">
                    Xoay & lật
                  </div>
                  <div className="flex gap-2">
                    <IconBtn
                      onClick={() => setRotation((r) => (r + 90) % 360)}
                      icon={<RotateCw size={15} />}
                      label="Xoay"
                    />
                    <IconBtn
                      onClick={() => setFlipH((f) => !f)}
                      icon={<FlipHorizontal size={15} />}
                      label="Lật ngang"
                      active={flipH}
                    />
                    <IconBtn
                      onClick={() => setFlipV((f) => !f)}
                      icon={<FlipVertical size={15} />}
                      label="Lật dọc"
                      active={flipV}
                    />
                  </div>
                </div>

                <button
                  onClick={resetAdjust}
                  className="w-full flex items-center justify-center gap-1.5 text-xs py-2.5 rounded-lg border border-neutral-700 text-neutral-300 hover:bg-neutral-800 transition-colors"
                >
                  <RefreshCw size={13} /> Đặt lại chỉnh sửa
                </button>
              </>
            )}

            {tab === "timemark" && (
              <>
                <label className="flex items-center justify-between text-sm">
                  <span className="font-medium">Hiển thị Timemark</span>
                  <input
                    type="checkbox"
                    checked={tm.enabled}
                    onChange={(e) =>
                      setTm((t) => ({ ...t, enabled: e.target.checked }))
                    }
                    className="w-4 h-4 accent-amber-400"
                  />
                </label>

                <div>
                  <div className="text-xs font-semibold text-neutral-400 mb-2">
                    Chọn theme
                  </div>
                  <div className="grid grid-cols-1 gap-2">
                    {THEMES.map((th) => (
                      <button
                        key={th.id}
                        onClick={() =>
                          setTm((t) => ({
                            ...t,
                            theme: th.id as ThemeId,
                            x: null,
                            y: null,
                          }))
                        }
                        className={`flex items-center gap-2.5 px-3 py-2 rounded-lg border text-left transition-colors ${tm.theme === th.id ? "border-amber-400 bg-amber-400/10" : "border-neutral-700 hover:bg-neutral-800"}`}
                      >
                        <span
                          className="w-3 h-3 rounded-full flex-shrink-0"
                          style={{ background: th.accent }}
                        />
                        <span className="text-sm flex-1">{th.label}</span>
                        {tm.theme === th.id && (
                          <Check size={14} className="text-amber-400" />
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <Field label="Ngày">
                    <input
                      type="date"
                      value={tm.date}
                      onChange={(e) =>
                        setTm((t) => ({ ...t, date: e.target.value }))
                      }
                      className={inputCls}
                    />
                  </Field>
                  <Field label="Giờ">
                    <input
                      type="time"
                      value={tm.time}
                      onChange={(e) =>
                        setTm((t) => ({ ...t, time: e.target.value }))
                      }
                      className={inputCls}
                    />
                  </Field>
                </div>

                <Field label="Địa chỉ">
                  <input
                    type="text"
                    value={tm.address}
                    onChange={(e) =>
                      setTm((t) => ({ ...t, address: e.target.value }))
                    }
                    className={inputCls}
                  />
                </Field>

                {tm.theme === "report" && (
                  <>
                    <Field label="Nội dung">
                      <input
                        type="text"
                        value={tm.content}
                        onChange={(e) =>
                          setTm((t) => ({ ...t, content: e.target.value }))
                        }
                        className={inputCls}
                      />
                    </Field>
                    <Field label="Khu vực">
                      <input
                        type="text"
                        value={tm.area}
                        onChange={(e) =>
                          setTm((t) => ({ ...t, area: e.target.value }))
                        }
                        className={inputCls}
                      />
                    </Field>
                  </>
                )}

                {tm.theme === "cleaned" && (
                  <Field label="Đánh giá (số sao)">
                    <input
                      type="range"
                      min={0}
                      max={5}
                      value={tm.rating}
                      onChange={(e) =>
                        setTm((t) => ({ ...t, rating: Number(e.target.value) }))
                      }
                      className="w-full accent-amber-400"
                    />
                  </Field>
                )}

                {tm.theme === "gps" && (
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Latitude">
                      <input
                        type="text"
                        value={tm.lat}
                        onChange={(e) =>
                          setTm((t) => ({ ...t, lat: e.target.value }))
                        }
                        className={inputCls}
                      />
                    </Field>
                    <Field label="Longitude">
                      <input
                        type="text"
                        value={tm.long}
                        onChange={(e) =>
                          setTm((t) => ({ ...t, long: e.target.value }))
                        }
                        className={inputCls}
                      />
                    </Field>
                  </div>
                )}

                <Slider
                  label="Kích thước"
                  value={Math.round(tm.scale * 100)}
                  min={40}
                  max={300}
                  onChange={(v) => setTm((t) => ({ ...t, scale: v / 100 }))}
                />
                <Slider
                  label="Độ mờ"
                  value={Math.round(tm.opacity * 100)}
                  min={20}
                  max={100}
                  onChange={(v) => setTm((t) => ({ ...t, opacity: v / 100 }))}
                />

                <div className="flex items-center gap-1.5 text-[11px] text-neutral-500 bg-neutral-800/60 rounded-lg px-3 py-2">
                  <Move size={13} className="flex-shrink-0" />
                  Kéo trên tem để đổi vị trí • kéo chấm vàng ở góc để đổi kích
                  thước
                </div>

                <button
                  onClick={() => setTm((t) => ({ ...t, x: null, y: null }))}
                  className="w-full flex items-center justify-center gap-1.5 text-xs py-2.5 rounded-lg border border-neutral-700 text-neutral-300 hover:bg-neutral-800 transition-colors"
                >
                  <RefreshCw size={13} /> Đặt lại vị trí
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

const inputCls =
  "w-full bg-neutral-800 border border-neutral-700 rounded-lg px-2.5 py-1.5 text-sm outline-none focus:border-amber-400";

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="text-[11px] text-neutral-400 mb-1">{label}</div>
      {children}
    </div>
  );
}

function Slider({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
}) {
  return (
    <div>
      <div className="flex items-center justify-between text-xs mb-1.5">
        <span className="text-neutral-400">{label}</span>
        <span className="text-neutral-300 font-medium">{value}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-amber-400"
      />
    </div>
  );
}

function IconBtn({
  onClick,
  icon,
  label,
  active,
}: {
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  active?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      title={label}
      className={`flex-1 flex flex-col items-center gap-1 py-2 rounded-lg border text-[10px] transition-colors ${active ? "border-amber-400 text-amber-400 bg-amber-400/10" : "border-neutral-700 text-neutral-300 hover:bg-neutral-800"}`}
    >
      {icon}
      {label}
    </button>
  );
}
