import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { formatPercent, formatRate, formatTry } from "@/lib/money";
import { getDiscountTiers, getSettings } from "@/lib/settings";
import { removeDiscountTierAction } from "@/actions/admin";
import { formatDate } from "@/components/order-view";
import { ContactForm, DiscountTierForm, RateForm } from "./settings-forms";

export const metadata: Metadata = { title: "Ayarlar" };

// Panel sayfaları hızlı yüklenir; bekleme iskeleti göstermek yerine yeni sayfa hazır olana dek eskisi ekranda kalır.
// (İskelet gösterilince React onu en az ~300 ms tutar; bu her geçişte gereksiz bir gecikme yaratıyordu.)
export const instant = false;

export default async function AdminSettings() {
  await requireAdmin();
  const [settings, tiers] = await Promise.all([getSettings(), getDiscountTiers()]);

  return (
    <div className="max-w-3xl">
      <h1 className="display text-4xl">Ayarlar</h1>

      <section className="card mt-8 p-6 sm:p-8">
        <h2 className="text-xl font-bold">Döviz kuru</h2>
        <p className="mt-1 text-[0.95rem] text-muted">
          Bayi fiyatları USD’dir; TL karşılıkları ve iskonto basamakları bu kurla hesaplanır. Harem Altın’daki USD satış
          fiyatını girin.
        </p>
        <p className="mt-4 text-[0.95rem]">
          Yürürlükteki kur:{" "}
          <strong className="tabular-nums">{settings.usdTryRate ? `1 USD = ${formatRate(settings.usdTryRate)} TL` : "girilmedi"}</strong>
          {settings.usdTryRateUpdatedAt && <span className="text-muted"> · {formatDate(new Date(settings.usdTryRateUpdatedAt))}</span>}
        </p>
        <div className="mt-5">
          <RateForm />
        </div>
      </section>

      <section className="card mt-6 p-6 sm:p-8">
        <h2 className="text-xl font-bold">Tutar iskontosu</h2>
        <p className="mt-1 text-[0.95rem] text-muted">
          Sipariş toplamı (TL) belirlediğiniz tutara ulaşınca oran otomatik uygulanır. Birden çok basamak varsa ulaşılan
          en yüksek basamak geçerlidir.
        </p>
        {tiers.length === 0 ? (
          <p className="mt-4 text-[0.95rem] text-muted">Tanımlı iskonto basamağı yok.</p>
        ) : (
          <ul className="mt-4 divide-y divide-line border-y border-line">
            {tiers.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-4 py-3 text-[0.95rem]">
                <span>
                  <strong className="tabular-nums">{formatTry(t.minTotalTryKurus)}</strong> ve üzeri →{" "}
                  <strong>{formatPercent(t.percentBp)}</strong> iskonto
                </span>
                <form action={removeDiscountTierAction}>
                  <input type="hidden" name="id" value={t.id} />
                  <button type="submit" className="cursor-pointer text-sm font-medium text-muted underline underline-offset-4 hover:text-danger">Kaldır</button>
                </form>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-5">
          <DiscountTierForm />
        </div>
      </section>

      <section className="card mt-6 p-6 sm:p-8">
        <h2 className="text-xl font-bold">İletişim bilgileri</h2>
        <p className="mt-1 text-[0.95rem] text-muted">Sitenin alt bölümünde ve iletişim sayfasında görünür. WhatsApp numarası girilince her sayfada WhatsApp düğmesi çıkar.</p>
        <div className="mt-5">
          <ContactForm contact={settings.contact} />
        </div>
      </section>
    </div>
  );
}
