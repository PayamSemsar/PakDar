"use client";

import { useEffect, useRef, useState } from "react";
import { Plus, Trash2, Pencil, Download, Upload, Save, Building2, UserRound, ShieldCheck, CheckCircle2, Network, Copy, Server, ScrollText, RefreshCw, PlugZap } from "lucide-react";
import { api } from "@/lib/api";
import { ROLES, ROLE_LABEL, type Role, type SessionUser } from "@/lib/roles";
import { useData } from "@/lib/store";
import type { DB, Doctor, Staff } from "@/lib/types";
import { INSURERS, type InsurerKey } from "@/lib/insurance";
import { saveInsuranceConfig, useInsuranceConfig } from "@/lib/use-insurance-config";
import { doctorLinks } from "@/lib/helpers";
import { Badge, Button, Card, EmptyState, Field, Input, Modal, PageHeader, Select, Table, TD, TH, Tabs, Textarea } from "@/components/ui";
import { faDigits, faNum, fmtDate, tehranDateIso, tehranTime } from "@/lib/date";
import { uid } from "@/lib/id";

type NamedItem = { id: string; name: string };

export default function SettingsPage() {
  const { db, add, patch, remove, setSettings, replaceAll } = useData();
  const [tab, setTab] = useState("clinic");
  const [settings, setLocalSettings] = useState(db.settings);
  const [saved, setSaved] = useState(false);

  const [doctor, setDoctor] = useState<Doctor | null>(null);
  const [staff, setStaff] = useState<Staff | null>(null);
  const [doctorError, setDoctorError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const specialties = db.specialties.map((s) => ({ id: s.id, name: s.name }));

  function saveSettings() {
    setSettings(settings);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  function exportBackup() {
    const blob = new Blob([JSON.stringify(db, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `pakdar-backup-${tehranDateIso()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function importBackup(file: File) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as DB;
        if (!parsed.patients || !parsed.settings) throw new Error("bad");
        replaceAll(parsed);
        setLocalSettings(parsed.settings);
        alert("پشتیبان با موفقیت بازیابی شد.");
      } catch {
        alert("فایل پشتیبان معتبر نیست.");
      }
    };
    reader.readAsText(file);
  }

  function saveDoctor() {
    if (!doctor) return;
    if (!doctor.name.trim()) {
      setDoctorError("نام پزشک الزامی است.");
      return;
    }
    if (db.doctors.some((d) => d.id === doctor.id)) patch("doctors", doctor.id, doctor);
    else add("doctors", doctor);
    setDoctor(null);
  }

  function saveStaff() {
    if (!staff) return;
    if (db.staff.some((s) => s.id === staff.id)) patch("staff", staff.id, staff);
    else add("staff", staff);
    setStaff(null);
  }

  return (
    <div>
      <PageHeader title="تنظیمات پایه" subtitle="اطلاعات درمانگاه، پزشکان، پرسنل، اتصال بیمه و پشتیبان‌گیری" />

      <Card className="p-4">
        <Tabs
          value={tab}
          onChange={setTab}
          items={[
            { key: "clinic", label: "اطلاعات درمانگاه" },
            { key: "doctors", label: "پزشکان", count: db.doctors.length },
            { key: "specialties", label: "تخصص‌ها", count: db.specialties.length },
            { key: "staff", label: "پرسنل", count: db.staff.length },
            { key: "base", label: "اطلاعات پایه" },
            { key: "contracts", label: "طرف قرارداد", count: db.contracts.length },
            { key: "insurance", label: "اتصال بیمه" },
            { key: "users", label: "کاربران" },
            { key: "network", label: "شبکه" },
            { key: "backup", label: "پشتیبان‌گیری" },
            { key: "activity", label: "دفتر فعالیت" },
          ]}
        />

        {tab === "clinic" && (
          <div className="max-w-2xl space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="نام درمانگاه">
                <Input value={settings.clinicName} onChange={(e) => setLocalSettings({ ...settings, clinicName: e.target.value })} />
              </Field>
              <Field label="تلفن">
                <Input value={settings.phone} onChange={(e) => setLocalSettings({ ...settings, phone: e.target.value })} dir="ltr" />
              </Field>
              <Field label="مدیر درمانگاه">
                <Input value={settings.manager} onChange={(e) => setLocalSettings({ ...settings, manager: e.target.value })} />
              </Field>
              <Field label="عرض کاغذ پرینتر حرارتی">
                <Select
                  value={settings.paperWidth === 80 ? "80" : "58"}
                  onChange={(e) =>
                    setLocalSettings({ ...settings, paperWidth: e.target.value === "80" ? 80 : 58 })
                  }
                >
                  <option value="58">۵۸ میلی‌متر</option>
                  <option value="80">۸۰ میلی‌متر</option>
                </Select>
              </Field>
              <Field label="پیامک فعال باشد">
                <Select
                  value={settings.smsEnabled ? "1" : "0"}
                  onChange={(e) => setLocalSettings({ ...settings, smsEnabled: e.target.value === "1" })}
                >
                  <option value="1">بله</option>
                  <option value="0">خیر</option>
                </Select>
              </Field>
            </div>
            <Field label="آدرس">
              <Textarea value={settings.address} onChange={(e) => setLocalSettings({ ...settings, address: e.target.value })} />
            </Field>
            <div className="flex items-center gap-2">
              <Button onClick={saveSettings}>
                <Save className="h-4 w-4" /> ذخیره
              </Button>
              {saved && <span className="text-xs text-emerald-600">ذخیره شد.</span>}
            </div>
          </div>
        )}

        {tab === "doctors" && (
          <>
            <div className="mb-3 flex justify-end">
              <Button
                onClick={() => {
                  setDoctorError("");
                  setDoctor({ id: uid("dr"), name: "", specialtyId: db.specialties[0]?.id ?? "", phone: "", visitsFee: 350000, active: true });
                }}
              >
                <Plus className="h-4 w-4" /> پزشک جدید
              </Button>
            </div>
            <Table>
              <thead>
                <tr>
                  <TH>نام پزشک</TH>
                  <TH>تخصص</TH>
                  <TH>تلفن</TH>
                  <TH>تعرفه ویزیت</TH>
                  <TH>وضعیت</TH>
                  <TH>عملیات</TH>
                </tr>
              </thead>
              <tbody>
                {db.doctors.map((d) => (
                  <tr key={d.id}>
                    <TD className="font-medium text-slate-800">{d.name}</TD>
                    <TD className="text-slate-500">{db.specialties.find((s) => s.id === d.specialtyId)?.name ?? "—"}</TD>
                    <TD className="text-slate-500" dir="ltr">
                      {faDigits(d.phone)}
                    </TD>
                    <TD>{faNum(d.visitsFee)}</TD>
                    <TD>{d.active ? <Badge tone="green">فعال</Badge> : <Badge tone="slate">غیرفعال</Badge>}</TD>
                    <TD>
                      <div className="flex gap-1">
                        <Button size="sm" variant="ghost" onClick={() => setDoctor(d)}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            const links = doctorLinks(db, d.id);
                            if (links.visits || links.appointments) {
                              alert("برای این پزشک ویزیت یا نوبت ثبت شده است. اول آن‌ها را جابه‌جا کنید.");
                              return;
                            }
                            if (confirm("این پزشک حذف شود؟")) remove("doctors", d.id);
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
          </>
        )}

        {tab === "specialties" && (
          <NamedListEditor
            title="تخصص‌ها"
            items={specialties}
            onAdd={(name) => add("specialties", { id: uid("sp"), name })}
            onRename={(id, name) => patch("specialties", id, { name })}
            onDelete={(id) => remove("specialties", id)}
          />
        )}

        {tab === "staff" && (
          <>
            <div className="mb-3 flex justify-end">
              <Button onClick={() => setStaff({ id: uid("st"), name: "", role: "", phone: "", active: true })}>
                <Plus className="h-4 w-4" /> پرسنل جدید
              </Button>
            </div>
            <Table>
              <thead>
                <tr>
                  <TH>نام</TH>
                  <TH>سمت</TH>
                  <TH>تلفن</TH>
                  <TH>وضعیت</TH>
                  <TH>عملیات</TH>
                </tr>
              </thead>
              <tbody>
                {db.staff.map((s) => (
                  <tr key={s.id}>
                    <TD className="font-medium text-slate-800">{s.name}</TD>
                    <TD className="text-slate-500">{s.role}</TD>
                    <TD className="text-slate-500" dir="ltr">
                      {faDigits(s.phone)}
                    </TD>
                    <TD>{s.active ? <Badge tone="green">فعال</Badge> : <Badge tone="slate">غیرفعال</Badge>}</TD>
                    <TD>
                      <div className="flex gap-1">
                        <Button size="sm" variant="ghost" onClick={() => setStaff(s)}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => confirm("این پرسنل حذف شود؟") && remove("staff", s.id)}>
                          <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                        </Button>
                      </div>
                    </TD>
                  </tr>
                ))}
              </tbody>
            </Table>
          </>
        )}

        {tab === "base" && (
          <div className="grid gap-4 lg:grid-cols-3">
            <NamedListEditor
              title="شهرها"
              items={db.cities}
              onAdd={(name) => add("cities", { id: uid("c"), name })}
              onRename={(id, name) => patch("cities", id, { name })}
              onDelete={(id) => remove("cities", id)}
            />
            <NamedListEditor
              title="مشاغل"
              items={db.jobs}
              onAdd={(name) => add("jobs", { id: uid("j"), name })}
              onRename={(id, name) => patch("jobs", id, { name })}
              onDelete={(id) => remove("jobs", id)}
            />
            <NamedListEditor
              title="بانک‌ها"
              items={db.banks}
              onAdd={(name) => add("banks", { id: uid("b"), name })}
              onRename={(id, name) => patch("banks", id, { name })}
              onDelete={(id) => remove("banks", id)}
            />
          </div>
        )}

        {tab === "contracts" && (
          <>
            <Table>
              <thead>
                <tr>
                  <TH>نام مرکز</TH>
                  <TH>نوع</TH>
                  <TH>تلفن</TH>
                  <TH>عملیات</TH>
                </tr>
              </thead>
              <tbody>
                {db.contracts.map((c) => (
                  <tr key={c.id}>
                    <TD className="font-medium text-slate-800">{c.name}</TD>
                    <TD>
                      <Badge tone="blue">{c.type}</Badge>
                    </TD>
                    <TD className="text-slate-500" dir="ltr">
                      {faDigits(c.phone)}
                    </TD>
                    <TD>
                      <Button size="sm" variant="ghost" onClick={() => confirm("این طرف قرارداد حذف شود؟") && remove("contracts", c.id)}>
                        <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                      </Button>
                    </TD>
                  </tr>
                ))}
              </tbody>
            </Table>
            <p className="mt-2 text-[11px] text-slate-400">این مراکز برای ارجاع پاراکلینیک و آزمایش استفاده می‌شوند.</p>
          </>
        )}

        {tab === "activity" && <ActivityPanel />}

        {tab === "insurance" && <InsuranceConnection />}

        {tab === "users" && <UsersPanel />}

        {tab === "network" && <NetworkPanel />}

        {tab === "backup" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Card className="border border-slate-100 p-4">
              <div className="mb-2 flex items-center gap-2 text-brand-700">
                <Download className="h-4 w-4" />
                <h3 className="text-sm font-bold">پشتیبان‌گیری</h3>
              </div>
              <p className="mb-3 text-xs text-slate-500">همه اطلاعات (بیماران، ویزیت‌ها، فاکتورها و تنظیمات) در یک فایل ذخیره می‌شود.</p>
              <Button onClick={exportBackup}>دریافت فایل پشتیبان</Button>
            </Card>
            <Card className="border border-slate-100 p-4">
              <div className="mb-2 flex items-center gap-2 text-brand-700">
                <Upload className="h-4 w-4" />
                <h3 className="text-sm font-bold">بازیابی</h3>
              </div>
              <p className="mb-3 text-xs text-slate-500">فایل پشتیبان را انتخاب کنید. اطلاعات فعلی جایگزین می‌شود.</p>
              <input
                ref={fileRef}
                type="file"
                accept="application/json"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) importBackup(f);
                }}
              />
              <Button variant="secondary" onClick={() => fileRef.current?.click()}>
                انتخاب فایل
              </Button>
            </Card>
            <p className="text-[11px] text-slate-400 sm:col-span-2">
              داده‌ها فقط روی همین کامپیوتر ذخیره می‌شوند. برای انتقال به کامپیوتر دیگر، از فایل پشتیبان استفاده کنید.
            </p>
          </div>
        )}
      </Card>

      <Modal
        open={!!doctor}
        onClose={() => setDoctor(null)}
        title={db.doctors.some((d) => d.id === doctor?.id) ? "ویرایش پزشک" : "پزشک جدید"}
        footer={
          <>
            <Button variant="ghost" onClick={() => setDoctor(null)}>
              انصراف
            </Button>
            <Button onClick={saveDoctor}>ذخیره</Button>
          </>
        }
      >
        {doctor && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="نام پزشک *" className="sm:col-span-2">
              <Input value={doctor.name} onChange={(e) => setDoctor({ ...doctor, name: e.target.value })} />
            </Field>
            <Field label="تخصص">
              <Select value={doctor.specialtyId} onChange={(e) => setDoctor({ ...doctor, specialtyId: e.target.value })}>
                {db.specialties.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="تلفن">
              <Input value={doctor.phone} onChange={(e) => setDoctor({ ...doctor, phone: e.target.value })} dir="ltr" />
            </Field>
            <Field label="تعرفه ویزیت (تومان)">
              <Input type="number" value={doctor.visitsFee} onChange={(e) => setDoctor({ ...doctor, visitsFee: Number(e.target.value) })} />
            </Field>
            <Field label="وضعیت">
              <Select value={doctor.active ? "1" : "0"} onChange={(e) => setDoctor({ ...doctor, active: e.target.value === "1" })}>
                <option value="1">فعال</option>
                <option value="0">غیرفعال</option>
              </Select>
            </Field>
            {doctorError && <p className="text-xs text-rose-600 sm:col-span-2">{doctorError}</p>}
          </div>
        )}
      </Modal>

      <Modal
        open={!!staff}
        onClose={() => setStaff(null)}
        title={db.staff.some((s) => s.id === staff?.id) ? "ویرایش پرسنل" : "پرسنل جدید"}
        footer={
          <>
            <Button variant="ghost" onClick={() => setStaff(null)}>
              انصراف
            </Button>
            <Button onClick={saveStaff}>ذخیره</Button>
          </>
        }
      >
        {staff && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="نام و نام خانوادگی" className="sm:col-span-2">
              <Input value={staff.name} onChange={(e) => setStaff({ ...staff, name: e.target.value })} />
            </Field>
            <Field label="سمت">
              <Input value={staff.role} onChange={(e) => setStaff({ ...staff, role: e.target.value })} />
            </Field>
            <Field label="تلفن">
              <Input value={staff.phone} onChange={(e) => setStaff({ ...staff, phone: e.target.value })} dir="ltr" />
            </Field>
          </div>
        )}
      </Modal>
    </div>
  );
}

type AuditEntry = { at: string; username: string; name: string; role: string; text: string };

function ActivityPanel() {
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const load = () => {
    setLoading(true);
    api<{ entries: AuditEntry[] }>("/api/audit")
      .then((d) => {
        setEntries(d.entries);
        setError("");
      })
      .catch((e) => setError(e instanceof Error ? e.message : "دفتر فعالیت خوانده نشد."))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-500">هر تغییری که روی داده ثبت شود، با نام کاربر در این دفتر می‌ماند.</p>
        <Button size="sm" variant="secondary" onClick={load} disabled={loading}>
          <RefreshCw className="h-3.5 w-3.5" /> {loading ? "در حال خواندن..." : "به‌روزرسانی"}
        </Button>
      </div>

      {entries.length === 0 ? (
        <EmptyState title="هنوز فعالیتی ثبت نشده" />
      ) : (
        <Table>
          <thead>
            <tr>
              <TH>زمان</TH>
              <TH>کاربر</TH>
              <TH>نقش</TH>
              <TH>تغییر</TH>
            </tr>
          </thead>
          <tbody>
            {entries.map((e, i) => {
              const d = new Date(e.at);
              return (
                <tr key={`${e.at}-${i}`}>
                  <TD className="whitespace-nowrap text-slate-500">
                    {fmtDate(tehranDateIso(d))} — {faDigits(tehranTime(d))}
                  </TD>
                  <TD className="text-slate-700">{e.name || e.username}</TD>
                  <TD className="text-slate-500">{ROLE_LABEL[e.role as Role] ?? e.role}</TD>
                  <TD className="text-slate-600">{e.text}</TD>
                </tr>
              );
            })}
          </tbody>
        </Table>
      )}

      {error && <p className="text-xs text-rose-600">{error}</p>}
      <p className="flex items-center gap-1.5 text-[11px] text-slate-400">
        <ScrollText className="h-3.5 w-3.5" /> این دفتر فقط خواندنی است.
      </p>
    </div>
  );
}

function UsersPanel() {
  const [users, setUsers] = useState<SessionUser[]>([]);
  const [error, setError] = useState("");
  const [form, setForm] = useState<{ username: string; name: string; role: Role; password: string } | null>(null);

  const load = () =>
    api<{ users: SessionUser[] }>("/api/users")
      .then((d) => setUsers(d.users))
      .catch((e) => setError(e instanceof Error ? e.message : "فهرست کاربران خوانده نشد."));

  useEffect(() => {
    load();
  }, []);

  async function create() {
    if (!form) return;
    setError("");
    try {
      await api("/api/users", { method: "POST", body: form });
      setForm(null);
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "ثبت نشد.");
    }
  }

  async function save(id: string, changes: { role?: Role; active?: boolean; password?: string }) {
    setError("");
    try {
      await api("/api/users", { method: "PATCH", body: { id, ...changes } });
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "ذخیره نشد.");
    }
  }

  async function del(id: string) {
    if (!confirm("این کاربر حذف شود؟")) return;
    setError("");
    try {
      await api(`/api/users?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "حذف نشد.");
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-500">هر کاربر با نقش خودش وارد می‌شود و فقط بخش‌های مجاز را می‌بیند.</p>
        <Button onClick={() => setForm({ username: "", name: "", role: "reception", password: "" })}>
          <Plus className="h-4 w-4" /> کاربر جدید
        </Button>
      </div>

      <Table>
        <thead>
          <tr>
            <TH>نام کاربری</TH>
            <TH>نام</TH>
            <TH>نقش</TH>
            <TH>وضعیت</TH>
            <TH>عملیات</TH>
          </tr>
        </thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id}>
              <TD className="font-medium text-slate-800" dir="ltr">
                {u.username}
              </TD>
              <TD className="text-slate-600">{u.name}</TD>
              <TD>
                <Select value={u.role} onChange={(e) => save(u.id, { role: e.target.value as Role })} className="py-1 text-xs">
                  {ROLES.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABEL[r]}
                    </option>
                  ))}
                </Select>
              </TD>
              <TD>
                {u.active ? <Badge tone="green">فعال</Badge> : <Badge tone="slate">غیرفعال</Badge>}
              </TD>
              <TD>
                <div className="flex items-center gap-1">
                  <Button size="sm" variant="ghost" onClick={() => save(u.id, { active: !u.active })}>
                    {u.active ? "غیرفعال" : "فعال"}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      const password = prompt(`کلمه عبور جدید برای «${u.username}» (حداقل ۶ نویسه):`);
                      if (password) save(u.id, { password });
                    }}
                  >
                    کلمه عبور
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => del(u.id)}>
                    <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                  </Button>
                </div>
              </TD>
            </tr>
          ))}
        </tbody>
      </Table>

      {error && <p className="text-xs text-rose-600">{error}</p>}

      <Modal
        open={!!form}
        onClose={() => setForm(null)}
        title="کاربر جدید"
        footer={
          <>
            <Button variant="ghost" onClick={() => setForm(null)}>
              انصراف
            </Button>
            <Button onClick={create}>ثبت کاربر</Button>
          </>
        }
      >
        {form && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="نام کاربری *">
              <Input value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} dir="ltr" />
            </Field>
            <Field label="نام و نام خانوادگی">
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </Field>
            <Field label="نقش">
              <Select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}>
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABEL[r]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="کلمه عبور *" hint="حداقل ۶ نویسه">
              <Input
                type="password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                dir="ltr"
              />
            </Field>
          </div>
        )}
      </Modal>
    </div>
  );
}

