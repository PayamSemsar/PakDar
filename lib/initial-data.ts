import type { DB } from "./types";

/** پایگاه داده خالی. هیچ داده نمونه‌ای ساخته نمی‌شود. */
export function emptyDB(): DB {
  return {
    patients: [],
    doctors: [],
    specialties: [],
    staff: [],
    drugs: [],
    services: [],
    insurances: [],
    visits: [],
    appointments: [],
    invoices: [],
    stockMoves: [],
    cities: [],
    jobs: [],
    banks: [],
    contracts: [],
    settings: {
      clinicName: "درمانگاه پاکدار",
      phone: "",
      address: "",
      manager: "",
      smsEnabled: false,
      paperWidth: 58,
      queueCounter: 1,
      invoiceCounter: 1,
    },
  };
}
