"use client";

import { useRef, useCallback, useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  TooltipProvider,
} from "@/components/ui/tooltip";
import {
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Code,
  Link2,
  Unlink,
} from "lucide-react";

interface TelegramEditorProps {
  value: string;
  onChange: (value: string) => void;
  rows?: number;
}

/* ── Telegram HTML ↔ Editor HTML conversion ────────────────────────── */

/** Convert Telegram HTML (\n for newlines) to browser-editable innerHTML */
function telegramToEditorHtml(telegram: string): string {
  return telegram.replace(/\n/g, "<br>");
}

/** Recursively convert a DOM tree (from contentEditable) to Telegram HTML */
function nodeToTelegram(node: Node): string {
  let result = "";

  for (const child of Array.from(node.childNodes)) {
    if (child.nodeType === Node.TEXT_NODE) {
      result += child.textContent ?? "";
      continue;
    }
    if (child.nodeType !== Node.ELEMENT_NODE) continue;

    const el = child as HTMLElement;
    const tag = el.tagName.toLowerCase();
    const inner = nodeToTelegram(el);

    switch (tag) {
      case "b":
      case "strong":
        result += `<b>${inner}</b>`;
        break;
      case "i":
      case "em":
        result += `<i>${inner}</i>`;
        break;
      case "u":
      case "ins":
        result += `<u>${inner}</u>`;
        break;
      case "s":
      case "del":
      case "strike":
        result += `<s>${inner}</s>`;
        break;
      case "code":
        result += `<code>${inner}</code>`;
        break;
      case "pre":
        result += `<pre>${inner}</pre>`;
        break;
      case "a": {
        const href = el.getAttribute("href") ?? "";
        result += `<a href="${href}">${inner}</a>`;
        break;
      }
      case "br":
        result += "\n";
        break;
      case "div":
      case "p":
        if (result && !result.endsWith("\n")) result += "\n";
        result += inner;
        break;
      default:
        result += inner;
    }
  }
  return result;
}

function editorHtmlToTelegram(html: string): string {
  const doc = new DOMParser().parseFromString(html, "text/html");
  return nodeToTelegram(doc.body);
}

/* ── Helpers ───────────────────────────────────────────────────────── */

/** Check if current caret / selection is inside a given tag */
function isInsideTag(tagName: string, root: HTMLElement): HTMLElement | null {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return null;
  let node: Node | null = sel.anchorNode;
  while (node && node !== root) {
    if (
      node instanceof HTMLElement &&
      node.tagName.toLowerCase() === tagName
    )
      return node;
    node = node.parentNode;
  }
  return null;
}

/** Unwrap an element, keeping its children in place */
function unwrapElement(el: HTMLElement) {
  const parent = el.parentNode;
  if (!parent) return;
  while (el.firstChild) parent.insertBefore(el.firstChild, el);
  parent.removeChild(el);
}

/* ── Component ─────────────────────────────────────────────────────── */

