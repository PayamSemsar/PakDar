"use client";

import { useMemo, useState } from "react";
import { PackagePlus, PackageMinus, Pencil, Trash2, Pill, AlertTriangle } from "lucide-react";
import { useData } from "@/lib/store";
import type { Drug, StockMove } from "@/lib/types";
import { Badge, Button, Card, EmptyState, Field, Input, Modal, PageHeader, SearchInput, Select, StatCard, Table, TD, TH } from "@/components/ui";
import { faDigits, faNum, fmtDate, isoToday } from "@/lib/date";
import { drugLinks } from "@/lib/helpers";
import { uid } from "@/lib/id";

const blank = (): Drug => ({ id: uid("dg"), name: "", form: "قرص", unit: "عدد", price: 0, stock: 0, minStock: 20 });

export default function PharmacyPage() {
  const { db, add, patch, remove } = useData();
  const [q, setQ] = useState("");
  const [form, setForm] = useState<Drug | null>(null);
  const [move, setMove] = useState<{ drugId: string; type: "ورود" | "خروج"; qty: number; note: string } | null>(null);
  const [error, setError] = useState("");

  const filtered = useMemo(
    () => (q.trim() ? db.drugs.filter((d) => (d.name + d.form).includes(q.trim())) : db.drugs),
    [db.drugs, q]
  );

  const stockValue = db.drugs.reduce((s, d) => s + d.stock * d.price, 0);
  const lowCount = db.drugs.filter((d) => d.stock <= d.minStock).length;

  function saveDrug() {
    if (!form) return;
    if (!form.name.trim()) {
      setError("نام دارو الزامی است.");
      return;
    }
    if (db.drugs.some((d) => d.id === form.id)) patch("drugs", form.id, form);
    else add("drugs", form);
    setForm(null);
  }

  function saveMove() {
    if (!move) return;
    if (move.qty <= 0) {
      setError("تعداد باید بیشتر از صفر باشد.");
      return;
    }
    const drug = db.drugs.find((d) => d.id === move.drugId);
    if (!drug) return;
    if (move.type === "خروج" && move.qty > drug.stock) {
      setError("موجودی کافی نیست.");
      return;
    }
    const rec: StockMove = {
      id: uid("sm"),
      drugId: move.drugId,
      type: move.type,
      qty: move.qty,
      date: isoToday(),
      note: move.note,
    };
    add("stockMoves", rec);
    patch("drugs", drug.id, { stock: drug.stock + (move.type === "ورود" ? move.qty : -move.qty) });
    setMove(null);
  }

  return (
    <div>
      <PageHeader
        title="دارو و انبار"
        subtitle="مدیریت موجودی داروها و گردش انبار"
        actions={
          <>
            <Button variant="secondary" onClick={() => setMove({ drugId: db.drugs[0]?.id ?? "", type: "ورود", qty: 1, note: "" })}>
              <PackagePlus className="h-4 w-4" /> ورود / خروج کالا
            </Button>
            <Button onClick={() => setForm(blank())}>
              <Pill className="h-4 w-4" /> داروی جدید
            </Button>
          </>
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="اقلام دارویی" value={faDigits(db.drugs.length)} icon={<Pill className="h-5 w-5" />} />
        <StatCard label="ارزش موجودی" value={faNum(stockValue)} hint="تومان" icon={<PackagePlus className="h-5 w-5" />} tone="green" />
        <StatCard label="کمبود موجودی" value={faDigits(lowCount)} icon={<AlertTriangle className="h-5 w-5" />} tone="amber" />
        <StatCard label="گردش ثبت‌شده" value={faDigits(db.stockMoves.length)} icon={<PackageMinus className="h-5 w-5" />} tone="violet" />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="p-4 lg:col-span-2">
          <div className="mb-3">
            <SearchInput value={q} onChange={setQ} placeholder="جست‌وجوی دارو" className="max-w-sm" />
          </div>
          {filtered.length === 0 ? (
            <EmptyState title="دارویی پیدا نشد" />
          ) : (
            <Table>
              <thead>
                <tr>
                  <TH>نام دارو</TH>
                  <TH>شکل</TH>
                  <TH>موجودی</TH>
                  <TH>قیمت واحد</TH>
                  <TH>عملیات</TH>
                </tr>
              </thead>
              <tbody>
                {filtered.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-50/60">
                    <TD className="font-medium text-slate-800">{d.name}</TD>
                    <TD className="text-slate-500">{d.form}</TD>
                    <TD>
                      <Badge tone={d.stock === 0 ? "rose" : d.stock <= d.minStock ? "amber" : "green"}>
                        {faDigits(d.stock)} {d.unit}
                      </Badge>
                    </TD>
                    <TD className="text-slate-500">{faNum(d.price)}</TD>
                    <TD>
                      <div className="flex items-center gap-1">
                        <Button size="sm" variant="secondary" onClick={() => setMove({ drugId: d.id, type: "ورود", qty: 1, note: "" })}>
                          گردش
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setForm(d)}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            const links = drugLinks(db, d.id);
                            const note =
                              links.moves + links.prescriptions > 0
                                ? ` ${links.moves} گردش انبار حذف و این دارو از ${links.prescriptions} نسخه برداشته می‌شود.`
                                : "";
                            if (confirm(`داروی «${d.name}» حذف شود؟${note}`)) remove("drugs", d.id);
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                        </Button>
                      </div>
                    </TD>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card>

        <Card className="p-4">
          <h2 className="mb-3 text-sm font-bold text-slate-700">آخرین گردش انبار</h2>
          {db.stockMoves.length === 0 ? (
            <EmptyState title="گردشی ثبت نشده" />
          ) : (
            <ul className="space-y-2">
              {[...db.stockMoves]
                .sort((a, b) => (a.date < b.date ? 1 : -1))
                .slice(0, 12)
                .map((m) => {
                  const drug = db.drugs.find((d) => d.id === m.drugId);
                  return (
                    <li key={m.id} className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 px-3 py-2">
                      <div>
                        <p className="text-xs font-medium text-slate-700">{drug?.name ?? "—"}</p>
                        <p className="text-[10px] text-slate-400">
                          {fmtDate(m.date)} {m.note ? `— ${m.note}` : ""}
                        </p>
                      </div>
                      <Badge tone={m.type === "ورود" ? "green" : "rose"}>
                        {m.type === "ورود" ? "+" : "−"}
                        {faDigits(m.qty)}
                      </Badge>
                    </li>
                  );
                })}
            </ul>
          )}
        </Card>
      </div>

      <Modal
        open={!!form}
        onClose={() => setForm(null)}
        title={db.drugs.some((d) => d.id === form?.id) ? "ویرایش دارو" : "داروی جدید"}
        footer={
          <>
            <Button variant="ghost" onClick={() => setForm(null)}>
              انصراف
            </Button>
            <Button onClick={saveDrug}>ذخیره</Button>
          </>
        }
      >
        {form && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="نام دارو *" className="sm:col-span-2">
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </Field>
            <Field label="شکل دارویی">
              <Input value={form.form} onChange={(e) => setForm({ ...form, form: e.target.value })} />
            </Field>
            <Field label="واحد">
              <Input value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} />
            </Field>
            <Field label="قیمت واحد (تومان)">
              <Input type="number" value={form.price} onChange={(e) => setForm({ ...form, price: Number(e.target.value) })} />
            </Field>
            <Field label="موجودی فعلی">
              <Input type="number" value={form.stock} onChange={(e) => setForm({ ...form, stock: Number(e.target.value) })} />
            </Field>
            <Field label="حد هشدار موجودی">
              <Input type="number" value={form.minStock} onChange={(e) => setForm({ ...form, minStock: Number(e.target.value) })} />
            </Field>
            {error && <p className="text-xs text-rose-600 sm:col-span-2">{error}</p>}
          </div>
        )}
      </Modal>

      <Modal
        open={!!move}
        onClose={() => setMove(null)}
        title="ورود / خروج کالا"
        footer={
          <>
            <Button variant="ghost" onClick={() => setMove(null)}>
              انصراف
            </Button>
            <Button onClick={saveMove}>ثبت گردش</Button>
          </>
        }
      >
        {move && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="دارو" className="sm:col-span-2">
              <Select value={move.drugId} onChange={(e) => setMove({ ...move, drugId: e.target.value })}>
                {db.drugs.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} — موجودی {d.stock}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="نوع">
              <Select value={move.type} onChange={(e) => setMove({ ...move, type: e.target.value as "ورود" | "خروج" })}>
                <option value="ورود">ورود کالا</option>
                <option value="خروج">خروج کالا</option>
              </Select>
            </Field>
            <Field label="تعداد">
              <Input type="number" value={move.qty} onChange={(e) => setMove({ ...move, qty: Number(e.target.value) })} />
            </Field>
            <Field label="توضیح" className="sm:col-span-2">
              <Input value={move.note} onChange={(e) => setMove({ ...move, note: e.target.value })} placeholder="مثلاً: خرید از شرکت دارو پخش" />
            </Field>
            {error && <p className="text-xs text-rose-600 sm:col-span-2">{error}</p>}
          </div>
        )}
      </Modal>
    </div>
  );
}
