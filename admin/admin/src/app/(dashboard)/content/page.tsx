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
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TelegramEditor } from "@/components/telegram-editor";
import { toast } from "sonner";
import {
  Save,
  RotateCcw,
  MessageSquareText,
  Sparkles,
} from "lucide-react";
import { ImagePicker } from "@/components/image-picker";

interface BotTextEntry {
  key: string;
  label: string;
  group: string;
  text: string;
  image_url: string | null;
  updated_at: string;
}

export default function ContentPage() {
  const [texts, setTexts] = useState<BotTextEntry[]>([]);
  const [originals, setOriginals] = useState<Map<string, BotTextEntry>>(new Map());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);

  const fetchTexts = useCallback(() => {
    setLoading(true);
    fetch("/api/bot-texts")
      .then((r) => r.json())
      .then((data: BotTextEntry[]) => {
        setTexts(data);
        setOriginals(new Map(data.map((t) => [t.key, { ...t }])));
        setLoading(false);
      })
      .catch(() => {
        toast.error("Не удалось загрузить тексты");
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    fetchTexts();
  }, [fetchTexts]);

  const updateField = (key: string, field: "text" | "image_url", value: string) => {
    setTexts((prev) =>
      prev.map((t) =>
        t.key === key ? { ...t, [field]: value || (field === "image_url" ? null : "") } : t
      )
    );
  };

  const isModified = (entry: BotTextEntry) => {
    const orig = originals.get(entry.key);
    if (!orig) return false;
    return entry.text !== orig.text || (entry.image_url ?? "") !== (orig.image_url ?? "");
  };

  const handleSave = async (entry: BotTextEntry) => {
    setSaving(entry.key);
    try {
      const res = await fetch("/api/bot-texts", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          key: entry.key,
          text: entry.text,
          image_url: entry.image_url,
        }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success(`«${entry.label}» сохранён`);
        setOriginals((prev) => {
          const next = new Map(prev);
          next.set(entry.key, { ...entry });
          return next;
        });
      } else {
        toast.error(data.error || "Ошибка сохранения");
      }
    } catch {
      toast.error("Ошибка сети");
    } finally {
      setSaving(null);
    }
  };

  const handleReset = (key: string) => {
    const orig = originals.get(key);
    if (orig) {
      setTexts((prev) =>
        prev.map((t) => (t.key === key ? { ...orig } : t))
      );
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

  const groups = [...new Set(texts.map((t) => t.group))];

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight">Контент бота</h1>
        <p className="text-muted-foreground mt-1">
          Редактирование текстов и изображений для каждого экрана бота
        </p>
      </div>

      <Tabs defaultValue={groups[0]}>
        <TabsList className="mb-6 flex-wrap h-auto gap-1 py-1">
          {groups.map((g) => (
            <TabsTrigger key={g} value={g} className="text-xs">
              {g}
            </TabsTrigger>
          ))}
        </TabsList>

        {groups.map((group) => (
          <TabsContent key={group} value={group} className="mt-0">
            <div className="grid gap-6">
              {texts
                .filter((t) => t.group === group)
                .map((entry) => {
                  const modified = isModified(entry);
                  return (
                    <Card
                      key={entry.key}
                      className={`transition-all duration-200 ${
                        modified ? "ring-2 ring-primary/40" : ""
                      }`}
                    >
                      <CardHeader className="pb-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <MessageSquareText className="size-4 text-muted-foreground" />
                            <CardTitle className="text-base">{entry.label}</CardTitle>
                          </div>
                          <div className="flex items-center gap-2">
                            {modified && (
                              <Badge variant="outline" className="text-xs">
                                Изменён
                              </Badge>
                            )}
                            {entry.updated_at && (
                              <span className="text-xs text-muted-foreground">
                                {new Date(entry.updated_at).toLocaleDateString("ru-RU")}
                              </span>
                            )}
                          </div>
                        </div>
                        <CardDescription className="text-xs">
                          Ключ: <code className="text-xs">{entry.key}</code>
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div className="space-y-2">
                          <Label className="text-sm font-medium flex items-center gap-1.5">
                            <Sparkles className="size-3.5" />
                            Текст сообщения
                          </Label>
                          <TelegramEditor
                            value={entry.text}
                            onChange={(v) => updateField(entry.key, "text", v)}
                            rows={Math.min(
                              12,
                              Math.max(3, entry.text.split("\n").length + 1)
                            )}
                          />
                        </div>

                        <ImagePicker
                          value={entry.image_url || null}
                          onChange={(url) => updateField(entry.key, "image_url", url || "")}
                        />

                        <div className="flex justify-end gap-2 pt-2">
                          {modified && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleReset(entry.key)}
                            >
                              <RotateCcw className="size-3.5 mr-1.5" />
                              Отменить
                            </Button>
                          )}
                          <Button
                            size="sm"
                            disabled={!modified || saving === entry.key}
                            onClick={() => handleSave(entry)}
                            className="bg-black text-white hover:bg-neutral-800"
                          >
                            <Save className="size-3.5 mr-1.5" />
                            {saving === entry.key ? "Сохранение..." : "Сохранить"}
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
            </div>
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
