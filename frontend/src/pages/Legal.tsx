import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

const UPDATED = '21 December 2026';

function Paper({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="container page legal">
      <h1>{title}</h1>
      <p className="subtle">Last changed on {UPDATED}</p>
      {children}
    </div>
  );
}

/** Says what the code really does. When the site starts to store something new, it belongs in here too. */
export function Privacy() {
  return (
    <Paper title="Privacy policy">
      <p>Backend Playground is a free site for understanding code. This page says what it stores about you, and why. Nothing is sold, and there are no ads and no trackers.</p>
      <h2>Your account</h2>
      <p>Your name, your email address and, if you choose one, a password. The password is stored as a hash, so nobody can read it. You can add a profile picture.</p>
      <h2>Signing in with Google or GitHub</h2>
      <p>If you use one of these buttons, the site receives your name, your email address and the number of your account there. It uses them only to create your account and to recognise you the next time. It does not see your password, and it cannot read your Google files or your GitHub repositories.</p>
      <h2>What you put in</h2>
      <ul>
        <li>Projects you import. They are private to you unless you share a link. Values in <code>.env</code> files are removed before saving, and your code is never run.</li>
        <li>Your notes, your progress and your to-do list.</li>
        <li>Your public LeetCode name, if you connect it. The site then reads your public profile on leetcode.com.</li>
        <li>Messages from the contact form, with the name and email you type there. Only the owner of the site reads them.</li>
      </ul>
      <h2>What the site notes by itself</h2>
      <p>Which parts of the site you open, so the owner can see what is used. These visits are deleted after 90 days, and you can read your own list in Settings. Your internet address is used for a short time to stop password guessing and spam.</p>
      <h2>Cookies</h2>
      <p>One cookie keeps you logged in. Your browser also remembers small choices for this site, such as the theme and the last file you opened.</p>
      <h2>Other companies</h2>
      <p>The site and its database run at hosting companies, which store the data for it. If the owner has switched on AI explanations and you ask for one, the file you ask about is sent to the AI company, Anthropic or Google. Emails such as a password reset go through a mail company.</p>
      <h2>Deleting your data</h2>
      <p>You can delete your projects and to-dos and disconnect LeetCode yourself at any time. To have your whole account deleted, or to ask what is stored about you, <Link className="link" to="/#contact">write to the owner</Link>.</p>
    </Paper>
  );
}

export function Terms() {
  return (
    <Paper title="Terms of service">
      <p>By using Backend Playground you agree to these few rules.</p>
      <h2>What you may do</h2>
      <p>Use the site for free to learn, and to read and compare projects. You keep all rights to what you import.</p>
      <h2>What you may not do</h2>
      <ul>
        <li>Import code that you are not allowed to have or to share.</li>
        <li>Attack or overload the site, or try to get at the data of other people.</li>
        <li>Use the contact form or shared links for spam or harmful content.</li>
      </ul>
      <p>An account that breaks these rules can be switched off.</p>
      <h2>No guarantee</h2>
      <p>The site explains code automatically and can be wrong. It is offered as it is: it may change, be offline or stop, so keep your own copy of your projects.</p>
      <h2>Your data</h2>
      <p>The <Link className="link" to="/privacy">privacy policy</Link> says what is stored. For questions, <Link className="link" to="/#contact">write to the owner</Link>.</p>
    </Paper>
  );
}
