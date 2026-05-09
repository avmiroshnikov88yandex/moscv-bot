"use client";

import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { CreditCard } from "lucide-react";

interface Payment {
  id: number;
  user_id: number;
  payment_id: string | null;
  amount: string | null;
  currency: string | null;
  status: string | null;
  created_at: string;
  confirmed_at: string | null;
}

const statusLabels: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  pending: { label: "Ожидает", variant: "outline" },
  confirmed: { label: "Подтверждён", variant: "default" },
  canceled: { label: "Отменён", variant: "destructive" },
};

export default function PaymentsPage() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/payments")
      .then((r) => r.json())
      .then((data) => {
        setPayments(data);
        setLoading(false);
      });
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
          <p className="text-sm text-muted-foreground">Загрузка...</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight">Платежи</h1>
        <p className="text-muted-foreground mt-1">
          Всего платежей — {payments.length}
        </p>
      </div>

      {payments.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16">
          <CreditCard className="h-7 w-7 text-black mb-4" />
          <p className="text-muted-foreground">Пока нет платежей</p>
        </div>
      ) : (
        <div className="grid gap-4">
          {payments.map((payment) => (
            <Card key={payment.id} className="transition-all duration-200 hover:shadow-md hover:-translate-y-px">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <CreditCard className="h-5 w-5 text-primary" />
                    <div>
                      <CardTitle className="text-base">
                        {payment.amount} {payment.currency}
                      </CardTitle>
                      <CardDescription>
                        User ID: {payment.user_id} ·{" "}
                        {payment.payment_id || "—"}
                      </CardDescription>
                    </div>
                  </div>
                  <Badge
                    variant={
                      statusLabels[payment.status || "pending"]?.variant ??
                      "outline"
                    }
                  >
                    {statusLabels[payment.status || "pending"]?.label ??
                      payment.status}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                <div className="flex gap-4 text-xs text-muted-foreground">
                  <span>
                    Создан:{" "}
                    {new Date(payment.created_at).toLocaleString("ru-RU")}
                  </span>
                  {payment.confirmed_at && (
                    <span>
                      Подтверждён:{" "}
                      {new Date(payment.confirmed_at).toLocaleString("ru-RU")}
                    </span>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
