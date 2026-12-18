import type { Metadata } from "next";
import Link from "next/link";
import { cacheLife } from "next/cache";
import { getSettings, whatsappLink } from "@/lib/settings";
import { Phone, WhatsApp } from "@/components/icons";

export const metadata: Metadata = { title: "İletişim" };

export default async function ContactPage() {
  "use cache";
  cacheLife("hours");
  const { contact } = await getSettings();
  const hasAny = contact.phone || contact.whatsapp || contact.email || contact.address;
  return (
    <div className="container-page py-12 sm:py-20">
      <p className="eyebrow">İletişim</p>
      <h1 className="display mt-4 max-w-2xl text-4xl leading-tight sm:text-5xl">Size nasıl yardımcı olabiliriz?</h1>
      <p className="mt-5 max-w-xl text-lg text-muted">Ürünler, bayilik ve siparişlerinizle ilgili her konuda bize ulaşın.</p>

      {hasAny ? (
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {contact.whatsapp && (
            <a href={whatsappLink(contact.whatsapp)} target="_blank" rel="noopener noreferrer" className="rounded-2xl bg-ink p-7 text-ivory transition-colors hover:bg-ink-soft">
              <WhatsApp width={28} height={28} />
              <p className="mt-5 text-sm text-ivory/60">WhatsApp</p>
              <p className="mt-1 text-xl font-bold">{contact.whatsapp}</p>
              <p className="mt-3 text-sm text-ivory/70">En hızlı yanıt için yazın.</p>
            </a>
          )}
          {contact.phone && (
            <a href={`tel:${contact.phone.replace(/[^\d+]/g, "")}`} className="card p-7 transition-colors hover:border-ink">
              <Phone width={28} height={28} />
              <p className="mt-5 text-sm text-muted">Telefon</p>
              <p className="mt-1 text-xl font-bold">{contact.phone}</p>
            </a>
          )}
          {(contact.email || contact.address) && (
            <div className="card p-7">
              {contact.email && (
                <>
                  <p className="text-sm text-muted">E-posta</p>
                  <a href={`mailto:${contact.email}`} className="link mt-1 block break-all text-lg">{contact.email}</a>
                </>
              )}
              {contact.address && (
                <>
                  <p className="mt-5 text-sm text-muted">Adres</p>
                  <p className="mt-1 font-medium">{contact.address}</p>
                </>
              )}
            </div>
          )}
        </div>
      ) : (
        <p className="mt-10 rounded-2xl bg-ivory p-7 text-muted">İletişim bilgilerimiz kısa süre içinde burada yer alacak.</p>
      )}

      <p className="mt-10 text-muted">
        Bayimiz olmak için <Link href="/bayilik" className="link">başvuru formunu</Link> doldurabilirsiniz.
      </p>
    </div>
  );
}
