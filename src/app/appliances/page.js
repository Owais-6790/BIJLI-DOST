import Header from "@/components/Header";
import ApplianceModule from "@/components/ApplianceModule";

export default function AppliancesPage() {
  return (
    <>
      <Header
        title="Appliance Consumption"
        subtitle="Estimated monthly units breakdown"
        showBack
      />
      <main className="flex-1 px-4 py-4 flex flex-col gap-4">
        <ApplianceModule />
      </main>
    </>
  );
}
