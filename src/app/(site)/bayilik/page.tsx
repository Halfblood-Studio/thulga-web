import type { Metadata } from "next";
import Link from "next/link";
import { Check } from "@/components/icons";
import { ApplicationForm } from "./application-form";

export const metadata: Metadata = {
  title: "Bayi başvurusu",
  description: "Thulga bayisi olun: size özel fiyatlarla çevrim içi sipariş verin.",
};

const BENEFITS = [
  "Bayi sınıfınıza özel fiyat listesi",
  "Sipariş tutarına göre ek iskonto",
  "Güncel stok bilgisi",
  "Sipariş ve kargo takibi",
];

export default function DealershipPage() {
  return (
    <div className="container-page grid gap-12 py-12 sm:py-20 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
      <div>
        <p className="eyebrow">Bayilik</p>
        <h1 className="display mt-4 text-4xl leading-tight sm:text-5xl">Thulga bayisi olun.</h1>
        <p className="mt-5 text-lg leading-relaxed text-muted">
          Formu doldurun, başvurunuzu inceleyelim. Hesabınız onaylandığında fiyatlarınızı görür ve sipariş vermeye
          başlarsınız.
        </p>
        <ul className="mt-8 space-y-3">
          {BENEFITS.map((b) => (
            <li key={b} className="flex items-center gap-3 font-medium">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ink text-ivory">
                <Check width={15} height={15} />
              </span>
              {b}
            </li>
          ))}
        </ul>
        <p className="mt-10 text-[0.95rem] text-muted">
          Zaten bayimiz misiniz?{" "}
          <Link href="/giris" className="link">
            Giriş yapın
          </Link>
        </p>
      </div>
      <div className="card p-6 sm:p-9">
        <ApplicationForm />
      </div>
    </div>
  );
}
