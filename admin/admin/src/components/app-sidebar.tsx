"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"

import { NavUser } from "@/components/nav-user"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import {
  CalendarDaysIcon,
  CreditCardIcon,
  FileTextIcon,
  LayoutDashboardIcon,
  MessageSquareTextIcon,
  UsersIcon,
} from "lucide-react"

interface Stats {
  pending: number
  payments: number
}

const navItems = [
  { title: "Дашборд", url: "/", icon: <LayoutDashboardIcon />, badgeKey: null },
  { title: "Заявки", url: "/applications", icon: <FileTextIcon />, badgeKey: "pending" as const },
  { title: "Участницы", url: "/members", icon: <UsersIcon />, badgeKey: null },
  { title: "Платежи", url: "/payments", icon: <CreditCardIcon />, badgeKey: "payments" as const },
  { title: "Мероприятия", url: "/events", icon: <CalendarDaysIcon />, badgeKey: null },
  { title: "Контент бота", url: "/content", icon: <MessageSquareTextIcon />, badgeKey: null },
]

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const pathname = usePathname()
  const [stats, setStats] = React.useState<Stats | null>(null)
  const [seenPayments, setSeenPayments] = React.useState(0)

  React.useEffect(() => {
    setSeenPayments(Number(localStorage.getItem("seen_payments") || "0"))
  }, [])

  // Mark payments as seen when visiting /payments
  React.useEffect(() => {
    if (pathname === "/payments" && stats) {
      localStorage.setItem("seen_payments", String(stats.payments))
      setSeenPayments(stats.payments)
    }
  }, [pathname, stats])

  React.useEffect(() => {
    const load = () =>
      fetch("/api/stats")
        .then((r) => r.json())
        .then((d) => setStats({ pending: d.pending, payments: d.payments }))
        .catch(() => {})
    load()
    const id = setInterval(load, 30_000)
    return () => clearInterval(id)
  }, [])

  return (
    <Sidebar collapsible="offcanvas" {...props}>
      <SidebarHeader className="p-3">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              className="data-[slot=sidebar-menu-button]:h-14 data-[slot=sidebar-menu-button]:rounded-xl data-[slot=sidebar-menu-button]:bg-black data-[slot=sidebar-menu-button]:p-3 data-[slot=sidebar-menu-button]:text-white"
              render={<Link href="/" />}
            >
              <img src="/logo.jpg" alt="МОСК" className="size-10 rounded-lg object-cover" />
              <div className="grid flex-1 text-left leading-tight">
                <span className="text-sm font-semibold tracking-[0.02em]">МОСК</span>
                <span className="text-[11px] text-white/80">Закрытое сообщество</span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Управление</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {navItems.map((item) => {
                const isActive = item.url === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.url)
                const badgeCount = item.badgeKey && stats
                  ? item.badgeKey === "payments"
                    ? Math.max(0, stats.payments - seenPayments)
                    : stats[item.badgeKey]
                  : 0

                return (
                  <SidebarMenuItem key={item.url}>
                    <SidebarMenuButton
                      isActive={isActive}
                      tooltip={item.title}
                      className={isActive ? "bg-neutral-100 text-black" : ""}
                      render={<Link href={item.url} />}
                    >
                      {item.icon}
                      <span>{item.title}</span>
                    </SidebarMenuButton>
                    {badgeCount > 0 && (
                      <SidebarMenuBadge className="bg-black text-white rounded-full">
                        {badgeCount}
                      </SidebarMenuBadge>
                    )}
                  </SidebarMenuItem>
                )
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <NavUser
          user={{
            name: "Администратор",
            email: process.env.NEXT_PUBLIC_ADMIN_USERNAME || "admin",
            avatar: "/favicon.ico",
          }}
        />
      </SidebarFooter>
    </Sidebar>
  )
}
