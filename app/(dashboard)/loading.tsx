/** Skeleton while the logged-in section resolves. */
export default function DashboardLoading() {
  return (
    <div className="flex flex-1 flex-col gap-4 px-4 py-6 sm:px-8 sm:py-8">
      <div className="h-8 w-36 animate-pulse rounded-md bg-wash" />
      <div className="h-4 w-64 max-w-full animate-pulse rounded-md bg-wash" />
      <div className="mt-2 h-36 w-full animate-pulse rounded-lg bg-wash" />
    </div>
  );
}
