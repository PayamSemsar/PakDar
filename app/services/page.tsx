"use client";

import { useMemo, useState } from "react";
import { Plus, Pencil, Trash2, Percent } from "lucide-react";
import { useData } from "@/lib/store";
import type { Insurance, Service } from "@/lib/types";
import { Badge, Button, Card, EmptyState, Field, Input, Modal, PageHeader, SearchInput, Select, StatCard, Table, TD, TH, Tabs } from "@/components/ui";
import { faDigits, faNum } from "@/lib/date";
import { serviceLinks } from "@/lib/helpers";
import { uid } from "@/lib/id";

const blankService = (): Service => ({ id: uid("sv"), name: "", group: "ویزیت", price: 0, insurable: true });
const blankInsurance = (): Insurance => ({ id: uid("in"), name: "", basic: true, share: 70 });

export default function ServicesPage() {
  const { db, add, patch, remove } = useData();
  const [tab, setTab] = useState("services");
  const [q, setQ] = useState("");
  const [service, setService] = useState<Service | null>(null);
  const [insurance, setInsurance] = useState<Insurance | null>(null);
  const [error, setError] = useState("");

  const groups = Array.from(new Set(db.services.map((s) => s.group)));

  const filtered = useMemo(
    () => (q.trim() ? db.services.filter((s) => (s.name + s.group).includes(q.trim())) : db.services),
    [db.services, q]
  );

  function saveService() {
    if (!service) return;
    if (!service.name.trim()) {
      setError("نام خدمت الزامی است.");
      return;
    }
    if (db.services.some((s) => s.id === service.id)) patch("services", service.id, service);
    else add("services", service);
    setService(null);
  }

  function saveInsurance() {
    if (!insurance) return;
    if (!insurance.name.trim()) {
      setError("نام بیمه الزامی است.");
      return;
    }
    if (db.insurances.some((i) => i.id === insurance.id)) patch("insurances", insurance.id, insurance);
    else add("insurances", insurance);
    setInsurance(null);
  }

  const avgPrice = db.services.length ? Math.round(db.services.reduce((s, x) => s + x.price, 0) / db.services.length) : 0;

  return (
    <div>
      <PageHeader
        title="خدمات و بیمه"
        subtitle="تعرفه خدمات درمانی و سهم بیمه‌ها"
        actions={
          tab === "services" ? (
            <Button onClick={() => { setError(""); setService(blankService()); }}>
              <Plus className="h-4 w-4" /> خدمت جدید
            </Button>
          ) : (
            <Button onClick={() => { setError(""); setInsurance(blankInsurance()); }}>
              <Plus className="h-4 w-4" /> بیمه جدید
            </Button>
          )
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="تعداد خدمات" value={faDigits(db.services.length)} icon={<Percent className="h-5 w-5" />} />
        <StatCard label="گروه‌های خدمت" value={faDigits(groups.length)} icon={<Percent className="h-5 w-5" />} tone="violet" />
        <StatCard label="میانگین تعرفه" value={faNum(avgPrice)} hint="تومان" icon={<Percent className="h-5 w-5" />} tone="green" />
        <StatCard label="بیمه‌های فعال" value={faDigits(db.insurances.length)} icon={<Percent className="h-5 w-5" />} tone="amber" />
      </div>

      <Card className="p-4">
        <Tabs
          value={tab}
          onChange={setTab}
          items={[
            { key: "services", label: "تعرفه خدمات", count: db.services.length },
            { key: "insurances", label: "بیمه‌ها", count: db.insurances.length },
          ]}
        />

        {tab === "services" ? (
          <>
            <div className="mb-3">
              <SearchInput value={q} onChange={setQ} placeholder="جست‌وجوی خدمت" className="max-w-sm" />
            </div>
            {filtered.length === 0 ? (
              <EmptyState title="خدمتی یافت نشد" />
            ) : (
              <Table>
                <thead>
                  <tr>
                    <TH>نام خدمت</TH>
                    <TH>گروه</TH>
                    <TH>تعرفه</TH>
                    <TH>قابل بیمه</TH>
                    <TH>عملیات</TH>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50/60">
                      <TD className="font-medium text-slate-800">{s.name}</TD>
                      <TD>
                        <Badge tone="blue">{s.group}</Badge>
                      </TD>
                      <TD className="text-slate-600">{faNum(s.price)} تومان</TD>
                      <TD>{s.insurable ? <Badge tone="green">بله</Badge> : <Badge tone="slate">خیر</Badge>}</TD>
                      <TD>
                        <div className="flex items-center gap-1">
                          <Button size="sm" variant="ghost" onClick={() => setService(s)}>
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              const used = serviceLinks(db, s.id);
                              if (used > 0) {
                                alert(`این خدمت در ${used} ویزیت استفاده شده است و قابل حذف نیست.`);
                                return;
                              }
                              if (confirm(`خدمت «${s.name}» حذف شود؟`)) remove("services", s.id);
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
          </>
        ) : (
          <Table>
            <thead>
              <tr>
                <TH>نام بیمه</TH>
                <TH>نوع</TH>
                <TH>سهم پرداخت</TH>
                <TH>عملیات</TH>
              </tr>
            </thead>
            <tbody>
              {db.insurances.map((i) => (
                <tr key={i.id} className="hover:bg-slate-50/60">
                  <TD className="font-medium text-slate-800">{i.name}</TD>
                  <TD>{i.basic ? <Badge tone="blue">بیمه پایه</Badge> : <Badge tone="violet">تکمیلی</Badge>}</TD>
                  <TD className="text-slate-600">{faDigits(i.share)}٪</TD>
                  <TD>
                    <div className="flex items-center gap-1">
                      <Button size="sm" variant="ghost" onClick={() => setInsurance(i)}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          if (confirm(`بیمه «${i.name}» حذف شود؟`)) remove("insurances", i.id);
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

      <Modal
        open={!!service}
        onClose={() => setService(null)}
        title={db.services.some((s) => s.id === service?.id) ? "ویرایش خدمت" : "خدمت جدید"}
        footer={
          <>
            <Button variant="ghost" onClick={() => setService(null)}>
              انصراف
            </Button>
            <Button onClick={saveService}>ذخیره</Button>
          </>
        }
      >
        {service && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="نام خدمت *" className="sm:col-span-2">
              <Input value={service.name} onChange={(e) => setService({ ...service, name: e.target.value })} />
            </Field>
            <Field label="گروه">
              <Input value={service.group} onChange={(e) => setService({ ...service, group: e.target.value })} list="groups" />
              <datalist id="groups">
                {groups.map((g) => (
                  <option key={g} value={g} />
                ))}
              </datalist>
            </Field>
            <Field label="تعرفه (تومان)">
              <Input type="number" value={service.price} onChange={(e) => setService({ ...service, price: Number(e.target.value) })} />
            </Field>
            <Field label="قابل پوشش بیمه">
              <Select value={service.insurable ? "1" : "0"} onChange={(e) => setService({ ...service, insurable: e.target.value === "1" })}>
                <option value="1">بله</option>
                <option value="0">خیر</option>
              </Select>
            </Field>
            {error && <p className="text-xs text-rose-600 sm:col-span-2">{error}</p>}
          </div>
        )}
      </Modal>

      <Modal
        open={!!insurance}
        onClose={() => setInsurance(null)}
        title={db.insurances.some((i) => i.id === insurance?.id) ? "ویرایش بیمه" : "بیمه جدید"}
        footer={
          <>
            <Button variant="ghost" onClick={() => setInsurance(null)}>
              انصراف
            </Button>
            <Button onClick={saveInsurance}>ذخیره</Button>
          </>
        }
      >
        {insurance && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="نام بیمه *" className="sm:col-span-2">
              <Input value={insurance.name} onChange={(e) => setInsurance({ ...insurance, name: e.target.value })} />
            </Field>
            <Field label="نوع">
              <Select value={insurance.basic ? "1" : "0"} onChange={(e) => setInsurance({ ...insurance, basic: e.target.value === "1" })}>
                <option value="1">بیمه پایه</option>
                <option value="0">بیمه تکمیلی</option>
              </Select>
            </Field>
            <Field label="سهم پرداخت بیمه (درصد)">
              <Input type="number" value={insurance.share} onChange={(e) => setInsurance({ ...insurance, share: Number(e.target.value) })} />
            </Field>
            {error && <p className="text-xs text-rose-600 sm:col-span-2">{error}</p>}
          </div>
        )}
      </Modal>
    </div>
  );
}
