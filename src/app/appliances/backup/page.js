import Header from "@/components/Header";
import BackupPlannerModule from "@/components/BackupPlannerModule";

export default function BackupPlannerPage() {
  return (
    <>
      <Header
        title="Backup Planner"
        subtitle="Estimated battery / UPS runtime"
        showBack
        backHref="/appliances"
      />
      <main className="flex-1 px-4 py-4 flex flex-col gap-4">
        <BackupPlannerModule />
      </main>
    </>
  );
}
