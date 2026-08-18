import { vnDateLong, vnWeekday } from "./fmtDate";
import { STAMP_FONT } from "./imageFormat";

export type ThemeId =
  | "record"
  | "clockin"
  | "report"
  | "cleaned"
  | "gps"
  | "minimal";

export interface ThemeDef {
  id: ThemeId;
  label: string;
  accent: string;
}

export const THEMES: ThemeDef[] = [
  { id: "record", label: "Work Record", accent: "#3ddc84" },
  { id: "clockin", label: "Clock In", accent: "#ffd23f" },
  { id: "report", label: "Work Report", accent: "#ff8c3a" },
  { id: "cleaned", label: "Cleaned", accent: "#3fa7ff" },
  { id: "gps", label: "GPS Stamp", accent: "#ffd23f" },
  { id: "minimal", label: "Tối giản (trong suốt)", accent: "#ffd23f" },
];

export interface TimemarkData {
  enabled: boolean;
  theme: ThemeId;
  date: string; // yyyy-mm-dd
  time: string; // HH:MM
  address: string;
  content: string;
  area: string;
  rating: number;
  lat: string;
  long: string;
  x: number | null;
  y: number | null;
  scale: number;
  opacity: number;
}

export interface StampBounds {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function defaultTimemark(): TimemarkData {
  return {
    enabled: true,
    theme: "record",
    date: new Date().toISOString().slice(0, 10),
    time: "10:11",
    address: "Đường N4, Thành phố Hồ Chí Minh, P. Tân Hiệp",
    content: "Site Clearing/Remove",
    area: "CK090+800~955 roadbed",
    rating: 5,
    lat: "38.3081091",
    long: "65.6027372",
    x: null,
    y: null,
    scale: 1,
    opacity: 1,
  };
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function fmtDate(iso: string): string {
  if (!iso) return "";
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
) {
  const words = String(text).split(" ");
  let line = "";
  let cy = y;
  for (let n = 0; n < words.length; n++) {
    const test = line + words[n] + " ";
    if (ctx.measureText(test).width > maxWidth && n > 0) {
      ctx.fillText(line, x, cy);
      line = words[n] + " ";
      cy += lineHeight;
    } else {
      line = test;
    }
  }
  ctx.fillText(line, x, cy);
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string,
) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a1 = (Math.PI / 5) * (2 * i) - Math.PI / 2;
    const a2 = (Math.PI / 5) * (2 * i + 1) - Math.PI / 2;
    ctx.lineTo(cx + r * Math.cos(a1), cy + r * Math.sin(a1));
    ctx.lineTo(cx + r * 0.45 * Math.cos(a2), cy + r * 0.45 * Math.sin(a2));
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Draws the selected timemark stamp at (x,y) top-left. Returns bounding box for hit-testing. */
export function drawStamp(
  ctx: CanvasRenderingContext2D,
  theme: ThemeId,
  data: TimemarkData,
  x: number,
  y: number,
  scale: number,
  opacity: number,
): { w: number; h: number } {
  ctx.save();
  ctx.globalAlpha = opacity;
  const u = 11 * scale;
  ctx.textBaseline = "top";

  const dateStr = fmtDate(data.date);
  const timeStr = data.time || "00:00";

  let w = 0;
  let h = 0;

  if (theme === "record") {
    w = 44 * u;
    h = 15 * u;
    ctx.fillStyle = "rgba(15,20,25,0.88)";
    roundRect(ctx, x, y, w, h, u * 0.6);
    ctx.fill();
    ctx.fillStyle = "#3ddc84";
    ctx.fillRect(x, y, w, u * 2.2);
    ctx.fillStyle = "#0f1419";
    ctx.font = `bold ${u * 1.3}px ${STAMP_FONT}`;
    ctx.fillText("Work Record", x + u, y + u * 0.45);
    ctx.fillStyle = "#9fb0bd";
    ctx.font = `${u * 1.05}px ${STAMP_FONT}`;
    ctx.fillText("Time", x + u, y + u * 3.2);
    ctx.fillText("Address", x + u, y + u * 8.2);
    ctx.fillStyle = "#ffffff";
    ctx.font = `${u * 1.15}px ${STAMP_FONT}`;
    ctx.fillText(`${dateStr} ${timeStr}`, x + u, y + u * 4.6);
    wrapText(ctx, data.address || "—", x + u, y + u * 9.6, w - u * 2, u * 1.35);
  } else if (theme === "clockin") {
    w = 38 * u;
    h = 13 * u;
    ctx.fillStyle = "rgba(10,12,15,0.75)";
    roundRect(ctx, x, y, w, h, u * 0.6);
    ctx.fill();
    ctx.fillStyle = "#ffd23f";
    roundRect(ctx, x + u, y + u, u * 8.5, u * 2.6, u * 0.4);
    ctx.fill();
    ctx.fillStyle = "#111";
    ctx.font = `bold ${u * 1.15}px ${STAMP_FONT}`;
    ctx.fillText("CLOCK IN", x + u * 1.6, y + u * 1.5);
    ctx.fillStyle = "#ffffff";
    ctx.font = `bold ${u * 2.6}px ${STAMP_FONT}`;
    ctx.fillText(timeStr, x + u * 10.2, y + u * 0.7);
    ctx.font = `${u * 1.15}px ${STAMP_FONT}`;
    ctx.fillText(dateStr, x + u, y + u * 5.2);
    ctx.fillStyle = "#ffd23f";
    wrapText(ctx, data.address || "—", x + u, y + u * 7.2, w - u * 2, u * 1.35);
  } else if (theme === "report") {
    w = 46 * u;
    h = 16 * u;
    ctx.fillStyle = "rgba(15,15,15,0.88)";
    roundRect(ctx, x, y, w, h, u * 0.6);
    ctx.fill();
    ctx.fillStyle = "#ff8c3a";
    ctx.fillRect(x, y, w, u * 2.4);
    ctx.fillStyle = "#101010";
    ctx.font = `bold ${u * 1.3}px ${STAMP_FONT}`;
    ctx.fillText("Work Report", x + u, y + u * 0.5);
    const rows: [string, string][] = [
      ["Content", data.content || "—"],
      ["Area", data.area || "—"],
      ["Time", `${dateStr} ${timeStr}`],
    ];
    let ry = y + u * 3.4;
    rows.forEach(([k, v]) => {
      ctx.fillStyle = "#9fb0bd";
      ctx.font = `${u * 1.0}px ${STAMP_FONT}`;
      ctx.fillText(k, x + u, ry);
      ctx.fillStyle = "#ffffff";
      ctx.font = `${u * 1.1}px ${STAMP_FONT}`;
      ctx.fillText(v, x + u * 7, ry);
      ry += u * 3.6;
    });
  } else if (theme === "cleaned") {
    w = 44 * u;
    h = 15 * u;
    ctx.fillStyle = "rgba(12,14,18,0.85)";
    roundRect(ctx, x, y, w, h, u * 0.6);
    ctx.fill();
    ctx.fillStyle = "#3fa7ff";
    roundRect(ctx, x + u, y + u, u * 9, u * 2.4, u * 1.2);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = `bold ${u * 1.15}px ${STAMP_FONT}`;
    ctx.fillText("Cleaned", x + u * 1.7, y + u * 1.45);
    const rating = data.rating ?? 5;
    for (let i = 0; i < 5; i++) {
      drawStar(
        ctx,
        x + u + i * u * 1.5,
        y + u * 4.6,
        u * 0.65,
        i < rating ? "#ffd23f" : "#4a4a4a",
      );
    }
    ctx.fillStyle = "#ff8c3a";
    roundRect(ctx, x + w - u * 12.5, y + u, u * 11, u * 3.6, u * 0.8);
    ctx.fill();
    ctx.fillStyle = "#101010";
    ctx.font = `bold ${u * 2.1}px ${STAMP_FONT}`;
    ctx.fillText(timeStr, x + w - u * 11.4, y + u * 1.35);
    ctx.fillStyle = "#ffffff";
    ctx.font = `${u * 1.1}px ${STAMP_FONT}`;
    ctx.fillText(dateStr, x + u, y + u * 8);
    wrapText(ctx, data.address || "—", x + u, y + u * 9.7, w - u * 2, u * 1.3);
  } else if (theme === "gps") {
    w = 50 * u;
    h = 15 * u;
    const grad = ctx.createLinearGradient(x, y, x, y + h);
    grad.addColorStop(0, "rgba(10,12,16,0.35)");
    grad.addColorStop(1, "rgba(10,12,16,0.9)");
    ctx.fillStyle = grad;
    roundRect(ctx, x, y, w, h, u * 0.6);
    ctx.fill();
    ctx.fillStyle = "#ffd23f";
    ctx.beginPath();
    ctx.arc(x + u * 2.2, y + h - u * 2.4, u * 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#101010";
    ctx.font = `bold ${u * 1.4}px ${STAMP_FONT}`;
    ctx.fillText("⚲", x + u * 1.55, y + h - u * 3.1);
    ctx.fillStyle = "#ffffff";
    ctx.font = `bold ${u * 1.25}px ${STAMP_FONT}`;
    ctx.fillText(data.address || "Address", x + u * 4.2, y + u * 1.2);
    ctx.font = `${u * 1.0}px ${STAMP_FONT}`;
    ctx.fillStyle = "#c9d3da";
    ctx.fillText(
      `Lat ${data.lat || "0.000000"}, Long ${data.long || "0.000000"}`,
      x + u * 4.2,
      y + u * 3.0,
    );
    ctx.fillText(`${dateStr} ${timeStr}`, x + u * 4.2, y + u * 4.8);
    ctx.fillStyle = "#ffd23f";
    ctx.font = `bold ${u * 1.1}px ${STAMP_FONT}`;
    ctx.fillText("SE 125° / 66°F", x + w - u * 13, y + u * 1.2);
  } else if (theme === "minimal") {
    const weekday = vnWeekday(data.date);
    const dateLong = vnDateLong(data.date);

    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.55)";
    ctx.shadowBlur = u * 0.8;
    ctx.shadowOffsetY = u * 0.1;

    // giờ lớn, đậm
    const timeFont = u * 4.2;
    ctx.font = `500 ${timeFont}px ${STAMP_FONT}`;
    ctx.fillStyle = "#ffffff";
    ctx.fillText(timeStr, x, y);
    const timeWidth = ctx.measureText(timeStr).width;
    const timeBlockHeight = timeFont * 0.98;

    // vạch chia vàng cam
    const dividerX = x + timeWidth + u * 0.9;
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#ffb03f";
    ctx.fillRect(
      dividerX,
      y + timeBlockHeight * 0.06,
      u * 0.32,
      timeBlockHeight * 0.88,
    );
    ctx.shadowColor = "rgba(0,0,0,0.55)";
    ctx.shadowBlur = u * 0.8;

    // ngày (trên) + thứ (dưới), bên phải vạch chia
    const rightX = dividerX + u * 1.0;
    ctx.font = `400 ${u * 1.5}px ${STAMP_FONT}`;
    ctx.fillStyle = "#f2f2f2";
    ctx.fillText(dateLong, rightX, y + u * 0.15);

    const dateLongWidth = ctx.measureText(dateLong).width;
    ctx.font = `${u * 1.3}px ${STAMP_FONT}`;
    ctx.fillStyle = "#dcdcdc";
    ctx.globalAlpha = 0.8;
    ctx.fillText(weekday, rightX, y + u * 2.15);

    // địa chỉ — một dòng, căn trái theo giờ, nằm ngay dưới toàn khối
    const addrY = y + timeBlockHeight + u * 0.9;
    ctx.font = `${u * 1.75}px ${STAMP_FONT}`;
    ctx.fillStyle = "#ffffff";
    ctx.globalAlpha = 0.8;
    ctx.fillText(data.address || "—", x, addrY);
    const addrWidth = ctx.measureText(data.address || "—").width;

    ctx.restore();

    w = Math.max(rightX - x + dateLongWidth, x - x + addrWidth) + u * 0.5;
    h = timeBlockHeight + u * 0.9 + u * 2.2;
  }

  ctx.restore();
  return { w, h };
}

/** Draws the resize handle (bottom-right corner dot) and returns its center. */
export function drawResizeHandle(
  ctx: CanvasRenderingContext2D,
  hx: number,
  hy: number,
) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(hx, hy, 9, 0, Math.PI * 2);
  ctx.fillStyle = "#ffd23f";
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#0a0a0a";
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(hx - 3.2, hy + 3.2);
  ctx.lineTo(hx + 3.2, hy - 3.2);
  ctx.moveTo(hx + 1, hy - 3.2);
  ctx.lineTo(hx + 3.2, hy - 3.2);
  ctx.lineTo(hx + 3.2, hy - 1);
  ctx.moveTo(hx - 1, hy + 3.2);
  ctx.lineTo(hx - 3.2, hy + 3.2);
  ctx.lineTo(hx - 3.2, hy + 1);
  ctx.strokeStyle = "#0a0a0a";
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();
}
