"use client";

import { useState } from "react";
import Image from "next/image";

export function Gallery({ images, alt }: { images: string[]; alt: string }) {
  const [active, setActive] = useState(0);
  if (images.length === 0) {
    return <div className="flex aspect-square items-center justify-center rounded-[2rem] bg-ivory text-muted">Görsel yok</div>;
  }
  return (
    <div>
      <div className="relative aspect-square overflow-hidden rounded-[2rem] bg-ivory">
        <Image
          key={images[active]}
          src={images[active]}
          alt={alt}
          fill
          priority
          sizes="(min-width: 1024px) 50vw, 100vw"
          className="object-contain p-8 mix-blend-multiply sm:p-12"
        />
      </div>
      {images.length > 1 && (
        <ul className="mt-3 grid grid-cols-5 gap-3 sm:grid-cols-6">
          {images.map((src, i) => (
            <li key={src}>
              <button
                type="button"
                onClick={() => setActive(i)}
                aria-label={`${i + 1}. görseli göster`}
                aria-current={i === active}
                className={`relative block aspect-square w-full cursor-pointer overflow-hidden rounded-xl bg-ivory transition-shadow ${
                  i === active ? "ring-2 ring-ink" : "ring-1 ring-line hover:ring-ink/40"
                }`}
              >
                <Image src={src} alt="" fill sizes="96px" className="object-contain p-2 mix-blend-multiply" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
