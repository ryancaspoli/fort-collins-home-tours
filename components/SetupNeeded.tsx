export default function SetupNeeded() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6">
      <div className="rounded-2xl bg-white p-6 shadow-sm">
        <h1 className="text-xl font-bold">Almost there</h1>
        <p className="mt-2 text-[15px] text-gray-600">
          The app isn&apos;t connected to its database yet. In Vercel, add the two settings
          <code className="mx-1 rounded bg-gray-100 px-1 text-[13px]">NEXT_PUBLIC_SUPABASE_URL</code>
          and
          <code className="mx-1 rounded bg-gray-100 px-1 text-[13px]">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>
          then redeploy. The README has step-by-step instructions.
        </p>
      </div>
    </main>
  );
}
