"use client";

import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import {
  CheckCircle,
  XCircle,
  Eye,
  Mail,
  Phone,
  User,
  Building2,
  AtSign,
  Calendar,
  Search,
  Trash2,
} from "lucide-react";

interface Application {
  id: number;
  user_id: number;
  username: string | null;
  full_name: string | null;
  phone: string | null;
  email: string | null;
  brand: string | null;
  instagram: string | null;
  about: string | null;
  status: string | null;
  created_at: string;
  reviewed_at: string | null;
}

const statusMap: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  pending: { label: "Ожидает", variant: "outline" },
  approved: { label: "Одобрена", variant: "default" },
  rejected: { label: "Отклонена", variant: "destructive" },
};

export default function ApplicationsPage() {
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Application | null>(null);
  const [acting, setActing] = useState(false);
  const [search, setSearch] = useState("");

  const fetchApplications = () => {
    setLoading(true);
    fetch("/api/applications")
      .then((r) => r.json())
      .then((data) => {
        setApplications(data);
        setLoading(false);
      });
  };

  useEffect(() => {
    fetchApplications();
  }, []);

  const handleAction = async (id: number, action: "approve" | "reject") => {
    setActing(true);
    try {
      const res = await fetch(`/api/applications/${id}/${action}`, {
        method: "POST",
      });
      const data = await res.json();
      if (data.success) {
        toast.success(
          action === "approve" ? "Заявка одобрена!" : "Заявка отклонена"
        );
        setSelected(null);
        fetchApplications();
      } else {
        toast.error(data.error || "Ошибка");
      }
    } catch {
      toast.error("Ошибка сети");
    } finally {
      setActing(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Удалить заявку? Это действие нельзя отменить.")) return;
    setActing(true);
    try {
      const res = await fetch(`/api/applications/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (data.success) {
        toast.success("Заявка удалена");
        setSelected(null);
        fetchApplications();
      } else {
        toast.error(data.error || "Ошибка");
      }
    } catch {
      toast.error("Ошибка сети");
    } finally {
      setActing(false);
    }
  };

  const filterByStatus = (status: string | null) => {
    let list = applications;
    if (status) list = list.filter((a) => a.status === status);
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (a) =>
          a.full_name?.toLowerCase().includes(q) ||
          a.email?.toLowerCase().includes(q) ||
          a.phone?.includes(q) ||
          a.brand?.toLowerCase().includes(q) ||
          a.instagram?.toLowerCase().includes(q) ||
          a.username?.toLowerCase().includes(q)
      );
    }
    return list;
  };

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
        <h1 className="text-2xl font-bold tracking-tight">Заявки</h1>
        <p className="text-muted-foreground mt-1">Управление анкетами кандидатов</p>
      </div>

      <div className="mb-4 relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Поиск по имени, email, телефону, бренду, Instagram..."
          className="pl-9"
        />
      </div>

      <Tabs defaultValue="all">
        <TabsList>
          <TabsTrigger value="all">
            Все ({filterByStatus(null).length})
          </TabsTrigger>
          <TabsTrigger value="pending">
            Ожидают ({filterByStatus("pending").length})
          </TabsTrigger>
          <TabsTrigger value="approved">
            Одобренные ({filterByStatus("approved").length})
          </TabsTrigger>
          <TabsTrigger value="rejected">
            Отклонённые ({filterByStatus("rejected").length})
          </TabsTrigger>
        </TabsList>

        {["all", "pending", "approved", "rejected"].map((tab) => (
          <TabsContent key={tab} value={tab} className="mt-6">
            <div className="grid gap-4">
              {(tab === "all" ? filterByStatus(null) : filterByStatus(tab)).length ===
              0 ? (
                <p className="text-muted-foreground text-center py-12">
                  Нет заявок
                </p>
              ) : (
                (tab === "all" ? filterByStatus(null) : filterByStatus(tab)).map(
                  (app) => (
                    <Card key={app.id} className={`transition-all duration-200 hover:shadow-md hover:-translate-y-px ${app.status === "pending" ? "border-l-4 border-l-primary/60" : ""}`}>
                      <CardHeader className="pb-3">
                        <div className="flex items-center justify-between">
                          <div>
                            <CardTitle className="text-lg">
                              {app.full_name || "Без имени"}
                            </CardTitle>
                            <CardDescription>
                              @{app.username || "—"} · ID: {app.user_id}
                            </CardDescription>
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge
                              variant={
                                statusMap[app.status || "pending"]?.variant ??
                                "outline"
                              }
                            >
                              {statusMap[app.status || "pending"]?.label ??
                                app.status}
                            </Badge>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => setSelected(app)}
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent>
                        <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
                          {app.brand && (
                            <span className="inline-flex items-center gap-1">
                              <Building2 className="h-3.5 w-3.5" />
                              {app.brand}
                            </span>
                          )}
                          {app.email && (
                            <span className="inline-flex items-center gap-1">
                              <Mail className="h-3.5 w-3.5" />
                              {app.email}
                            </span>
                          )}
                          {app.instagram && (
                            <span className="inline-flex items-center gap-1">
                              <AtSign className="h-3.5 w-3.5" />
                              {app.instagram}
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3.5 w-3.5" />
                            {new Date(app.created_at).toLocaleDateString(
                              "ru-RU"
                            )}
                          </span>
                        </div>
                      </CardContent>
                    </Card>
                  )
                )
              )}
            </div>
          </TabsContent>
        ))}
      </Tabs>

      {/* Detail Dialog */}
      <Dialog open={!!selected} onOpenChange={() => setSelected(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Анкета — {selected?.full_name}</DialogTitle>
          </DialogHeader>
          {selected && (
            <div className="space-y-4">
              <div className="grid gap-3">
                <InfoRow
                  icon={<User className="h-4 w-4" />}
                  label="Имя и фамилия"
                  value={selected.full_name}
                />
                <InfoRow
                  icon={<Phone className="h-4 w-4" />}
                  label="Телефон"
                  value={selected.phone}
                />
                <InfoRow
                  icon={<Mail className="h-4 w-4" />}
                  label="Почта"
                  value={selected.email}
                />
                <InfoRow
                  icon={<Building2 className="h-4 w-4" />}
                  label="Бренд / Сфера"
                  value={selected.brand}
                />
                <InfoRow
                  icon={<AtSign className="h-4 w-4" />}
                  label="Instagram"
                  value={selected.instagram}
                />
              </div>
              <Separator />
              <div>
                <p className="text-sm font-medium mb-1">О себе</p>
                <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                  {selected.about || "—"}
                </p>
              </div>
              <Separator />
              <div className="flex items-center justify-between">
                <Badge
                  variant={
                    statusMap[selected.status || "pending"]?.variant ?? "outline"
                  }
                >
                  {statusMap[selected.status || "pending"]?.label ??
                    selected.status}
                </Badge>
                <p className="text-xs text-muted-foreground">
                  Подана:{" "}
                  {new Date(selected.created_at).toLocaleString("ru-RU")}
                </p>
              </div>
              {selected.status === "pending" && (
                <div className="flex gap-3 pt-2">
                  <Button
                    className="flex-1"
                    onClick={() => handleAction(selected.id, "approve")}
                    disabled={acting}
                  >
                    <CheckCircle className="h-4 w-4 mr-2" />
                    Одобрить
                  </Button>
                  <Button
                    variant="destructive"
                    className="flex-1"
                    onClick={() => handleAction(selected.id, "reject")}
                    disabled={acting}
                  >
                    <XCircle className="h-4 w-4 mr-2" />
                    Отклонить
                  </Button>
                </div>
              )}
              <div className="flex justify-end pt-1">
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-destructive hover:text-destructive hover:bg-destructive/10"
                  onClick={() => handleDelete(selected.id)}
                  disabled={acting}
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Удалить заявку
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function InfoRow({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string | null;
}) {
  return (
    <div className="flex items-center gap-3">
      <div className="text-muted-foreground">{icon}</div>
      <div>
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-sm font-medium">{value || "—"}</p>
      </div>
    </div>
  );
}
