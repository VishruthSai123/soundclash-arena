import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { Swords } from "lucide-react";

export const Route = createFileRoute("/battles")({
  head: () => ({ meta: [{ title: "Battles — SoundClash" }, { name: "description", content: "Live music battles on SoundClash." }] }),
  component: Battles,
});

function Battles() {
  return (
    <AppShell>
      <div className="px-4 lg:px-8 py-6 max-w-5xl mx-auto">
        <header className="mb-8">
          <h1 className="text-3xl font-display font-bold flex items-center gap-3"><Swords className="h-7 w-7 text-primary" /> Battles</h1>
          <p className="mt-2 text-muted-foreground">Head-to-head music challenges. Vote for the winner.</p>
        </header>

        <div className="card-surface p-12 text-center">
          <p className="text-muted-foreground">Battle arena coming in the next build phase — schema is ready, UI is next.</p>
        </div>
      </div>
    </AppShell>
  );
}
