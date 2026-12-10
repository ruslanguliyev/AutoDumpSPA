'use client';

export default function RouteError({ error }: { error: Error & { digest?: string } }) {
  return (
    <div className="w-full px-4 py-10">
      <div className="mx-auto w-full max-w-[1280px]">
        <div className="rounded-2xl border border-destructive/20 bg-destructive/10 p-6 text-sm text-destructive">
          <div className="font-semibold">Something went wrong</div>
          <div className="mt-1">{error.message || 'Please try again later.'}</div>
        </div>
      </div>
    </div>
  );
}
