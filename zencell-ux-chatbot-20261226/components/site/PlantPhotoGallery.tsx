import type { GalleryPhoto } from "@/lib/trust-settings";

/**
 * Renders real plant & team photos uploaded in CMS.
 * Strictly returns null until at least one photo has been uploaded.
 */
export function PlantPhotoGallery({
  photos,
  title = "Facility & Team",
}: {
  photos: GalleryPhoto[];
  title?: string;
}) {
  if (!photos || photos.length === 0) return null;

  return (
    <section className="section-shell py-12 sm:py-16">
      <div className="mb-6">
        <p className="eyebrow">Gallery</p>
        <h2 className="font-display mt-2 text-2xl font-semibold tracking-tight text-primary sm:text-3xl">
          {title}
        </h2>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {photos.map((photo, idx) => (
          <figure
            key={`${photo.url}-${idx}`}
            className="overflow-hidden rounded-xl border border-border/70 bg-card shadow-sm"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={photo.url}
              alt={photo.alt || "Zencell Healthcare facility"}
              loading="lazy"
              className="aspect-[4/3] w-full object-cover"
            />
            {photo.alt ? (
              <figcaption className="px-4 py-2.5 text-xs text-muted-foreground">
                {photo.alt}
              </figcaption>
            ) : null}
          </figure>
        ))}
      </div>
    </section>
  );
}
