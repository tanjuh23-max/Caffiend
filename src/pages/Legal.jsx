const Mail = () => <a href="mailto:hello@cafify.app">hello@cafify.app</a>;

export const Privacy = () => (
  <article className="legal">
    <h1>Privacy</h1>
    <p className="soft">Updated 26 December 2026. Cafify is run from the UK. Questions: <Mail /></p>

    <h2>What stays on your device</h2>
    <p>Your drinks, times and settings are saved in your browser or installed app. If you don’t sign in, we never receive them.</p>

    <h2>What we receive</h2>
    <ul>
      <li><b>Visits.</b> A random ID for your device, the pages you open, actions such as logging or deleting a drink, the milligrams of a drink you log (not its name), and the site or link that brought you here. We use this to see whether Cafify works for people. It isn’t shared or used for adverts. You can switch it off under You, Count my visits, which also deletes the ID from your device.</li>
      <li><b>Your email,</b> if you sign in. We use it to send your sign-in code and find your purchase.</li>
      <li><b>Your drinks and settings,</b> if you have Pro and are signed in. This is your backup. It can include whether you’ve said you’re pregnant, your weight and your bedtime.</li>
      <li><b>Reminder times,</b> if you turn on reminders: your browser’s notification address, and when to send each message. Not your drinks.</li>
    </ul>

    <h2>Who helps us run it</h2>
    <ul>
      <li>Supabase stores the data above.</li>
      <li>Vercel hosts the site, and sees your IP address as any web host does.</li>
      <li>Stripe takes payments. We never see your card number.</li>
      <li>Resend delivers sign-in emails.</li>
      <li>Open Food Facts receives the barcode number when you scan a drink we don’t know.</li>
      <li>Apple, Google, Mozilla or Microsoft deliver reminders, depending on your browser.</li>
    </ul>
    <p>Some of these companies handle data outside the UK. There are no advertising or social media trackers.</p>

    <h2>Our reasons for using it</h2>
    <p>Visit counting rests on our legitimate interest in improving Cafify. Sign-in and Pro are needed to give you what you bought. Backing up health details, such as pregnancy, rests on your consent: you give it by turning that setting on while signed in to Pro, and withdraw it by turning it off or deleting your account.</p>

    <h2>How long we keep it</h2>
    <p>Backups last until you delete your account. Reminder times are removed within a day of being sent. Payment records are kept for as long as tax law requires. Earlier versions of Cafify asked for emails for a newsletter. To be removed from that list, email us.</p>

    <h2>Your choices</h2>
    <p>Under You, you can download your drinks, delete them, or delete your account and its backup. You can also ask us for a copy of your data, or to correct or erase it, at <Mail />. If you’re unhappy with how we handle it, you can complain to the <a href="https://ico.org.uk/make-a-complaint/">Information Commissioner’s Office</a>.</p>

    <h2>Children</h2>
    <p>Cafify isn’t meant for anyone under 16.</p>
  </article>
);

export const Terms = () => (
  <article className="legal">
    <h1>Terms</h1>
    <p className="soft">Updated 26 December 2026. Questions: <Mail /></p>
    <h2>Estimates, not medical advice</h2>
    <p>Cafify estimates caffeine from typical drink figures and average rates. Your real level may be higher or lower. It isn’t a medical device. Speak to a doctor, pharmacist or midwife about caffeine if you’re pregnant, take medicine or have a health condition. Don’t use Cafify to judge whether it’s safe to drive.</p>
    <h2>Pro</h2>
    <p>Pro costs £9.99, paid once through Stripe. It isn’t a subscription. It adds barcode scanning, full history on screen, and backup and sync. If you have an older monthly or yearly plan, it carries on as you bought it until you cancel.</p>
    <p>If Pro isn’t right for you, email <Mail /> within 14 days of paying and we’ll refund you. This doesn’t affect your rights under UK consumer law.</p>
    <h2>Using Cafify</h2>
    <p>Please don’t try to break it, overload it or get into other people’s accounts. We may change or close Cafify. If we close it, we’ll tell signed-in users first so they can download their data.</p>
    <h2>Our responsibility</h2>
    <p>We’re not responsible for losses we couldn’t reasonably have foreseen. Nothing here limits our responsibility where the law doesn’t allow it, including for death or injury caused by our negligence.</p>
    <h2>Law</h2>
    <p>The law of England and Wales applies. If you live elsewhere in the UK, you can also use your local courts.</p>
  </article>
);
