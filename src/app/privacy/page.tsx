export default function PrivacyPage() {
  const officer = process.env.INFORMATION_OFFICER_NAME || "ZIYAWA Information Officer";
  const email = process.env.INFORMATION_OFFICER_EMAIL || "privacy@ziyawa.co.za";
  const phone = process.env.INFORMATION_OFFICER_PHONE || "";

  return (
    <article className="prose max-w-3xl space-y-4 text-zinc-300">
      <h1 className="font-[family-name:var(--font-display)] text-3xl text-white">Privacy Policy</h1>
      <p>
        ZIYAWA processes personal information in line with the Protection of Personal Information Act 4 of 2013 (POPIA).
      </p>
      <h2 className="text-xl text-[var(--gold)]">What we collect and why</h2>
      <ul className="list-disc space-y-1 pl-5">
        <li>Account details (name, surname, email) to create and secure your profile.</li>
        <li>Club owner venue details (address, contacts, hours) to publish listings.</li>
        <li>Payment references from PayFast to activate and maintain subscriptions. Card data is processed by PayFast, not stored on ZIYAWA servers.</li>
        <li>Favorites so vibe seekers can return to saved venues.</li>
      </ul>
      <h2 className="text-xl text-[var(--gold)]">Consent</h2>
      <p>Registration requires an explicit consent checkbox before we process your information for account and platform purposes.</p>
      <h2 className="text-xl text-[var(--gold)]">Security safeguards</h2>
      <p>Passwords are hashed by Supabase Auth. Database access uses row-level security. Production traffic is served over HTTPS.</p>
      <h2 className="text-xl text-[var(--gold)]">Your rights</h2>
      <p>
        You may request access, correction, or deletion of your account. Email {email} to exercise data subject rights. We aim to respond within a reasonable period.
      </p>
      <h2 className="text-xl text-[var(--gold)]">Information Officer</h2>
      <p>
        {officer}
        <br />
        {email}
        {phone ? (
          <>
            <br />
            {phone}
          </>
        ) : null}
      </p>
      <h2 className="text-xl text-[var(--gold)]">Breach notification</h2>
      <p>
        Security incidents are logged in the admin breach workflow. Affected users will be notified as required by POPIA.
      </p>
    </article>
  );
}
