import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Bayi girişi" };

export default function LoginPage({ searchParams }: PageProps<"/giris">) {
  return (
    <div className="container-page flex justify-center py-14 sm:py-24">
      <div className="w-full max-w-md">
        <h1 className="display text-4xl">Bayi girişi</h1>
        <p className="mt-3 text-muted">Fiyatlarınızı görmek ve sipariş vermek için giriş yapın.</p>
        <div className="card mt-8 p-6 sm:p-8">
          <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-ivory" />}>
            {searchParams.then((sp) => (
              <LoginForm next={typeof sp.sonra === "string" ? sp.sonra : undefined} />
            ))}
          </Suspense>
        </div>
        <p className="mt-6 text-center text-[0.95rem] text-muted">
          Henüz bayimiz değil misiniz?{" "}
          <Link href="/bayilik" className="link">
            Başvuru yapın
          </Link>
        </p>
      </div>
    </div>
  );
}
