"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  FileText,
  Users,
  CreditCard,
  Clock,
  TrendingUp,
  ArrowRight,
} from "lucide-react";
import Link from "next/link";

interface Stats {
  total: number;
  pending: number;
  approved: number;
  rejected: number;
  members: number;
  payments: number;
}

function getGreeting() {
  const h = new Date().getHours();
  if (h < 6) return "Доброй ночи";
  if (h < 12) return "Доброе утро";
  if (h < 18) return "Добрый день";
  return "Добрый вечер";
}

export default function DashboardPage() {
  const [stats, setStats] = useState<Stats | null>(null);

  useEffect(() => {
    fetch("/api/stats")
      .then((r) => r.json())
      .then(setStats);
  }, []);

  if (!stats) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
          <p className="text-sm text-muted-foreground">Загрузка...</p>
        </div>
      </div>
    );
  }

  const cards = [
    {
      title: "Всего заявок",
      value: stats.total,
      icon: FileText,
      description: "Все полученные анкеты",
      link: "/applications",
    },
    {
      title: "Ожидают",
      value: stats.pending,
      icon: Clock,
      description: "Нужна проверка",
      highlight: stats.pending > 0,
      link: "/applications",
    },
    {
      title: "Участницы",
      value: stats.approved,
      icon: Users,
      description: "Приняты в сообщество",
      link: "/members",
    },
    {
      title: "Оплачено",
      value: stats.payments,
      icon: CreditCard,
      description: "Успешные платежи",
      link: "/payments",
    },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          {getGreeting()}
        </h1>
        <p className="text-muted-foreground mt-1">
          Вот что происходит в вашем сообществе
        </p>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => (
          <Link key={card.title} href={card.link}>
            <Card
              className="group relative overflow-hidden transition-all duration-300 hover:shadow-lg hover:shadow-black/5 hover:-translate-y-0.5 cursor-pointer"
            >
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {card.title}
                </CardTitle>
                <card.icon className="h-5 w-5 text-black" />
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold tracking-tight">
                  {card.value}
                </div>
                <div className="flex items-center justify-between mt-2">
                  <p className="text-xs text-muted-foreground">
                    {card.description}
                  </p>
                  <ArrowRight className="h-3.5 w-3.5 text-muted-foreground/40 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-primary" />
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      {stats.pending > 0 && (
        <Card className="border-dashed border-primary/30 bg-neutral-50">
          <CardContent className="flex items-center gap-4 py-4">
            <TrendingUp className="h-5 w-5 text-black shrink-0" />
            <div className="flex-1">
              <p className="text-sm font-medium">
                {stats.pending}{" "}
                {stats.pending === 1 ? "заявка ждёт" : "заявок ждут"}{" "}
                рассмотрения
              </p>
              <p className="text-xs text-muted-foreground">
                Перейдите в раздел «Заявки» для проверки
              </p>
            </div>
            <Link href="/applications">
              <div className="px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition-opacity">
                Проверить
              </div>
            </Link>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
