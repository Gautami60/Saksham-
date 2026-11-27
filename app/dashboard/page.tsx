import { AppShell } from "@/components/layout/AppShell";
import { CommandDashboardView } from "@/components/dashboard/CommandDashboardView";

export default function DashboardPage() {
  return (
    <AppShell>
      <CommandDashboardView />
    </AppShell>
  );
}

