"use client";

import { useEffect, useState, useCallback } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { TelegramEditor } from "@/components/telegram-editor";
import { ImagePicker } from "@/components/image-picker";
import { toast } from "sonner";
import {
  Plus,
  Send,
  Trash2,
  Pencil,
  CalendarDays,
  Users,
  Eye,
  Banknote,
} from "lucide-react";

interface EventItem {
  id: number;
  title: string;
  description: string;
  image_url: string | null;
  event_date: string | null;
  max_participants: number | null;
  price: number | null;
  channel_message_id: number | null;
  status: string;
  created_at: string;
  published_at: string | null;
}

interface Registration {
  id: number;
  event_id: number;
  user_id: number;
  full_name: string | null;
  registered_at: string;
}

export default function EventsPage() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [regsDialogOpen, setRegsDialogOpen] = useState(false);
  const [regsEvent, setRegsEvent] = useState<EventItem | null>(null);
  const [registrations, setRegistrations] = useState<Registration[]>([]);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState<number | null>(null);

  // Form state
  const [form, setForm] = useState({
    title: "",
    description: "",
    image_url: "",
    event_date: "",
    max_participants: "",
    price: "",
  });

  const fetchEvents = useCallback(() => {
    setLoading(true);
    fetch("/api/events")
      .then((r) => r.json())
      .then((data: EventItem[]) => {
        setEvents(data);
        setLoading(false);
      })
      .catch(() => {
        toast.error("Не удалось загрузить мероприятия");
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  const openCreate = () => {
    setEditingEvent(null);
    setForm({ title: "", description: "", image_url: "", event_date: "", max_participants: "", price: "" });
    setDialogOpen(true);
  };

  const openEdit = (ev: EventItem) => {
    setEditingEvent(ev);
    setForm({
      title: ev.title,
      description: ev.description,
      image_url: ev.image_url ?? "",
      event_date: ev.event_date ?? "",
      max_participants: ev.max_participants ? String(ev.max_participants) : "",
      price: ev.price ? String(ev.price) : "",
    });
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!form.title.trim()) {
      toast.error("Введите название");
      return;
    }

    setSaving(true);
    try {
      const body = {
        title: form.title,
        description: form.description,
        image_url: form.image_url || null,
        event_date: form.event_date || null,
        max_participants: form.max_participants ? Number(form.max_participants) : null,
        price: form.price ? Number(form.price) : null,
      };

      if (editingEvent) {
        const res = await fetch(`/api/events/${editingEvent.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        const data = await res.json();
        if (data.success) {
          toast.success("Мероприятие обновлено");
          setDialogOpen(false);
          fetchEvents();
        } else {
          toast.error(data.error || "Ошибка");
        }
      } else {
        const res = await fetch("/api/events", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        const data = await res.json();
        if (data.success) {
          toast.success("Мероприятие создано");
          setDialogOpen(false);
          fetchEvents();
        } else {
          toast.error(data.error || "Ошибка");
        }
      }
    } catch {
      toast.error("Ошибка сети");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (ev: EventItem) => {
    if (!confirm(`Удалить мероприятие «${ev.title}»?`)) return;

    try {
      const res = await fetch(`/api/events/${ev.id}`, { method: "DELETE" });
      const data = await res.json();
      if (data.success) {
        toast.success("Удалено");
        fetchEvents();
      }
    } catch {
      toast.error("Ошибка");
    }
  };

  const handlePublish = async (ev: EventItem) => {
    if (!confirm(`Опубликовать «${ev.title}» в канал?`)) return;

    setPublishing(ev.id);
    try {
      const res = await fetch(`/api/events/${ev.id}/publish`, { method: "POST" });
      const data = await res.json();
      if (data.success) {
        toast.success("Опубликовано в канал!");
        fetchEvents();
      } else {
        toast.error(data.error || "Ошибка публикации");
      }
    } catch {
      toast.error("Ошибка сети");
    } finally {
      setPublishing(null);
    }
  };

  const openRegs = async (ev: EventItem) => {
    setRegsEvent(ev);
    setRegsDialogOpen(true);
    try {
      const res = await fetch(`/api/events/${ev.id}/registrations`);
      const data = await res.json();
      setRegistrations(data);
    } catch {
      toast.error("Ошибка загрузки записей");
    }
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
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Мероприятия</h1>
          <p className="text-muted-foreground mt-1">
            Создание и публикация мероприятий в закрытый канал
          </p>
        </div>
        <Button
          onClick={openCreate}
          className="bg-black text-white hover:bg-neutral-800"
        >
          <Plus className="size-4 mr-2" />
          Создать
        </Button>
      </div>

      {events.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <CalendarDays className="mx-auto size-12 text-muted-foreground/30 mb-4" />
            <p className="text-muted-foreground">Мероприятий пока нет</p>
            <Button variant="outline" className="mt-4" onClick={openCreate}>
              <Plus className="size-4 mr-2" />
              Создать первое мероприятие
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {events.map((ev) => (
            <Card key={ev.id} className="transition-all duration-200">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CalendarDays className="size-4 text-muted-foreground" />
                    <CardTitle className="text-base">{ev.title}</CardTitle>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={ev.status === "published" ? "default" : "outline"}
                      className={ev.status === "published" ? "bg-emerald-100 text-emerald-700 border-emerald-200" : ""}
                    >
                      {ev.status === "published" ? "Опубликовано" : "Черновик"}
                    </Badge>
                  </div>
                </div>
                {ev.event_date && (
                  <CardDescription className="text-xs">
                    {ev.event_date}
                    {ev.max_participants && ` • Макс. ${ev.max_participants} чел.`}
                    {ev.price && ` • ${ev.price} ₽`}
                  </CardDescription>
                )}
              </CardHeader>
              <CardContent>
                {ev.description && (
                  <p className="text-sm text-muted-foreground mb-4 line-clamp-3 whitespace-pre-line">
                    {ev.description.replace(/<[^>]+>/g, "")}
                  </p>
                )}

                {ev.image_url && (
                  <div className="mb-4 rounded-lg border overflow-hidden bg-muted/30">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={ev.image_url}
                      alt="Обложка"
                      className="max-h-32 w-auto object-contain mx-auto"
                      onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
                    />
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 pt-2">
                  <Button variant="ghost" size="sm" onClick={() => openRegs(ev)}>
                    <Eye className="size-3.5 mr-1.5" />
                    Записи
                  </Button>

                  <div className="flex items-center gap-2">
                    <Button variant="ghost" size="sm" onClick={() => openEdit(ev)}>
                      <Pencil className="size-3.5 mr-1.5" />
                      Изменить
                    </Button>

                    {ev.status === "draft" && (
                      <Button
                        size="sm"
                        disabled={publishing === ev.id}
                        onClick={() => handlePublish(ev)}
                        className="bg-black text-white hover:bg-neutral-800"
                      >
                        <Send className="size-3.5 mr-1.5" />
                        {publishing === ev.id ? "Отправка..." : "Опубликовать"}
                      </Button>
                    )}

                    <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" onClick={() => handleDelete(ev)}>
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Create / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingEvent ? "Редактировать мероприятие" : "Новое мероприятие"}
            </DialogTitle>
            <DialogDescription>
              {editingEvent
                ? "Измените данные мероприятия"
                : "Заполните информацию о мероприятии. После создания его можно опубликовать в канал."}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 mt-2">
            <div className="space-y-2">
              <Label>Название *</Label>
              <Input
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="Бранч в Кофемании"
              />
            </div>

            <div className="space-y-2">
              <Label>Описание</Label>
              <TelegramEditor
                value={form.description}
                onChange={(v) => setForm((f) => ({ ...f, description: v }))}
                rows={5}
              />
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label className="flex items-center gap-1.5">
                  <CalendarDays className="size-3.5" />
                  Дата
                </Label>
                <Input
                  value={form.event_date}
                  onChange={(e) => setForm((f) => ({ ...f, event_date: e.target.value }))}
                  placeholder="25 апреля, 19:00"
                />
              </div>

              <div className="space-y-2">
                <Label className="flex items-center gap-1.5">
                  <Users className="size-3.5" />
                  Макс. участников
                </Label>
                <Input
                  type="number"
                  value={form.max_participants}
                  onChange={(e) => setForm((f) => ({ ...f, max_participants: e.target.value }))}
                  placeholder="Без лимита"
                  min={1}
                />
              </div>

              <div className="space-y-2">
                <Label className="flex items-center gap-1.5">
                  <Banknote className="size-3.5" />
                  Цена (₽)
                </Label>
                <Input
                  type="number"
                  value={form.price}
                  onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
                  placeholder="Бесплатно"
                  min={0}
                />
              </div>
            </div>

            <div className="space-y-2">
              <ImagePicker
                label="Обложка"
                value={form.image_url || null}
                onChange={(url) => setForm((f) => ({ ...f, image_url: url || "" }))}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="ghost" onClick={() => setDialogOpen(false)}>
                Отмена
              </Button>
              <Button
                disabled={saving}
                onClick={handleSave}
                className="bg-black text-white hover:bg-neutral-800"
              >
                {saving
                  ? "Сохранение..."
                  : editingEvent
                    ? "Сохранить"
                    : "Создать"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Registrations Dialog */}
      <Dialog open={regsDialogOpen} onOpenChange={setRegsDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Записи на «{regsEvent?.title}»</DialogTitle>
            <DialogDescription>
              {registrations.length
                ? `Записалось: ${registrations.length}${regsEvent?.max_participants ? ` / ${regsEvent.max_participants}` : ""}`
                : "Пока никто не записался"}
            </DialogDescription>
          </DialogHeader>

          {registrations.length > 0 && (
            <div className="space-y-2 mt-2 max-h-60 overflow-y-auto">
              {registrations.map((reg, i) => (
                <div
                  key={reg.id}
                  className="flex items-center justify-between rounded-md border px-3 py-2 text-sm"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-muted-foreground w-5 text-right">{i + 1}.</span>
                    <span>{reg.full_name || `User ${reg.user_id}`}</span>
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {new Date(reg.registered_at).toLocaleDateString("ru-RU")}
                  </span>
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
