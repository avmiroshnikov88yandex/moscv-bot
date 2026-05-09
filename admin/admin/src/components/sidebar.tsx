"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  LayoutDashboard,
  FileText,
  Users,
  CreditCard,
} from "lucide-react";

const navItems = [
  { href: "/", label: "Дашборд", icon: LayoutDashboard },
  { href: "/applications", label: "Заявки", icon: FileText },
  { href: "/members", label: "Участники", icon: Users },
  { href: "/payments", label: "Платежи", icon: CreditCard },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="w-[272px] border-r border-border/40 bg-white flex flex-col">
      <div className="p-6 pb-5">
        <div className="flex items-center gap-3">
          <img src="/logo.jpg" alt="МОСК" className="h-10 w-10 rounded-2xl object-cover shadow-lg shadow-black/10" />
          <div>
            <h1 className="text-[15px] font-bold tracking-tight">МОСК</h1>
            <p className="text-[11px] text-muted-foreground font-medium">CRM & Управление</p>
          </div>
        </div>
      </div>

      <div className="px-6">
        <Separator className="opacity-40" />
      </div>

      <ScrollArea className="flex-1 pt-5">
        <nav className="px-3 space-y-0.5">
          <p className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/60">
            Навигация
          </p>
          {navItems.map((item) => {
            const isActive =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link key={item.href} href={item.href}>
                <div
                  className={`group flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-medium transition-all duration-200 ${
                    isActive
                      ? "bg-black text-white shadow-md shadow-black/10"
                      : "text-muted-foreground hover:text-foreground hover:bg-accent"
                  }`}
                >
                  <item.icon
                    className={`h-[18px] w-[18px] shrink-0 transition-transform duration-200 ${
                      !isActive ? "group-hover:scale-110" : ""
                    }`}
                  />
                  {item.label}
                </div>
              </Link>
            );
          })}
        </nav>
      </ScrollArea>

      <div className="p-4 pt-0">
        <div className="rounded-2xl bg-neutral-100 border border-neutral-200 p-4">
          <p className="text-[11px] font-semibold text-neutral-600">
            Закрытое сообщество
          </p>
          <p className="text-[11px] text-neutral-500 mt-0.5">
            для женщин Москвы
          </p>
        </div>
      </div>
    </aside>
  );
}
