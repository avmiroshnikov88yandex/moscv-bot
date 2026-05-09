"use client";

import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Mail, Phone, User, AtSign, Users, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";

function getInitials(name: string | null): string {
  if (!name) return "?";
  return name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

interface Member {
  id: number;
  user_id: number;
  full_name: string | null;
  phone: string | null;
  email: string | null;
  brand: string | null;
  instagram: string | null;
  about: string | null;
  approved_at: string;
  payment_status: string | null;
  payment_id: string | null;
  paid_at: string | null;
}

export default function MembersPage() {
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  const loadMembers = () => {
    fetch("/api/members")
      .then((r) => r.json())
      .then((data) => {
        setMembers(data);
        setLoading(false);
      });
  };

  useEffect(() => {
    loadMembers();
  }, []);

  const handleDelete = async (id: number, name: string | null) => {
    if (!confirm(`Удалить участницу ${name || "Без имени"}?`)) return;
    const res = await fetch("/api/members", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (res.ok) {
      setMembers((prev) => prev.filter((m) => m.id !== id));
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

  const filteredMembers = search.trim()
    ? members.filter((m) => {
        const q = search.toLowerCase();
        return (
          m.full_name?.toLowerCase().includes(q) ||
          m.email?.toLowerCase().includes(q) ||
          m.phone?.includes(q) ||
          m.brand?.toLowerCase().includes(q) ||
          m.instagram?.toLowerCase().includes(q)
        );
      })
    : members;

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight">Участницы</h1>
        <p className="text-muted-foreground mt-1">
          Одобренные участницы — {members.length}
        </p>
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

      {filteredMembers.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16">
          <Users className="h-7 w-7 text-black mb-4" />
          <p className="text-muted-foreground">Пока нет участниц</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredMembers.map((member) => (
            <Card key={member.id} className="transition-all duration-200 hover:shadow-md hover:-translate-y-px">
              <CardHeader className="pb-3">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full bg-black flex items-center justify-center text-white text-xs font-bold shrink-0 shadow-sm shadow-black/10">
                    {getInitials(member.full_name)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-base truncate">
                        {member.full_name || "Без имени"}
                      </CardTitle>
                      <Badge
                        variant={
                          member.payment_status === "paid"
                            ? "default"
                            : "secondary"
                        }
                      >
                        {member.payment_status === "paid"
                          ? "Оплачено"
                          : "Не оплачено"}
                      </Badge>
                    </div>
                    <CardDescription>
                      Одобрена:{" "}
                      {new Date(member.approved_at).toLocaleDateString("ru-RU")}
                    </CardDescription>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-muted-foreground hover:text-destructive shrink-0"
                    onClick={() => handleDelete(member.id, member.full_name)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-2 text-sm">
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <User className="h-3.5 w-3.5" />
                    <span>{member.brand || "—"}</span>
                  </div>
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Mail className="h-3.5 w-3.5" />
                    <span>{member.email || "—"}</span>
                  </div>
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Phone className="h-3.5 w-3.5" />
                    <span>{member.phone || "—"}</span>
                  </div>
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <AtSign className="h-3.5 w-3.5" />
                    <span>{member.instagram || "—"}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
