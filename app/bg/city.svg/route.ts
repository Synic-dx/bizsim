import { citySvg } from "@/lib/city-svg";

// Built once at build time and cached hard: the landing background never changes between deploys.
export const dynamic = "force-static";

export function GET() {
  return new Response(citySvg(), {
    headers: { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=31536000, immutable" },
  });
}
