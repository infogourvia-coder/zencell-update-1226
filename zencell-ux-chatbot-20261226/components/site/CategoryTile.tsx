import Link from "next/link";
import Image from "next/image";
import { ArrowRight, type LucideIcon } from "lucide-react";
import { GlassCardMotion } from "./SiteMotion";

type CategoryTileProps = {
  href: string;
  title: string;
  subtitle: string;
  imageSrc?: string;
  imageAlt?: string;
  icon: LucideIcon;
  accent?: "teal" | "blue" | "gold";
};

const ACCENT_RING = {
  teal: "group-hover:border-[#12919E]/45",
  blue: "group-hover:border-[#3B7FC4]/45",
  gold: "group-hover:border-[#C9A968]/60",
};

export function CategoryTile({
  href,
  title,
  subtitle,
  imageSrc,
  imageAlt,
  icon: Icon,
  accent = "teal",
}: CategoryTileProps) {
  return (
    <GlassCardMotion className="h-full">
      <Link
        href={href}
        className={`glass-card group flex h-full flex-col overflow-hidden border border-[#0B1F3A]/10 transition-colors ${ACCENT_RING[accent]}`}
      >
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-gradient-to-br from-[#eaf4f6] via-[#f5f9fa] to-[#edf3fa]">
          {imageSrc ? (
            <Image
              src={imageSrc}
              alt={imageAlt || `${title} illustrative image`}
              fill
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
              className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
            />
          ) : (
            <div className="flex h-full items-center justify-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/85 text-[#0D727D] shadow-sm ring-1 ring-[#12919E]/20">
                <Icon className="h-8 w-8" aria-hidden="true" />
              </div>
            </div>
          )}
          <span className="absolute bottom-2 right-2 rounded-full bg-white/80 px-2.5 py-0.5 text-[10px] font-medium text-[#42546b] backdrop-blur-sm">
            Illustrative
          </span>
        </div>

        <div className="flex flex-1 flex-col p-5">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#12919E]/10 text-[#0D727D]">
              <Icon className="h-4 w-4" aria-hidden="true" />
            </span>
            <h3 className="text-lg font-semibold text-[#0B1F3A]">{title}</h3>
          </div>
          <p className="mt-2.5 flex-1 text-sm leading-6 text-[#42546b]">{subtitle}</p>
          <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-[#0D727D]">
            View list
            <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" aria-hidden="true" />
          </span>
        </div>
      </Link>
    </GlassCardMotion>
  );
}
