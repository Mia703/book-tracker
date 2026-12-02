import { renderAppIcon } from "@/lib/app-icon";

const SIZES = ["192", "512", "maskable-512"];

export function generateStaticParams() {
  return SIZES.map((size) => ({ size }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ size: string }> }) {
  const { size } = await params;
  if (!SIZES.includes(size)) return new Response("Not found", { status: 404 });
  return renderAppIcon(size === "192" ? 192 : 512, { padded: size.startsWith("maskable") });
}
