export const VN_WEEKDAYS = [
  "Chủ Nhật",
  "Thứ Hai",
  "Thứ Ba",
  "Thứ Tư",
  "Thứ Năm",
  "Thứ Sáu",
  "Thứ Bảy",
];

export function vnWeekday(iso: string): string {
  if (!iso) return "";
  const d = new Date(iso + "T00:00:00");
  return VN_WEEKDAYS[d.getDay()];
}

export function vnDateLong(iso: string): string {
  if (!iso) return "";
  const [y, m, d] = iso.split("-");
  return `${Number(d)} Tháng ${Number(m)}, ${y}`;
}
