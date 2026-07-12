import Link from "next/link";
import { Icon } from "@/components/icons";

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-center">
      <div className="grid h-14 w-14 place-items-center rounded-full bg-muted text-muted-fg">
        <Icon.Search size={26} />
      </div>
      <h1 className="text-2xl font-semibold">Page not found</h1>
      <p className="max-w-sm text-muted-fg">The page you’re looking for doesn’t exist or may have been moved.</p>
      <Link href="/" className="btn-accent mt-2"><Icon.Dashboard size={16} /> Back to Dashboard</Link>
    </div>
  );
}
