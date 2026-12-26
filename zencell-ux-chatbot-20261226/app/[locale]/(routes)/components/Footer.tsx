import getNextVersion from "@/actions/system/get-next-version";
import Link from "next/link";
import { version } from "@/package.json";

const Footer = async () => {
  const nextVersion = await getNextVersion().catch(() => "");
  const appName = process.env.NEXT_PUBLIC_APP_NAME || "Zencell CRM";
  return (
    <footer className="flex w-full flex-row items-center justify-between gap-4 p-5 text-xs text-muted-foreground">
      <div className="hidden md:flex">
        <Link href="/" className="hover:text-foreground transition-colors">
          {appName} v{version}
        </Link>
      </div>
      <div className="hidden items-center gap-2 md:flex">
        <span>© {new Date().getFullYear()} Zencell Healthcare Private Limited</span>
        <span className="text-muted-foreground/60">•</span>
        <span className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
          Next.js {nextVersion.substring(1, 7) || process.env.NEXT_PUBLIC_NEXT_VERSION}
        </span>
      </div>
    </footer>
  );
};

export default Footer;

