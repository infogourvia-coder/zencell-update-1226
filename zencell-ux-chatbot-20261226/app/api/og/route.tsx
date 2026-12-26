import { ImageResponse } from "next/og";
import fs from "fs";
import path from "path";

export async function GET(request: Request) {
  try {
    const fontPath = path.resolve("./public/Inter-Bold.ttf");
    const interExtrabold = fs.existsSync(fontPath) ? fs.readFileSync(fontPath) : undefined;
    const { searchParams } = new URL(request.url);

    const hasTitle = searchParams.has("title");
    const title = hasTitle
      ? searchParams.get("title")?.slice(0, 120)
      : "Zencell Healthcare";

    const hasDescription = searchParams.has("description");
    const description = hasDescription
      ? searchParams.get("description")?.slice(0, 160)
      : "Pharmaceutical manufacturing, PCD pharma franchise, and export enquiries.";

    return new ImageResponse(
      (
        <div
          tw="flex h-full w-full flex-col justify-between"
          style={{
            background: "linear-gradient(135deg, #0B1F3A 0%, #16365f 60%, #0B1F3A 100%)",
            color: "white",
            padding: "56px",
            fontFamily: "Inter",
          }}
        >
          <div tw="flex items-center">
            <div
              tw="flex h-16 w-16 items-center justify-center rounded-2xl"
              style={{ backgroundColor: "#F26522", color: "white", fontSize: 36, fontWeight: 800 }}
            >
              Z
            </div>
            <div tw="ml-5 flex flex-col">
              <div tw="text-4xl font-bold">Zencell Healthcare</div>
              <div tw="text-xl" style={{ color: "#d7e3f3" }}>Private Limited</div>
            </div>
          </div>

          <div tw="flex flex-col">
            <div tw="text-[64px] font-bold leading-tight">{title}</div>
            <div tw="mt-4 text-[30px]" style={{ color: "#d7e3f3", maxWidth: "900px" }}>
              {description}
            </div>
          </div>

          <div tw="flex items-center justify-between text-2xl" style={{ color: "#f8fafc" }}>
            <div tw="flex items-center">
              <div tw="mr-3 h-3 w-3 rounded-full" style={{ backgroundColor: "#F26522" }} />
              <span>Trusted. Secure. Healthcare-focused.</span>
            </div>
            <span style={{ color: "#F9B18F" }}>zencellhealthcare.com</span>
          </div>
        </div>
      ),
      {
        width: 1200,
        height: 630,
        ...(interExtrabold
          ? {
              fonts: [
                {
                  name: "Inter",
                  data: interExtrabold,
                  style: "normal",
                  weight: 800,
                },
              ],
            }
          : {}),
      }
    );
  } catch (error: unknown) {
    return new Response("Failed to generate OG image", { status: 500 });
  }
}