export function TelegramEditor({
  value,
  onChange,
  rows = 6,
}: TelegramEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const lastOutputRef = useRef(value);
  const [linkDialogOpen, setLinkDialogOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const savedRange = useRef<Range | null>(null);

  /* Sync editor innerHTML when value changes externally (reset, load) */
  useEffect(() => {
    if (value === lastOutputRef.current) return;
    lastOutputRef.current = value;
    const editor = editorRef.current;
    if (editor) editor.innerHTML = telegramToEditorHtml(value) || "<br>";
  }, [value]);

  /* Set initial content */
  useEffect(() => {
    const editor = editorRef.current;
    if (editor) editor.innerHTML = telegramToEditorHtml(value) || "<br>";
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const emitChange = useCallback(() => {
    const editor = editorRef.current;
    if (!editor) return;
    const telegram = editorHtmlToTelegram(editor.innerHTML);
    lastOutputRef.current = telegram;
    onChange(telegram);
  }, [onChange]);

  /* ── Formatting commands ──────────────────────────────────────── */

  const execCmd = useCallback(
    (cmd: string) => {
      editorRef.current?.focus();
      document.execCommand(cmd, false);
      emitChange();
    },
    [emitChange],
  );

  const toggleCode = useCallback(() => {
    const editor = editorRef.current;
    if (!editor) return;
    editor.focus();

    const existing = isInsideTag("code", editor);
    if (existing) {
      unwrapElement(existing);
      emitChange();
      return;
    }

    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);

    const wrapper = document.createElement("code");
    if (range.collapsed) {
      wrapper.textContent = "\u200B";
      range.insertNode(wrapper);
      const r = document.createRange();
      r.selectNodeContents(wrapper);
      r.collapse(false);
      sel.removeAllRanges();
      sel.addRange(r);
    } else {
      const fragment = range.extractContents();
      wrapper.appendChild(fragment);
      range.insertNode(wrapper);
      sel.removeAllRanges();
      const r = document.createRange();
      r.selectNodeContents(wrapper);
      sel.addRange(r);
    }
    emitChange();
  }, [emitChange]);

  /* ── Link ──────────────────────────────────────────────────────── */

  const handleLinkClick = useCallback(() => {
    const editor = editorRef.current;
    if (!editor) return;

    const existing = isInsideTag("a", editor);
    if (existing) {
      unwrapElement(existing);
      emitChange();
      return;
    }

    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0) {
      savedRange.current = sel.getRangeAt(0).cloneRange();
    }
    setLinkUrl("");
    setLinkDialogOpen(true);
  }, [emitChange]);

  const insertLink = useCallback(() => {
    const url = linkUrl.trim();
    if (!url) return;
    // Validate URL scheme
    if (!/^https?:\/\//i.test(url)) return;

    const editor = editorRef.current;
    if (!editor) return;

    if (savedRange.current) {
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(savedRange.current);
    }

    document.execCommand("createLink", false, url);
    emitChange();
    setLinkDialogOpen(false);
  }, [linkUrl, emitChange]);

  /* ── Keyboard shortcuts ───────────────────────────────────────── */

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      const key = e.key.toLowerCase();
      const cmds: Record<string, () => void> = {
        b: () => execCmd("bold"),
        i: () => execCmd("italic"),
        u: () => execCmd("underline"),
      };
      if (cmds[key]) {
        e.preventDefault();
        cmds[key]();
      }
    },
    [execCmd],
  );

  /* ── Paste plain text only ────────────────────────────────────── */

  const handlePaste = useCallback(
    (e: React.ClipboardEvent) => {
      e.preventDefault();
      const text = e.clipboardData.getData("text/plain");
      document.execCommand("insertText", false, text);
      emitChange();
    },
    [emitChange],
  );

  const minH = `${rows * 1.5 + 0.75}rem`;

  return (
    <TooltipProvider delay={300}>
      <div className="space-y-0">
        {/* ── Toolbar ─────────────────────────────────────────────── */}
        <div className="flex items-center gap-0.5 rounded-t-md border border-b-0 bg-muted/40 px-1.5 py-1">
          <ToolbarBtn icon={<Bold className="size-3.5" />} label="Жирный" shortcut="Ctrl+B" onClick={() => execCmd("bold")} />
          <ToolbarBtn icon={<Italic className="size-3.5" />} label="Курсив" shortcut="Ctrl+I" onClick={() => execCmd("italic")} />
          <ToolbarBtn icon={<Underline className="size-3.5" />} label="Подчёркнутый" shortcut="Ctrl+U" onClick={() => execCmd("underline")} />
          <ToolbarBtn icon={<Strikethrough className="size-3.5" />} label="Зачёркнутый" onClick={() => execCmd("strikeThrough")} />
          <ToolbarBtn icon={<Code className="size-3.5" />} label="Код" onClick={toggleCode} />

          <div className="mx-1 h-4 w-px bg-border" />

          <ToolbarBtn icon={<Link2 className="size-3.5" />} label="Ссылка" onClick={handleLinkClick} />
          <ToolbarBtn icon={<Unlink className="size-3.5" />} label="Убрать ссылку" onClick={() => { editorRef.current?.focus(); execCmd("unlink"); }} />
        </div>

        {/* ── Link URL input ──────────────────────────────────────── */}
        {linkDialogOpen && (
          <div className="flex items-center gap-2 border border-b-0 bg-muted/20 px-3 py-2">
            <span className="text-xs text-muted-foreground whitespace-nowrap">
              URL:
            </span>
            <Input
              type="url"
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              placeholder="https://..."
              className="h-7 text-xs flex-1"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === "Enter") { e.preventDefault(); insertLink(); }
                if (e.key === "Escape") setLinkDialogOpen(false);
              }}
            />
            <Button type="button" size="sm" className="h-7 text-xs px-3" disabled={!linkUrl.trim()} onClick={insertLink}>
              Вставить
            </Button>
            <Button type="button" variant="ghost" size="sm" className="h-7 text-xs px-2" onClick={() => setLinkDialogOpen(false)}>
              X
            </Button>
          </div>
        )}

        {/* ── Editable area ───────────────────────────────────────── */}
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          onInput={emitChange}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          style={{ minHeight: minH }}
          className="w-full resize-y overflow-auto rounded-b-md border bg-background px-3 py-2 text-sm leading-relaxed focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring empty:before:content-[attr(data-placeholder)] empty:before:text-muted-foreground"
          data-placeholder="Текст сообщения…"
        />

        <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">
          Выделите текст и нажмите кнопку форматирования • Ctrl+B / I / U
        </p>
      </div>
    </TooltipProvider>
  );
}

/* ── Toolbar button sub-component ──────────────────────────────────── */

function ToolbarBtn({
  icon,
  label,
  shortcut,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  shortcut?: string;
  onClick: () => void;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 w-7 p-0"
            onClick={onClick}
          >
            {icon}
          </Button>
        }
      />
      <TooltipContent side="top" className="text-xs">
        {label}
        {shortcut && (
          <span className="ml-1.5 text-muted-foreground">{shortcut}</span>
        )}
      </TooltipContent>
    </Tooltip>
  );
}
