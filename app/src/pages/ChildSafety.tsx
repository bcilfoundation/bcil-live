// Public page (no sign-in needed): BCIL Foundation's child safety standards.
// Linked from Google Play's child safety declaration and the privacy policy.
export default function ChildSafety() {
  const base = import.meta.env.BASE_URL;
  return (
    <section className="view legal">
      <img src={`${base}logo-wordmark.webp`} alt="BCIL Foundation" style={{ height: 40, width: "auto", alignSelf: "flex-start" }} />
      <h1>Child safety standards</h1>
      <p className="muted">BCIL Foundation LBG · BCIL Foundation app and live.bcilfoundation.org · Last updated 4 December 2026</p>

      <p>BCIL Foundation works with students, some of them under 18. We do not tolerate child sexual abuse and exploitation (CSAE) of any kind in the BCIL Foundation app, on our website or at our programmes.</p>

      <h2>What is not allowed</h2>
      <ul>
        <li>Child sexual abuse material (CSAM) of any kind, including drawn or AI-generated material.</li>
        <li>Sexualising a child in any way, in messages, posts, comments, photos, video or live sessions.</li>
        <li>Grooming: building trust with a child in order to abuse or exploit them, including asking a child to keep a conversation secret or to move it to another app.</li>
        <li>Asking a child for sexual images, sending sexual content to a child, or threatening to share images of a child (sextortion).</li>
        <li>Trafficking, or arranging to meet a child for sexual purposes.</li>
      </ul>

      <h2>How we keep members safe</h2>
      <ul>
        <li><b>Reporting:</b> any member can report a message, post or person in the app. Reports go to the BCIL Foundation safety team.</li>
        <li><b>Blocking:</b> members can block anyone, which stops that person contacting them.</li>
        <li><b>Moderation:</b> moderators review reports, remove content that breaks these standards and suspend or remove accounts.</li>
        <li><b>Live sessions:</b> sessions are hosted by BCIL Foundation staff or approved mentors, and members join with their own named accounts.</li>
        <li><b>Programmes:</b> mentors and volunteers who work with students are expected to follow these standards in person and online.</li>
      </ul>

      <h2>What we do when we find abuse</h2>
      <p>We remove the content and the account straight away, keep the records needed for an investigation, and report it to the relevant authorities. In Ghana this includes the Ghana Police Service (Cybercrime Unit and the Domestic Violence and Victims Support Unit) and the Cyber Security Authority. Where required, we also report to the National Center for Missing &amp; Exploited Children (NCMEC) and other national authorities. We comply with the child protection laws that apply to us, including Ghana's Cybersecurity Act, 2020 (Act 1038) and Children's Act, 1998 (Act 560).</p>

      <h2>Report a concern</h2>
      <p>Use <b>Report</b> in the app, or email <a href="mailto:info@bcilfoundation.org?subject=Child%20safety%20concern">info@bcilfoundation.org</a> with "Child safety" in the subject. Our child safety contact is Solomon Agbesi, founder of BCIL Foundation. If a child is in immediate danger, contact the police first (in Ghana, call 191 or 112).</p>

      <p className="muted small">See also our <a href={`${base}privacy`}>privacy policy</a>.</p>
    </section>
  );
}
