export const metadata = { title: "Data deletion" };

export default async function DataDeletionPage({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const { code } = await searchParams;
  return (
    <main className="flex flex-col gap-4 p-6 text-sm leading-6">
      <h1 className="text-2xl font-semibold">Data deletion</h1>
      {code ? (
        <p>Your deletion request was received and processed. Confirmation code: <strong>{code}</strong></p>
      ) : (
        <p>Removing this app from your Instagram account (Settings, Website permissions, Apps and websites) deletes the data we hold for that account. You can also message the account and ask us to delete your conversation data.</p>
      )}
    </main>
  );
}
