import { PrismaClient } from "@prisma/client";
import { maskNationalId } from "./mask.ts";

let prisma: PrismaClient | null = null;

function getClient(): PrismaClient | null {
  if (!process.env.DATABASE_URL) return null;
  if (!prisma) prisma = new PrismaClient();
  return prisma;
}

export type InquiryLogEntry = {
  userId?: string;
  username?: string;
  role?: string;
  insurer: string;
  nationalId: string;
  birthDate?: string;
  ok: boolean;
  eligible?: boolean;
  source?: string;
  message?: string;
  errorCode?: string;
  errorMessage?: string;
};

export async function logInsuranceInquiry(entry: InquiryLogEntry): Promise<void> {
  const client = getClient();
  if (!client) return;
  try {
    await client.insuranceInquiryLog.create({
      data: {
        userId: entry.userId ?? null,
        username: entry.username ?? null,
        role: entry.role ?? null,
        insurer: entry.insurer,
        nationalId: maskNationalId(entry.nationalId),
        birthDate: entry.birthDate ?? null,
        ok: entry.ok,
        eligible: entry.eligible ?? null,
        source: entry.source ?? null,
        message: entry.message ?? null,
        errorCode: entry.errorCode ?? null,
        errorMessage: entry.errorMessage ?? null,
      },
    });
  } catch (error) {
    console.error("insurance inquiry log failed", error);
  }
}