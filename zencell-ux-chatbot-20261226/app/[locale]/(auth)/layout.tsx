import Image from "next/image";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import "@/app/[locale]/globals.css";
import { ThemeToggle } from "@/components/ThemeToggle";

type Props = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata(props: Props) {
  const params = await props.params;
  const { locale } = params;
  const t = await getTranslations({ locale, namespace: "RootLayout" });

  return {
    title: t("title"),
    description: t("description"),
    robots: {
      index: false,
      follow: false,
      googleBot: {
        index: false,
        follow: false,
      },
    },
  };
}

const AuthLayout = async ({ children }: { children: React.ReactNode }) => {
  const appName = process.env.NEXT_PUBLIC_APP_NAME || "Zencell CRM";

  return (
    <div className="flex min-h-screen w-full flex-col bg-background">
      <div className="flex w-full items-center justify-between px-6 py-5">
        <Link href="/" className="flex items-center gap-3">
          <Image
            src="/zencell-logo.png"
            alt="Zencell Healthcare logo"
            width={140}
            height={44}
            priority
            className="h-10 w-auto"
          />
          <span className="hidden text-sm font-semibold tracking-wide text-foreground sm:inline">
            {appName}
          </span>
        </Link>
        <ThemeToggle />
      </div>
      <div className="flex flex-1 items-center justify-center px-4 py-8">
        {children}
      </div>
      <footer className="px-6 py-5 text-center text-xs text-muted-foreground">
        © {new Date().getFullYear()} Zencell Healthcare Private Limited. All rights reserved.
      </footer>
    </div>
  );
};

export default AuthLayout;
