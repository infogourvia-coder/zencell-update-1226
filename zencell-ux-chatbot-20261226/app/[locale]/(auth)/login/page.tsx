import type { Metadata } from "next";
import Image from "next/image";
import { LoginComponent } from "../sign-in/components/LoginComponent";

export const metadata: Metadata = {
  title: "Sign in | Zencell Healthcare",
  robots: {
    index: false,
    follow: false,
  },
};

const LoginPage = async () => {
  return (
    <div className="w-full max-w-md">
      <div className="mb-8 flex flex-col items-center text-center">
        <Image
          src="/zencell-logo.png"
          alt="Zencell Healthcare"
          width={180}
          height={56}
          priority
          className="mb-6 h-14 w-auto"
        />
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-muted-foreground">
          Zencell Healthcare
        </p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-foreground">
          Sign in to {process.env.NEXT_PUBLIC_APP_NAME || "Zencell CRM"}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Secure access for your team.
        </p>
      </div>
      <LoginComponent />
    </div>
  );
};

export default LoginPage;
