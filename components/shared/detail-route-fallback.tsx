export function DetailRouteFallback() {
  return (
    <main aria-busy="true" className="min-h-screen bg-gray-50 px-4 py-8 dark:bg-[#111418] sm:px-6">
      <div aria-hidden="true" className="mx-auto max-w-7xl space-y-6 motion-safe:animate-pulse">
        <div className="mx-auto h-9 w-48 rounded-md bg-gray-200 dark:bg-[#2a3038]" />
        <div className="min-h-48 rounded-lg border border-gray-200 bg-white dark:border-[#2a3038] dark:bg-[#181c21]" />
      </div>
    </main>
  );
}
