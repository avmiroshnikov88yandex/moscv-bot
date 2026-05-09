"use client"

import { useEffect, useState } from "react"
import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardAction,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  CreditCardIcon,
  FileTextIcon,
  TrendingDownIcon,
  TrendingUpIcon,
  UsersIcon,
} from "lucide-react"

type Stats = {
  total: number
  pending: number
  approved: number
  rejected: number
  members: number
  payments: number
}

export function SectionCards() {
  const [stats, setStats] = useState<Stats | null>(null)

  useEffect(() => {
    fetch("/api/stats")
      .then((response) => response.json())
      .then(setStats)
  }, [])

  const values = {
    total: stats?.total ?? 0,
    pending: stats?.pending ?? 0,
    members: stats?.members ?? 0,
    payments: stats?.payments ?? 0,
  }

  return (
    <div className="grid grid-cols-1 gap-4 px-4 sm:grid-cols-2 xl:grid-cols-4 lg:px-6 *:data-[slot=card]:bg-linear-to-t *:data-[slot=card]:from-primary/5 *:data-[slot=card]:to-card *:data-[slot=card]:shadow-xs dark:*:data-[slot=card]:bg-card">
      <Card className="@container/card flex min-h-[176px] flex-col justify-between overflow-hidden xl:aspect-square xl:min-h-[0]">
        <CardHeader className="gap-3">
          <CardDescription>Всего заявок</CardDescription>
          <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
            {values.total}
          </CardTitle>
          <CardAction>
            <Badge variant="outline">
              <FileTextIcon />
              CRM
            </Badge>
          </CardAction>
        </CardHeader>
        <CardFooter className="mt-auto flex-col items-start gap-1.5 text-sm">
          <div className="line-clamp-1 flex gap-2 font-medium">
            Новые анкеты воронки{" "}
            <TrendingUpIcon className="size-4" />
          </div>
          <div className="text-muted-foreground">
            Все входящие заявки комьюнити
          </div>
        </CardFooter>
      </Card>
      <Card className="@container/card flex min-h-[176px] flex-col justify-between overflow-hidden xl:aspect-square xl:min-h-[0]">
        <CardHeader className="gap-3">
          <CardDescription>На рассмотрении</CardDescription>
          <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
            {values.pending}
          </CardTitle>
          <CardAction>
            <Badge variant="outline">
              <TrendingDownIcon />
              attention
            </Badge>
          </CardAction>
        </CardHeader>
        <CardFooter className="mt-auto flex-col items-start gap-1.5 text-sm">
          <div className="line-clamp-1 flex gap-2 font-medium">
            Очередь на модерацию{" "}
            <TrendingDownIcon className="size-4" />
          </div>
          <div className="text-muted-foreground">
            Кандидатки ждут решения команды
          </div>
        </CardFooter>
      </Card>
      <Card className="@container/card flex min-h-[176px] flex-col justify-between overflow-hidden xl:aspect-square xl:min-h-[0]">
        <CardHeader className="gap-3">
          <CardDescription>Участницы</CardDescription>
          <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
            {values.members}
          </CardTitle>
          <CardAction>
            <Badge variant="outline">
              <UsersIcon />
              approved
            </Badge>
          </CardAction>
        </CardHeader>
        <CardFooter className="mt-auto flex-col items-start gap-1.5 text-sm">
          <div className="line-clamp-1 flex gap-2 font-medium">
            База одобренных участниц{" "}
            <TrendingUpIcon className="size-4" />
          </div>
          <div className="text-muted-foreground">Текущий пул сообщества</div>
        </CardFooter>
      </Card>
      <Card className="@container/card flex min-h-[176px] flex-col justify-between overflow-hidden xl:aspect-square xl:min-h-[0]">
        <CardHeader className="gap-3">
          <CardDescription>Подтверждённые оплаты</CardDescription>
          <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
            {values.payments}
          </CardTitle>
          <CardAction>
            <Badge variant="outline">
              <CreditCardIcon />
              paid
            </Badge>
          </CardAction>
        </CardHeader>
        <CardFooter className="mt-auto flex-col items-start gap-1.5 text-sm">
          <div className="line-clamp-1 flex gap-2 font-medium">
            Завершённые транзакции{" "}
            <TrendingUpIcon className="size-4" />
          </div>
          <div className="text-muted-foreground">Успешные платежи участниц</div>
        </CardFooter>
      </Card>
    </div>
  )
}

