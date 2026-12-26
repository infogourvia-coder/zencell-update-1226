import Link from "next/link";

export default function SiteNotFound() {
  return (
    <div className="bg-background">
      <div className="section-shell flex min-h-[60vh] flex-col items-start justify-center py-20">
        <p className="eyebrow">404</p>
        <h1 className="display-heading mt-4">Page not found</h1>
        <p className="lead-copy mt-4 max-w-xl">The page you requested does not exist or may have been moved.</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/" className="btn-primary">Go to homepage</Link>
          <Link href="/contact" className="btn-secondary">Contact us</Link>
        </div>
      </div>
    </div>
  );
}
