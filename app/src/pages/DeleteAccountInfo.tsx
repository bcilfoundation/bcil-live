// Public page (no sign-in needed): how to delete a BCIL Foundation account.
// Linked from Google Play and the App Store as the account-deletion page.
export default function DeleteAccountInfo() {
  const base = import.meta.env.BASE_URL;
  return (
    <section className="view legal">
      <img src={`${base}logo-wordmark.webp`} alt="BCIL Foundation" style={{ height: 40, width: "auto", alignSelf: "flex-start" }} />
      <h1>Delete your BCIL Foundation account</h1>
      <p className="muted">BCIL Foundation LBG · BCIL Foundation app (org.bcilfoundation.live)</p>

      <h2>In the app</h2>
      <ol>
        <li>Sign in to the BCIL Foundation app or live.bcilfoundation.org.</li>
        <li>Open <b>Settings › Privacy and security › Delete my account</b>.</li>
        <li>Type DELETE and tap <b>Delete my account</b>. Your account is deleted straight away.</li>
      </ol>
      <p><a className="btn primary" href={`${base}settings/delete`}>Sign in and delete my account</a></p>

      <h2>By email</h2>
      <p>If you can't sign in, email <a href="mailto:info@bcilfoundation.org?subject=Delete%20my%20BCIL%20Foundation%20account">info@bcilfoundation.org</a> from the email address on your account (or tell us the phone number you sign in with). We'll confirm it's you and delete the account within 7 days.</p>

      <h2>What is deleted</h2>
      <ul>
        <li>Your account, name, email or phone sign-in, profile photo and bio</li>
        <li>Your chat and direct messages, comments, statuses, group posts and photos</li>
        <li>Friends, saved talks, notes, listening history, Plan 2027 and Meet Solomon requests</li>
      </ul>

      <h2>What is kept</h2>
      <ul>
        <li><b>Gift and payment records</b> (amount, date, purpose), for the foundation's financial accounts. They are no longer linked to you.</li>
        <li><b>Event registrations and form answers</b>, for attendance numbers. Your name, email and phone are removed from them.</li>
      </ul>
      <p className="muted small">Deletion is permanent and can't be undone. See our <a href={`${base}privacy`}>privacy policy</a> for more.</p>
    </section>
  );
}
