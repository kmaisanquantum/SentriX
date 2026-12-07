import { cn } from "@/lib/utils";

type Tone = "default" | "blue" | "green" | "amber" | "red" | "slate" | "purple";

const tones: Record<Tone, string> = {
  default: "bg-slate-100 text-slate-700",
  blue: "bg-blue-100 text-blue-700",
  green: "bg-emerald-100 text-emerald-700",
  amber: "bg-amber-100 text-amber-800",
  red: "bg-red-100 text-red-700",
  slate: "bg-slate-200 text-slate-700",
  purple: "bg-purple-100 text-purple-700",
};

export function Badge({
  children,
  tone = "default",
  className,
}: {
  children: React.ReactNode;
  tone?: Tone;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium", tones[tone], className)}>
      {children}
    </span>
  );
}

export function DemoBadge() {
  return (
    <span className="inline-flex items-center rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
      Demo
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, Tone> = {
    ACTIVE: "green",
    PENDING: "amber",
    SUSPENDED: "red",
    REJECTED: "red",
    INACTIVE: "slate",
    TRIAL: "blue",
    EXPIRED: "amber",
    CANCELLED: "slate",
    INVITED: "amber",
    CONFIGURED: "blue",
    CONNECTED: "green",
    NOT_CONFIGURED: "slate",
    ERROR: "red",
    OPEN: "amber",
    INVESTIGATING: "blue",
    RESOLVED: "green",
    CLOSED: "slate",
    LOW: "slate",
    MEDIUM: "blue",
    HIGH: "amber",
    CRITICAL: "red",
  };
  return <Badge tone={map[status] ?? "default"}>{status.replace(/_/g, " ")}</Badge>;
}
