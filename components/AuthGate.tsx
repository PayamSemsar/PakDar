"use client";

import { HeartPulse } from "lucide-react";
import { useAuth } from "@/lib/auth";
import LoginScreen from "@/components/LoginScreen";

export default function AuthGate({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex items-center gap-2 text-sm text-slate-400">
          <HeartPulse className="h-5 w-5 text-brand-500" />
          در حال اتصال به سرور درمانگاه...
        </div>
      </div>
    );
  }

  if (!user) return <LoginScreen />;
  return <>{children}</>;
}
