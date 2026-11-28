"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useAuth } from "@/lib/auth";
import { initials, roleHome } from "@/lib/format";
import { Loader } from "./ui";

type NavItem = { href: string; label: string; icon: string };

const NAV: Record<string, NavItem[]> = {
  admin: [
    { href: "/admin", label: "لوحة التحكم", icon: "📊" },
    { href: "/admin/users", label: "المستخدمون", icon: "👥" },
    { href: "/admin/subjects", label: "المواد", icon: "📚" },
    { href: "/announcements", label: "الإعلانات", icon: "📢" },
    { href: "/profile", label: "حسابي", icon: "⚙️" },
  ],
  teacher: [
    { href: "/teacher", label: "لوحة التحكم", icon: "📊" },
    { href: "/teacher/assignments", label: "الواجبات", icon: "📝" },
    { href: "/teacher/exams", label: "الامتحانات", icon: "🧪" },
    { href: "/teacher/live", label: "الحصص المباشرة", icon: "🎥" },
    { href: "/announcements", label: "الإعلانات", icon: "📢" },
    { href: "/profile", label: "حسابي", icon: "⚙️" },
  ],
  student: [
    { href: "/student", label: "لوحة التحكم", icon: "📊" },
    { href: "/student/assignments", label: "واجباتي", icon: "📝" },
    { href: "/student/exams", label: "الامتحانات", icon: "🧪" },
    { href: "/student/grades", label: "درجاتي", icon: "🏆" },
    { href: "/student/live", label: "الحصص المباشرة", icon: "🎥" },
    { href: "/announcements", label: "الإعلانات", icon: "📢" },
    { href: "/profile", label: "حسابي", icon: "⚙️" },
  ],
};

export function Shell({ children }: { children: ReactNode }) {
  const { user, loading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  if (loading) return <Loader label="بنجهز لوحة التحكم..." />;
  if (!user) return <Loader label="جاري التحويل..." />;

  const group = user.role === "student" ? "student" : user.role === "teacher" ? "teacher" : "admin";
  const items = NAV[group];

  const active = (href: string) => {
    if (href === "/admin" || href === "/teacher" || href === "/student") return pathname === href;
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
          <div className="brand-logo">🎓</div>
          <div>
            <div className="brand-name">منصة التعليم</div>
            <div className="brand-sub">Edu Platform</div>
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
