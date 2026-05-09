"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { SidebarTrigger } from "@/components/ui/sidebar"
import { BellIcon, BellOffIcon, FileTextIcon } from "lucide-react"

const titles: Record<string, { title: string; description: string }> = {
  "/": {
    title: "Обзор сообщества",
    description: "Заявки, участницы и оплаты в единой панели.",
  },
  "/applications": {
    title: "Заявки",
    description: "Модерация кандидаток и контроль статусов.",
  },
  "/members": {
    title: "Участницы",
    description: "Одобренные участницы сообщества и их данные.",
  },
  "/payments": {
    title: "Платежи",
    description: "Отслеживание подтверждённых и ожидающих оплат.",
  },
}

function useNotifications() {
  const [enabled, setEnabled] = useState(false)
  const prevStats = useRef<{ pending: number; payments: number } | null>(null)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    setEnabled(localStorage.getItem("push_notifications") === "on")
  }, [])

  const poll = useCallback(() => {
    fetch("/api/stats")
      .then((r) => r.json())
      .then((stats) => {
        const prev = prevStats.current
        if (prev) {
          if (stats.pending > prev.pending) {
            new Notification("МОСК", {
              body: `Новая заявка! Ожидают: ${stats.pending}`,
              icon: "/favicon.ico",
            })
          }
          if (stats.payments > prev.payments) {
            new Notification("МОСК", {
              body: `Новый платёж! Всего: ${stats.payments}`,
              icon: "/favicon.ico",
            })
          }
        }
        prevStats.current = { pending: stats.pending, payments: stats.payments }
      })
      .catch(() => {})
  }, [])

  const toggle = useCallback(async () => {
    if (enabled) {
      // Turn off
      setEnabled(false)
      localStorage.setItem("push_notifications", "off")
      if (intervalRef.current) {
        clearInterval(intervalRef.current)
        intervalRef.current = null
      }
      prevStats.current = null
    } else {
      // Turn on — request permission
      if (!("Notification" in window)) {
        alert("Ваш браузер не поддерживает уведомления")
        return
      }
      let permission = Notification.permission
      if (permission === "default") {
        permission = await Notification.requestPermission()
      }
      if (permission !== "granted") {
        alert("Для уведомлений нужно разрешение в настройках браузера")
        return
      }
      setEnabled(true)
      localStorage.setItem("push_notifications", "on")
      poll()
      intervalRef.current = setInterval(poll, 30_000)
    }
  }, [enabled, poll])

  // Start polling on mount if already enabled
  useEffect(() => {
    if (enabled && !intervalRef.current) {
      poll()
      intervalRef.current = setInterval(poll, 30_000)
    }
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current)
        intervalRef.current = null
      }
    }
  }, [enabled, poll])

  return { enabled, toggle }
}

export function SiteHeader() {
  const pathname = usePathname()
  const { enabled, toggle } = useNotifications()
  const current =
    titles[pathname] ??
    (pathname.startsWith("/applications")
      ? titles["/applications"]
      : titles["/"])

  return (
    <header className="sticky top-0 z-20 flex h-(--header-height) shrink-0 items-center gap-2 border-b border-border/70 bg-background/90 backdrop-blur transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-(--header-height)">
      <div className="flex w-full items-center justify-between gap-3 px-4 lg:px-6">
        <div className="flex min-w-0 items-center gap-1 lg:gap-2">
        <SidebarTrigger className="-ml-1" />
        <Separator
          orientation="vertical"
          className="mx-2 h-4 data-vertical:self-auto"
        />
          <div className="min-w-0">
            <h1 className="truncate text-base font-semibold">{current.title}</h1>
            <p className="truncate text-xs text-muted-foreground">{current.description}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="icon-sm"
            onClick={toggle}
            title={enabled ? "Выключить уведомления" : "Включить уведомления"}
            className={enabled ? "text-black border-black/40" : ""}
          >
            {enabled ? <BellIcon /> : <BellOffIcon />}
            <span className="sr-only">Уведомления</span>
          </Button>
          <Button render={<Link href="/applications" />}>
            <FileTextIcon />
            <span>Открыть заявки</span>
          </Button>
        </div>
      </div>
    </header>
  )
}
