// Invite-only sign-in (ADR 0003). The owner invites each tester from the Supabase dashboard;
// the invite email's link signs them in. After that, a tester asks for an email that carries
// both a link and a 6-digit code. Either one signs them in, so a link opened on another device
// or used up by a mail scanner is no problem. Public sign-up is off in the Supabase project, and
// shouldCreateUser: false asks Supabase never to make an account here, so an email that was
// never invited gets a plain "invite-only" answer.

import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
const supabase = url && key ? createClient(url, key) : null;

const dialog = document.getElementById('sign-in');
const emailForm = document.getElementById('sign-in--email');
const codeForm = document.getElementById('sign-in--code');
const address = document.getElementById('sign-in--address');
const token = document.getElementById('sign-in--token');
const status = document.getElementById('sign-in--status');
const corner = document.getElementById('corner');
const account = document.getElementById('account');
const accountMenu = document.getElementById('account-menu');
const accountEmail = document.getElementById('account-email');

const INVITE_ONLY = 'fCrit is invite-only, and this email has no invite. If you expected one, check the address or ask the person who told you about fCrit.';

function say(text, isError = false) {
    status.textContent = text;
    status.classList.toggle('is-error', isError);
}

function askForEmail() {
    codeForm.hidden = true;
    emailForm.hidden = false;
    token.value = '';
    say('');
    address.focus();
}

// Supabase answers "Signups not allowed for otp" (code otp_disabled) for an email it doesn't know.
const isUninvited = (error) => error.code === 'otp_disabled' || /signups? not allowed/i.test(error.message);

emailForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    say('Sending…');
    const { error } = await supabase.auth.signInWithOtp({
        email: address.value.trim(),
        options: { shouldCreateUser: false, emailRedirectTo: window.location.origin },
    });
    if (error) {
        say(isUninvited(error) ? INVITE_ONLY : `The email could not be sent: ${error.message}`, true);
        return;
    }
    emailForm.hidden = true;
    codeForm.hidden = false;
    say('');
    token.focus();
});

codeForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    say('Checking…');
    const { error } = await supabase.auth.verifyOtp({ email: address.value.trim(), token: token.value.trim(), type: 'email' });
    if (error) say('That code did not work. Codes last an hour and work once; ask for a new email if this one is old.', true);
});

dialog.addEventListener('cancel', (e) => e.preventDefault()); // Escape does not skip signing in
document.getElementById('sign-in--restart').addEventListener('click', askForEmail);

// ---------- the account menu ----------

function setMenuOpen(open) {
    accountMenu.hidden = !open;
    account.setAttribute('aria-expanded', String(open));
}

account.addEventListener('click', () => setMenuOpen(accountMenu.hidden));
document.addEventListener('pointerdown', (e) => {
    if (!accountMenu.contains(e.target) && !account.contains(e.target)) setMenuOpen(false);
}, true); // circles and bubbles stop a press from reaching the page
document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || accountMenu.hidden) return;
    if (accountMenu.contains(document.activeElement)) account.focus();
    setMenuOpen(false);
});
document.getElementById('sign-out').addEventListener('click', () => {
    setMenuOpen(false);
    supabase.auth.signOut();
});

/** The signed-in session's access token, refreshed if it has expired; null when signed out. */
export async function accessToken() {
    const { data } = await supabase.auth.getSession();
    return data.session?.access_token ?? null;
}

/**
 * Call onSignedIn() when a tester signs in (or arrives signed in, or from an email link), and
 * onSignedOut() when they sign out; the sign-in dialog shows while signed out.
 */
export function watchSession({ onSignedIn, onSignedOut }) {
    if (!supabase) {
        dialog.showModal();
        emailForm.hidden = true;
        say('Sign-in is not set up: VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are missing from this build.', true);
        return;
    }
    let signedIn = null;
    supabase.auth.onAuthStateChange((event, session) => {
        const now = Boolean(session);
        accountEmail.textContent = session?.user.email ?? '';
        if (now === signedIn) return; // token refreshes and repeats
        signedIn = now;
        corner.hidden = !now;
        setMenuOpen(false);
        if (now) {
            dialog.close();
            // Supabase calls back inside its own lock; leave it before calling the server.
            setTimeout(onSignedIn, 0);
        } else {
            if (!dialog.open) dialog.showModal();
            askForEmail();
            onSignedOut();
        }
    });
}
