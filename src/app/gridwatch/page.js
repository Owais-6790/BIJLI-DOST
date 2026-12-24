import Header from "@/components/Header";
import GridWatchModule from "@/components/GridWatchModule";

export default function GridWatchPage() {
  return (
    <>
      <Header
        title="GridWatch"
        subtitle="Community electricity reports"
        showBack
      />
      <main className="flex-1 px-4 py-4 flex flex-col gap-4">
        <GridWatchModule />
      </main>
    </>
  );
}