function NetworkPanel() {
  const [net, setNet] = useState<{ addresses: string[]; port: number } | null>(null);
  const [info, setInfo] = useState<{ mode: string; serverUrl: string; lan: Array<{ address: string; url: string }> } | null>(null);
  const [url, setUrl] = useState("");
  const [copied, setCopied] = useState("");

  useEffect(() => {
    api<{ addresses: string[]; port: number }>("/api/network")
      .then(setNet)
      .catch(() => undefined);
    window.pakdarDesktop?.getInfo().then((d) => {
      setInfo(d);
      setUrl(d.mode === "client" ? d.serverUrl : "");
    });
  }, []);

  const urls = info?.lan?.length
    ? info.lan
    : (net?.addresses ?? []).map((address) => ({ address, url: `http://${address}:${net?.port ?? 3000}` }));

  async function copy(text: string) {
    await navigator.clipboard.writeText(text).catch(() => undefined);
    setCopied(text);
    setTimeout(() => setCopied(""), 2000);
  }

  return (
    <div className="max-w-2xl space-y-4">
      <div className="flex items-start gap-2 rounded-xl bg-brand-50/60 px-3 py-2 text-[11px] text-brand-900">
        <Server className="mt-0.5 h-4 w-4 shrink-0" />
        یکی از کامپیوترها نقش سرور دارد. بقیه کامپیوترها با نشانی شبکه همین سرور به همان داده وصل می‌شوند.
      </div>

      <div>
        <h3 className="mb-2 flex items-center gap-2 text-sm font-bold text-slate-700">
          <Network className="h-4 w-4 text-brand-600" /> نشانی شبکه درمانگاه
        </h3>
        {urls.length === 0 ? (
          <p className="rounded-xl bg-slate-50 px-3 py-3 text-xs text-slate-500">
            آدرس شبکه پیدا نشد. اتصال کابل یا وای‌فای این کامپیوتر را بررسی کنید.
          </p>
        ) : (
          <ul className="space-y-2">
            {urls.map((u) => (
              <li key={u.url} className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 px-3 py-2">
                <span className="text-xs text-slate-700" dir="ltr">
                  {u.url}
                </span>
                <Button size="sm" variant="ghost" onClick={() => copy(u.url)}>
                  <Copy className="h-3.5 w-3.5" /> {copied === u.url ? "کپی شد" : "کپی"}
                </Button>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-2 text-[11px] text-slate-400">
          روی کامپیوترهای دیگر، همین نشانی را در مرورگر یا برنامه وارد کنید. هر کاربر با نام کاربری خودش وارد می‌شود.
        </p>
      </div>

      {info && (
        <div className="rounded-2xl border border-slate-100 p-4">
          <p className="mb-2 text-xs font-bold text-slate-700">حالت این برنامه</p>
          <p className="mb-3 text-[11px] text-slate-500">
            {info.mode === "server"
              ? "این کامپیوتر سرور است و داده را نگه می‌دارد."
              : `این کامپیوتر به سرور ${info.serverUrl} وصل است.`}
          </p>
          <Field label="اتصال به سرور دیگر" hint="نشانی کامل سرور، مثلاً http://192.168.1.10:3000">
            <Input value={url} onChange={(e) => setUrl(e.target.value)} dir="ltr" placeholder="http://192.168.1.10:3000" />
          </Field>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              onClick={async () => {
                if (!url.trim()) return;
                await window.pakdarDesktop?.setServerUrl(url.trim());
              }}
            >
              اتصال و راه‌اندازی مجدد
            </Button>
            {info.mode === "client" && (
              <Button variant="secondary" onClick={() => window.pakdarDesktop?.useLocalServer()}>
                استفاده از حالت سرور محلی
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function InsuranceConnection() {
  const { config, setConfig, error: loadError } = useInsuranceConfig();
  const [provider, setProvider] = useState<InsurerKey>("tamin");
  const [endpoint, setEndpoint] = useState("");
  const [key, setKey] = useState("");
  const [demo, setDemo] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  useEffect(() => {
    if (!config) return;
    setEndpoint(config.providers[provider].endpoint);
    setDemo(config.demo);
    setKey("");
  }, [config, provider]);

  async function save() {
    setError("");
    setMessage("");
    setSaving(true);
    try {
      const next = await saveInsuranceConfig({ demo, provider, endpoint, key });
      setConfig(next);
      setMessage("تنظیمات اتصال ذخیره شد.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "ذخیره نشد.");
    } finally {
      setSaving(false);
    }
  }

  async function testConnection() {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await api<{ ok: boolean; message: string }>("/api/insurance/test-connection", {
        method: "POST",
        body: { provider },
      });
      setTestResult(res);
    } catch (e) {
      setTestResult({ ok: false, message: e instanceof Error ? e.message : "تست انجام نشد." });
    } finally {
      setTesting(false);
    }
  }

  return (
    <div className="max-w-2xl space-y-4">
      <div className="flex items-start gap-2 rounded-xl bg-brand-50/60 px-3 py-2 text-[11px] text-brand-900">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
        استعلام از روی همین کامپیوتر به سرویس بیمه وصل می‌شود. آدرس و کلید دسترسی را از شرکت بیمه بگیرید.
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="بیمه‌گر">
          <Select value={provider} onChange={(e) => setProvider(e.target.value as InsurerKey)}>
            {INSURERS.map((i) => (
              <option key={i.key} value={i.key}>
                {i.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="حالت">
          <Select value={demo ? "1" : "0"} onChange={(e) => setDemo(e.target.value === "1")}>
            <option value="1">نمایشی (بدون اتصال)</option>
            <option value="0">اتصال واقعی به سرویس بیمه</option>
          </Select>
        </Field>
        <Field label="آدرس سرویس (URL)" className="sm:col-span-2" hint="دریافتی از بیمه؛ درخواست POST با کد ملی فرستاده می‌شود.">
          <Input value={endpoint} onChange={(e) => setEndpoint(e.target.value)} dir="ltr" placeholder="https://..." />
        </Field>
        <Field
          label="کلید دسترسی"
          className="sm:col-span-2"
          hint={config?.providers[provider].hasKey ? "کلید ذخیره شده است. برای تغییر، کلید جدید وارد کنید." : "کلید هنوز ذخیره نشده است."}
        >
          <Input type="password" value={key} onChange={(e) => setKey(e.target.value)} dir="ltr" placeholder="••••••••" />
        </Field>
      </div>

      <div className="flex items-center gap-2">
        <Button onClick={save} disabled={saving}>
          <Save className="h-4 w-4" /> {saving ? "در حال ذخیره..." : "ذخیره اتصال"}
        </Button>
        <Button variant="secondary" onClick={testConnection} disabled={testing}>
          <PlugZap className="h-4 w-4" /> {testing ? "در حال تست..." : "تست اتصال"}
        </Button>
        {testResult && (
          <span className={`text-xs ${testResult.ok ? "text-emerald-600" : "text-rose-600"}`}>
            {testResult.message}
          </span>
        )}
        {message && (
          <span className="flex items-center gap-1 text-xs text-emerald-600">
            <CheckCircle2 className="h-3.5 w-3.5" /> {message}
          </span>
        )}
      </div>
      {(loadError || error) && <p className="text-xs text-rose-600">{error || loadError}</p>}
      <p className="text-[11px] text-slate-400">
        این تنظیمات فقط در فایل محلی همین کامپیوتر ذخیره می‌شود و به اینترنت ارسال نمی‌شود، مگر هنگام استعلام واقعی.
      </p>
    </div>
  );
}

function NamedListEditor({
  title,
  items,
  onAdd,
  onRename,
  onDelete,
}: {
  title: string;
  items: NamedItem[];
  onAdd: (name: string) => void;
  onRename: (id: string, name: string) => void;
  onDelete: (id: string) => void;
}) {
  const [value, setValue] = useState("");
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);

  return (
    <Card className="border border-slate-100 p-4">
      <div className="mb-3 flex items-center gap-2">
        <Building2 className="h-4 w-4 text-brand-600" />
        <h3 className="text-sm font-bold text-slate-700">{title}</h3>
        <span className="text-[11px] text-slate-400">({faDigits(items.length)})</span>
      </div>
      <div className="mb-3 flex gap-2">
        <Input value={value} onChange={(e) => setValue(e.target.value)} placeholder="نام جدید" />
        <Button
          onClick={() => {
            if (!value.trim()) return;
            onAdd(value.trim());
            setValue("");
          }}
        >
          <Plus className="h-4 w-4" />
        </Button>
      </div>
      {items.length === 0 ? (
        <EmptyState title="موردی ثبت نشده" />
      ) : (
        <ul className="max-h-64 space-y-1.5 overflow-y-auto">
          {items.map((it) => (
            <li key={it.id} className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-1.5">
              {editing?.id === it.id ? (
                <div className="flex flex-1 items-center gap-2">
                  <Input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} className="py-1 text-xs" />
                  <Button
                    size="sm"
                    onClick={() => {
                      if (editing.name.trim()) onRename(editing.id, editing.name.trim());
                      setEditing(null);
                    }}
                  >
                    ثبت
                  </Button>
                </div>
              ) : (
                <>
                  <span className="flex items-center gap-1.5 text-xs text-slate-700">
                    <UserRound className="h-3 w-3 text-slate-400" />
                    {it.name}
                  </span>
                  <span className="flex items-center gap-1">
                    <button className="text-slate-400 hover:text-brand-600" onClick={() => setEditing({ id: it.id, name: it.name })}>
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button className="text-slate-400 hover:text-rose-600" onClick={() => onDelete(it.id)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </span>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
