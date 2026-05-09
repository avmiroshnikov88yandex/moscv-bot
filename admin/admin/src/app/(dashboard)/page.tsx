import { SectionCards } from "@/components/section-cards";
import DashboardPage from "./dashboard";

export default function Page() {
  return (
    <div className="flex flex-col gap-6">
      <SectionCards />
      <div className="px-4 lg:px-6">
        <DashboardPage />
      </div>
    </div>
  );
}
