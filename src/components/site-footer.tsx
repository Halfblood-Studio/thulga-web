import Link from "next/link";
import { cacheLife } from "next/cache";
import { getSettings, whatsappLink } from "@/lib/settings";
import { Logo } from "./site-header";
import { WhatsApp } from "./icons";

export async function SiteFooter() {
  "use cache";
  cacheLife("hours");
  const { contact } = await getSettings();
  const year = new Date().getFullYear();
  return (
    <footer className="mt-auto bg-ink text-ivory">
      <div className="container-page grid gap-10 py-14 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <Logo tone="light" className="h-6 w-auto" />
          <p className="mt-5 max-w-sm text-[0.95rem] leading-relaxed text-ivory/70">
            Motosiklet kaskı, ekipman ve aksesuarlarında yalnızca bayilere satış yapan toptan tedarikçi.
          </p>
        </div>
        <div>
          <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-ivory/50">Site</h2>
          <ul className="mt-4 space-y-2.5 text-[0.95rem]">
            <li><Link href="/urunler" className="text-ivory/85 hover:text-white">Ürünler</Link></li>
            <li><Link href="/bayilik" className="text-ivory/85 hover:text-white">Bayi başvurusu</Link></li>
            <li><Link href="/giris" className="text-ivory/85 hover:text-white">Bayi girişi</Link></li>
            <li><Link href="/iletisim" className="text-ivory/85 hover:text-white">İletişim</Link></li>
          </ul>
        </div>
        <div>
          <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-ivory/50">İletişim</h2>
          <ul className="mt-4 space-y-2.5 text-[0.95rem] text-ivory/85">
            {contact.phone && <li><a href={`tel:${contact.phone.replace(/[^\d+]/g, "")}`} className="hover:text-white">{contact.phone}</a></li>}
            {contact.email && <li><a href={`mailto:${contact.email}`} className="hover:text-white">{contact.email}</a></li>}
            {contact.address && <li className="text-ivory/70">{contact.address}</li>}
            {contact.whatsapp && (
              <li className="pt-2">
                <a href={whatsappLink(contact.whatsapp)} target="_blank" rel="noopener noreferrer" className="btn btn-light btn-sm">
                  <WhatsApp width={18} height={18} /> WhatsApp ile yazın
                </a>
              </li>
            )}
            {!contact.phone && !contact.email && !contact.whatsapp && (
              <li><Link href="/iletisim" className="hover:text-white">İletişim sayfası</Link></li>
            )}
          </ul>
        </div>
      </div>
      <div className="border-t border-ivory/10">
        <div className="container-page flex flex-wrap items-center justify-between gap-2 py-5 text-sm text-ivory/50">
          <p>© {year} Thulga. Tüm hakları saklıdır.</p>
          <p>Satışlarımız yalnızca kayıtlı bayilere yapılır.</p>
        </div>
      </div>
    </footer>
  );
}

// Her sayfada sağ altta duran WhatsApp düğmesi; numara girilmemişse görünmez.
export async function WhatsAppButton() {
  "use cache";
  cacheLife("hours");
  const { contact } = await getSettings();
  if (!contact.whatsapp) return null;
  return (
    <a
      href={whatsappLink(contact.whatsapp)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="WhatsApp ile yazın"
      className="fixed bottom-5 right-5 z-50 flex h-14 items-center gap-2 rounded-full bg-[#1f8f4e] px-5 font-semibold text-white shadow-lg transition-transform hover:scale-[1.03]"
    >
      <WhatsApp width={24} height={24} />
      <span className="hidden sm:inline">WhatsApp</span>
    </a>
  );
}
