import Link from "next/link";
import { BrandEmblem } from "@/components/BrandEmblem";

export default function NotFoundPage() {
  return (
    <div className="min-h-screen bg-[#080B08] text-[#F1F2E9] flex flex-col items-center justify-center p-6 text-center space-y-5">
      <BrandEmblem size={44} animated={false} />
      <div className="space-y-2 max-w-md">
        <div className="font-mono text-xs uppercase tracking-[0.18em] text-[#B4D477]">404</div>
        <h1 className="font-display text-2xl font-semibold">Page not found</h1>
        <p className="text-sm text-[#92998B]">The requested route does not exist.</p>
      </div>
      <Link
        href="/"
        className="px-4 py-2 rounded-lg bg-[#171E17] hover:bg-[#1D251D] border border-[rgba(180,195,155,0.24)] text-sm text-[#F1F2E9]"
      >
        Return Home
      </Link>
    </div>
  );
}
