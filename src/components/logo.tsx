import { WalletCards } from "lucide-react";
import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "flex items-center gap-2 text-lg font-bold text-primary-foreground tracking-tighter",
        className
      )}
    >
      <div className="bg-primary-foreground/10 p-2 rounded-lg">
        <WalletCards className="h-5 w-5 text-primary-foreground" />
      </div>
    </div>
  );
}
