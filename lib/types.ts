export type ID = string;

export type Gender = "مرد" | "زن";

export interface Patient {
  id: ID;
  code: string;
  firstName: string;
  lastName: string;
  nationalId: string;
  phone: string;
  gender: Gender;
  birthDate: string; // ISO
  insuranceId: ID | "";
  address: string;
  notes: string;
  createdAt: string;
}

export interface Doctor {
  id: ID;
  name: string;
  specialtyId: ID;
  phone: string;
  visitsFee: number;
  active: boolean;
}

export interface Specialty {
  id: ID;
  name: string;
}

export interface Staff {
  id: ID;
  name: string;
  role: string;
  phone: string;
  active: boolean;
}

export interface Drug {
  id: ID;
  name: string;
  form: string;
  unit: string;
  price: number;
  stock: number;
  minStock: number;
}

export interface Service {
  id: ID;
  name: string;
  group: string;
  price: number;
  insurable: boolean;
}

export interface Insurance {
  id: ID;
  name: string;
  basic: boolean;
  share: number; // percent the insurance pays
}

export interface VisitItem {
  serviceId: ID;
  qty: number;
  price: number;
}

export interface VisitDrug {
  drugId: ID;
  qty: number;
  note: string;
}

export interface Visit {
  id: ID;
  patientId: ID;
  doctorId: ID;
  date: string; // ISO
  complaint: string;
  diagnosis: string;
  notes: string;
  services: VisitItem[];
  drugs: VisitDrug[];
  status: "در انتظار" | "در حال ویزیت" | "پایان یافته";
}

export type AppointmentStatus = "در انتظار" | "در حال ویزیت" | "پایان یافته" | "لغو شده";

export interface Appointment {
  id: ID;
  patientId: ID;
  doctorId: ID;
  date: string;
  time: string;
  queueNo: number;
  status: AppointmentStatus;
  note: string;
}

export interface InvoiceItem {
  title: string;
  qty: number;
  price: number;
}

export interface Invoice {
  id: ID;
  no: number;
  patientId: ID;
  date: string;
  items: InvoiceItem[];
  doctorId?: ID | "";
  insuranceId: ID | "";
  supplementalId?: ID | "";
  paid: number;
  status: "پرداخت شده" | "بدهکار" | "باطل";
}

export interface StockMove {
  id: ID;
  drugId: ID;
  type: "ورود" | "خروج";
  qty: number;
  date: string;
  note: string;
}

export interface City {
  id: ID;
  name: string;
}
export interface Job {
  id: ID;
  name: string;
}
export interface Bank {
  id: ID;
  name: string;
}
export interface Contract {
  id: ID;
  name: string;
  type: string;
  phone: string;
}

export interface Settings {
  clinicName: string;
  phone: string;
  address: string;
  manager: string;
  smsEnabled: boolean;
  paperWidth: 58 | 80;
  queueCounter: number;
  invoiceCounter: number;
}

export interface DB {
  patients: Patient[];
  doctors: Doctor[];
  specialties: Specialty[];
  staff: Staff[];
  drugs: Drug[];
  services: Service[];
  insurances: Insurance[];
  visits: Visit[];
  appointments: Appointment[];
  invoices: Invoice[];
  stockMoves: StockMove[];
  cities: City[];
  jobs: Job[];
  banks: Bank[];
  contracts: Contract[];
  settings: Settings;
}

export type CollectionKey = Exclude<keyof DB, "settings">;
