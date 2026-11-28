"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { initials, roleHome } from "@/lib/format";
import { Loader } from "./ui";

type NavItem = { href: string; label: string; icon: string };

const NAV: Record<string, NavItem[]> = {
  admin: [
    { href: "/admin", label: "لوحة التحكم", icon: "📊" },
    { href: "/admin/users", label: "المستخدمون", icon: "👥" },
    { href: "/admin/subjects", label: "المواد", icon: "📚" },
    { href: "/admin/settings", label: "إعدادات المدرسة", icon: "🏫" },
    { href: "/timetable", label: "الجدول", icon: "🗓️" },
    { href: "/notifications", label: "الإشعارات", icon: "🔔" },
    { href: "/announcements", label: "الإعلانات", icon: "📢" },
    { href: "/profile", label: "حسابي", icon: "⚙️" },
  ],
  teacher: [
    { href: "/teacher", label: "لوحة التحكم", icon: "📊" },
    { href: "/teacher/assignments", label: "الواجبات", icon: "📝" },
    { href: "/teacher/exams", label: "الامتحانات", icon: "🧪" },
    { href: "/teacher/question-bank", label: "بنك الأسئلة", icon: "🗂️" },
    { href: "/teacher/attendance", label: "الحضور", icon: "✅" },
    { href: "/timetable", label: "الجدول", icon: "🗓️" },
    { href: "/teacher/live", label: "الحصص المباشرة", icon: "🎥" },
    { href: "/notifications", label: "الإشعارات", icon: "🔔" },
    { href: "/announcements", label: "الإعلانات", icon: "📢" },
    { href: "/profile", label: "حسابي", icon: "⚙️" },
  ],
  parent: [
    { href: "/parent", label: "أبنائي", icon: "👨‍👩‍👧" },
    { href: "/timetable", label: "الجدول", icon: "🗓️" },
    { href: "/notifications", label: "الإشعارات", icon: "🔔" },
    { href: "/announcements", label: "الإعلانات", icon: "📢" },
    { href: "/profile", label: "حسابي", icon: "⚙️" },
  ],
  student: [
    { href: "/student", label: "لوحة التحكم", icon: "📊" },
    { href: "/student/assignments", label: "واجباتي", icon: "📝" },
    { href: "/student/exams", label: "الامتحانات", icon: "🧪" },
    { href: "/student/grades", label: "درجاتي", icon: "🏆" },
    { href: "/student/transcript", label: "كشف الدرجات والشهادة", icon: "🖨️" },
    { href: "/student/attendance", label: "حضوري", icon: "✅" },
    { href: "/timetable", label: "الجدول", icon: "🗓️" },
    { href: "/student/live", label: "الحصص المباشرة", icon: "🎥" },
    { href: "/notifications", label: "الإشعارات", icon: "🔔" },
    { href: "/announcements", label: "الإعلانات", icon: "📢" },
    { href: "/profile", label: "حسابي", icon: "⚙️" },
  ],
};

export function Shell({ children }: { children: ReactNode }) {
  const { user, loading, logout } = useAuth();
  const [brand, setBrand] = useState<{ school_name: string; school_tagline: string; logo_url: string; primary_color: string }>({ school_name: "منصة التعليم", school_tagline: "Edu Platform", logo_url: "", primary_color: "" });
  useEffect(() => {
    api<typeof brand>("/settings").then((b) => {
      setBrand(b);
      if (b.primary_color) document.documentElement.style.setProperty("--primary", b.primary_color);
    }).catch(() => {});
  }, []);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  const [unread, setUnread] = useState(0);
  useEffect(() => {
    if (!user) return;
    let alive = true;
    const load = () => api<{ unread: number }>("/notifications").then((r) => alive && setUnread(r.unread)).catch(() => {});
    load();
    const t = setInterval(load, 60000);
    return () => { alive = false; clearInterval(t); };
  }, [user, pathname]);

  if (loading) return <Loader label="بنجهز لوحة التحكم..." />;
  if (!user) return <Loader label="جاري التحويل..." />;

  const group = user.role === "student" ? "student" : user.role === "teacher" ? "teacher" : user.role === "parent" ? "parent" : "admin";
  const items = NAV[group];

  const active = (href: string) => {
    if (href === "/admin" || href === "/teacher" || href === "/student" || href === "/parent") return pathname === href;
    return pathname === href || pathname.startsWith(href + "/");
  };

  const current = [...items].sort((a, b) => b.href.length - a.href.length).find((i) => active(i.href));

  const doLogout = async () => {
    await logout();
    router.replace("/login");
  };

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-logo">{brand.logo_url ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={brand.logo_url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: "inherit" }} /> : "🎓"}</div>
          <div>
            <div className="brand-name">{brand.school_name}</div>
            <div className="brand-sub">{brand.school_tagline}</div>
          </div>
        </div>

        <div className="nav-label">القائمة</div>
        {items.map((item) => (
          <Link key={item.href} href={item.href} className={"nav-item" + (active(item.href) ? " active" : "")}>
            <span className="ico">{item.icon}</span>
            <span>{item.label}</span>
          </Link>
        ))}

        <div className="sidebar-footer">
          <button className="nav-item" onClick={doLogout} type="button">
            <span className="ico">🚪</span>
            <span>تسجيل الخروج</span>
          </button>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <div>
            <h1>{current?.label ?? "لوحة التحكم"}</h1>
            <div className="topbar-sub">{user.role_label}</div>
          </div>
          <Link href="/notifications" className="btn btn-ghost btn-sm" style={{ position: "relative", marginInlineStart: "auto", marginInlineEnd: 12 }} aria-label="الإشعارات">
            🔔{unread > 0 ? <span className="badge badge-danger" style={{ marginInlineStart: 6 }}>{unread}</span> : null}
          </Link>
          <div className="user-chip">
            <div style={{ textAlign: "left" }}>
              <div style={{ fontWeight: 700, fontSize: 14 }}>{user.name}</div>
              <div className="small muted">{user.email}</div>
            </div>
            <div className="avatar">{initials(user.name)}</div>
          </div>
        </header>

        <main className="content">{children}</main>
      </div>
    </div>
  );
}

export function useHome(): string {
  const { user } = useAuth();
  return user ? roleHome(user.role) : "/login";
}
