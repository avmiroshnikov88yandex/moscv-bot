"use client";

import { useRef, useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { ImageIcon, Upload, X, Link2 } from "lucide-react";

interface ImagePickerProps {
  value: string | null;
  onChange: (url: string | null) => void;
  label?: string;
}

export function ImagePicker({ value, onChange, label = "Изображение" }: ImagePickerProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [mode, setMode] = useState<"file" | "url">(value && !value.startsWith("/api/uploads/") && !value.startsWith("/uploads/") ? "url" : "file");
  const [urlInput, setUrlInput] = useState(value && mode === "url" ? value : "");

  const handleFileChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      if (file.size > 10 * 1024 * 1024) {
        toast.error("Файл слишком большой (макс. 10 МБ)");
        return;
      }

      if (!file.type.startsWith("image/")) {
        toast.error("Выберите изображение");
        return;
      }

      setUploading(true);
      try {
        const res = await fetch("/api/uploads", {
          method: "POST",
          headers: { "Content-Type": file.type },
          body: file,
        });
        const data = await res.json();
        if (data.success) {
          const url = data.url || `/api/uploads/${data.filename}`;
          onChange(url);
          toast.success("Изображение загружено");
        } else {
          toast.error(data.error || "Ошибка загрузки");
        }
      } catch {
        toast.error("Ошибка сети");
      } finally {
        setUploading(false);
        if (fileInputRef.current) fileInputRef.current.value = "";
      }
    },
    [onChange]
  );

  const handleUrlApply = useCallback(() => {
    const url = urlInput.trim();
    if (url) {
      onChange(url);
    } else {
      onChange(null);
    }
  }, [urlInput, onChange]);

  const handleClear = useCallback(() => {
    onChange(null);
    setUrlInput("");
  }, [onChange]);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label className="text-sm font-medium flex items-center gap-1.5">
          <ImageIcon className="size-3.5" />
          {label}
        </Label>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant={mode === "file" ? "default" : "ghost"}
            size="sm"
            className={`h-6 text-[10px] px-2 ${mode === "file" ? "bg-primary/10 text-primary hover:bg-primary/20" : ""}`}
            onClick={() => setMode("file")}
          >
            <Upload className="size-3 mr-1" />
            Файл
          </Button>
          <Button
            type="button"
            variant={mode === "url" ? "default" : "ghost"}
            size="sm"
            className={`h-6 text-[10px] px-2 ${mode === "url" ? "bg-primary/10 text-primary hover:bg-primary/20" : ""}`}
            onClick={() => setMode("url")}
          >
            <Link2 className="size-3 mr-1" />
            URL
          </Button>
        </div>
      </div>

      {mode === "file" ? (
        <div className="space-y-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/gif,image/webp"
            onChange={handleFileChange}
            className="hidden"
          />
          <Button
            type="button"
            variant="outline"
            className="w-full h-20 border-dashed text-muted-foreground hover:text-foreground"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
          >
            <div className="flex flex-col items-center gap-1.5">
              <Upload className="size-5" />
              <span className="text-xs">
                {uploading ? "Загрузка..." : "Нажмите для выбора изображения"}
              </span>
            </div>
          </Button>
        </div>
      ) : (
        <div className="flex gap-2">
          <Input
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="https://example.com/image.jpg"
            type="url"
            className="flex-1"
            onKeyDown={(e) => {
              if (e.key === "Enter") { e.preventDefault(); handleUrlApply(); }
            }}
          />
          <Button type="button" variant="outline" size="sm" onClick={handleUrlApply}>
            OK
          </Button>
        </div>
      )}

      {value && (
        <div className="relative mt-2 rounded-lg border overflow-hidden bg-muted/30 group">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={value}
            alt="Превью"
            className="max-h-48 w-auto object-contain mx-auto"
            onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
          />
          <Button
            type="button"
            variant="destructive"
            size="sm"
            className="absolute top-2 right-2 h-7 w-7 p-0 opacity-0 group-hover:opacity-100 transition-opacity"
            onClick={handleClear}
          >
            <X className="size-3.5" />
          </Button>
        </div>
      )}
    </div>
  );
}
