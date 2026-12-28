import type { Metadata } from "next";
import { StatsDashboard } from "./StatsDashboard";

export const metadata: Metadata = {
  title: "Statistici live | LiberGent",
  description: "Vezi ce surse dau cele mai multe recomandări și câte oferte apar în căutările recente.",
};

export default function StatsPage() {
  return <StatsDashboard />;
}
