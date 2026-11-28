export function fmtDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("ar-EG", { day: "2-digit", month: "short", year: "numeric" });
}

export function fmtDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("ar-EG", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function timeLeft(iso: string | null | undefined): string {
  if (!iso) return "";
  const diff = new Date(iso).getTime() - Date.now();
  if (diff <= 0) return "انتهى الوقت";
  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  const minutes = Math.floor((diff % 3600000) / 60000);
  if (days > 0) return `باقي ${days} يوم و${hours} ساعة`;
  if (hours > 0) return `باقي ${hours} ساعة و${minutes} دقيقة`;
  return `باقي ${minutes} دقيقة`;
}

export function isOverdue(iso: string | null | undefined): boolean {
  if (!iso) return false;
  return new Date(iso).getTime() < Date.now();
}

export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter((w) => w.length > 0 && !w.endsWith("."));
  const parts = (words.length ? words : name.trim().split(/\s+/)).slice(0, 2);
  return parts.map((p) => p[0]).join("");
}

export function roleHome(role: string): string {
  if (role === "student") return "/student";
  if (role === "teacher") return "/teacher";
  if (role === "parent") return "/parent";
  return "/admin";
}

export function clock(seconds: number): string {
  const s = Math.max(0, seconds);
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
}

export function questionTypeLabel(type: string): string {
  if (type === "mcq") return "اختيار من متعدد";
  if (type === "true_false") return "صح / خطأ";
  if (type === "essay") return "مقالي";
  return "إجابة قصيرة";
}
