export const metadata = { title: "Privacy policy" };

export default function PrivacyPage() {
  return (
    <main className="flex flex-col gap-4 p-6 text-sm leading-6">
      <h1 className="text-2xl font-semibold">Privacy policy</h1>
      <p>This is an internal tool used by our agency to answer Instagram comments and messages for accounts we manage.</p>
      <h2 className="text-lg font-semibold">What we collect</h2>
      <p>When you comment on, message, reply to or mention a connected Instagram account, we store your Instagram-scoped ID, username, name, the content of the interaction, and any details you choose to send us in the conversation (for example an email address or phone number).</p>
      <h2 className="text-lg font-semibold">How we use it</h2>
      <p>Only to reply to you, deliver what you asked for, and keep a record of the conversation. We only message people who contacted the account first. We do not sell or share this data.</p>
      <h2 className="text-lg font-semibold">Retention and deletion</h2>
      <p>Data is kept while the account is connected. To have your data deleted, message the account and ask, or see the <a href="/data-deletion" className="underline">data deletion page</a>.</p>
    </main>
  );
}
