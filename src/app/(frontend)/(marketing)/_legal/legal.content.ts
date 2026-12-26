import { profile } from "@/features/developer/content/profile";

/**
 * LEGAL-01: the Privacy policy (`/privacy`) and Terms of use (`/terms`), in code like `/pricing`. FEAT-04c adds the
 * data deletion instructions (`/data-deletion`, the User Data Deletion URL Facebook Login asks for).
 * Written from what the app actually stores and sends (BE entities, account deletion and purge, Brevo email,
 * Vercel Blob uploads, tokens, project chat, hosting). Rence approved the wording on Dec 24, so `LEGAL_DRAFT` is
 * off; set it to true to show the draft note again while a change is reviewed. It is not legal advice.
 */
export const LEGAL_DRAFT = false;

export const LEGAL_UPDATED = "December 26, 2026";

/** Where privacy and account questions go (the same address the `/developer` page already shows). */
export const LEGAL_CONTACT = profile.email;

export interface LegalSection {
  heading: string;
  paras?: string[];
  list?: string[];
  /** Paragraphs after the list. */
  after?: string[];
}

export interface LegalDoc {
  path: "/privacy" | "/terms" | "/data-deletion";
  title: string;
  description: string;
  lede: string;
  sections: LegalSection[];
}

export const LEGAL_DRAFT_NOTE = "Draft. This text is still being reviewed and may change.";

export const privacy: LegalDoc = {
  path: "/privacy",
  title: "Privacy policy",
  description: "What Get It Done stores about you, why, who helps run it, and how to delete your account.",
  lede: "Get It Done is a small, free task tracker run by one developer. This page says what it keeps about you and what it does with it.",
  sections: [
    {
      heading: "What we collect",
      list: [
        "Your account: your full name, username, email address and a hashed password. We never see or store your password in plain text.",
        "What you put in the app: projects, tasks, subtasks, repeating tasks, board filters, focus sessions and your Bulletin layout.",
        "Images you upload to your Bulletin (stickers and backgrounds), with their size and dimensions.",
        "Messages you send in a shared project's chat, and which messages you have read.",
        "Your settings: theme, sounds, notification choices, time zone and dashboard mode.",
        "Sign-in records: when you last signed in, failed sign-in attempts, and for each signed-in session the IP address it started from and whether you chose to stay signed in.",
        "Security codes: hashed recovery codes, password reset links and email confirmation links, which expire.",
        "Access tokens you create for tools and AI assistants (personal access tokens and connector sign-ins), stored hashed.",
        "Points and awards the app gives you, and in-app notifications.",
        "Usage records: how you signed up (email, Google, Discord or Facebook), the campaign tag of the link you came from if it had one, and the last day you used the app (a date, no time).",
      ],
      after: ["We don't ask for your phone number, address, birthday or payment details. There are no ads and no advertising trackers."],
    },
    {
      heading: "Why we use it",
      list: [
        "To run your account and show you your own tasks, projects and stats.",
        "To share a project with the people you invite, and show them its tasks and chat.",
        "To send emails you ask for: password reset links and email confirmation links.",
        "To keep accounts safe: sign-in limits, rate limits per IP address, and ending sessions you sign out of.",
        "To fix problems: the servers keep short technical logs of requests and errors.",
        "To understand how the app is used as a whole: we count things like signups per day, how many people used it, and which features are used. These are totals only: nobody looking at them sees who did what, and they never include what you write in the app.",
        "To keep pages fast: each visit reports how quickly the page loaded and responded, with the page's address and a speed rating only, nothing about who you are. These numbers go to the website's logs on Vercel.",
      ],
      after: ["We don't sell your data, and we don't use it to train AI models."],
    },
    {
      heading: "Who helps run Get It Done",
      paras: ["These services store or handle your data for us, only to run the app:"],
      list: [
        "Vercel: hosts the website and stores your Bulletin uploads (Vercel Blob).",
        "Render: runs the app's server (the API).",
        "Neon: hosts the database that holds your account and your tasks.",
        "Brevo: sends the app's emails. Brevo may record whether an email was opened or a link was clicked.",
      ],
      after: ["Their servers may be outside your country."],
    },
    {
      heading: "Images you upload",
      paras: [
        "Bulletin stickers and backgrounds are stored at a web address that is hard to guess but not password protected. Anyone who has that exact address can open the image. Don't upload anything private.",
      ],
    },
    {
      heading: "Signing in with Google, Discord or Facebook",
      paras: [
        "If you sign in with Google, Discord or Facebook, that service tells us your account ID there, your name and your email address (if it shares one). We use them only to sign you in and to fill in a new account. We don't get your password there, your contacts or your posts, and we never post anything for you.",
        "You can disconnect these sign-ins in Settings, under Connected accounts. How to delete your account and what we got from them is on the Data deletion page (/data-deletion).",
      ],
    },
    {
      heading: "Tools and AI assistants you connect",
      paras: [
        "If you create an access token or connect an AI assistant to your account, that tool can read and change your tasks and projects as you allowed it. What the tool does with that data is covered by its own privacy policy. You can revoke tokens and connections in Settings at any time.",
      ],
    },
    {
      heading: "Cookies and local storage",
      paras: [
        "We use only the cookies the app needs: two sign-in cookies that keep you signed in, and one that remembers your theme. The browser also keeps some app state on your device, such as a running focus timer and, if you arrived from a campaign link, its tag for 30 days. There are no analytics or advertising cookies.",
      ],
    },
    {
      heading: "How long we keep it",
      list: [
        "Your data stays while your account exists.",
        "When you delete your account in Settings, you are signed out everywhere, your tokens and connections are revoked, and you leave every shared project (tasks assigned to you there go to the project's owner). 30 days later the account and everything it owns are deleted for good. Until then, your email and username stay taken.",
        "Expired sign-in sessions and expired password reset links are removed automatically.",
        "Messages you sent in someone else's project are deleted with the account, at the end of those 30 days.",
      ],
    },
    {
      heading: "Your choices",
      list: [
        "See and change your name, username, email and settings in Settings.",
        "Delete projects, tasks and uploads whenever you like.",
        "Delete your account in Settings at any time.",
        `Ask a question about your data, or for a copy of it, by emailing ${LEGAL_CONTACT}.`,
      ],
    },
    {
      heading: "Children",
      paras: ["Get It Done isn't meant for children under 13, and we don't knowingly keep accounts for them."],
    },
    {
      heading: "Changes to this policy",
      paras: ["If this policy changes in a way that matters, we will update the date at the top and say so on the Updates page."],
    },
    {
      heading: "Contact",
      paras: [`Email ${LEGAL_CONTACT} with any question about this policy or your data.`],
    },
  ],
};

export const terms: LegalDoc = {
  path: "/terms",
  title: "Terms of use",
  description: "The rules for using Get It Done: your account, your content, what's allowed, and what we can't promise.",
  lede: "These terms are the agreement between you and Get It Done when you use the app. They're short on purpose.",
  sections: [
    {
      heading: "Using Get It Done",
      paras: [
        "Get It Done is free. You can use every feature without paying, and there is no card on file. If that ever changes, we will say so first and you can choose whether to continue.",
        "You need to be at least 13 to make an account.",
      ],
    },
    {
      heading: "Your account",
      list: [
        "Give a real email address, so you can reset your password and confirm your account.",
        "Keep your password, recovery codes and access tokens to yourself. You're responsible for what happens with them.",
        "Tell us if you think someone else is using your account.",
      ],
    },
    {
      heading: "Your content",
      paras: [
        "Your tasks, projects, messages and uploads stay yours. You give us permission to store them and show them to you and to the people you share a project with, only so the app can work.",
        "When you share a project, its members can see its tasks and chat. If you leave or delete your account, tasks assigned to you in someone else's project stay with that project.",
      ],
    },
    {
      heading: "What's not allowed",
      list: [
        "Breaking the law, or helping someone else to.",
        "Uploading or sending anything you don't have the right to share, or anything hateful, harassing or sexual involving minors.",
        "Trying to get into other people's accounts or data, or past the app's limits.",
        "Overloading the app with automated requests, beyond what its access tokens and connectors are made for.",
        "Using the app to send spam or malware.",
      ],
      after: ["We may remove content or close an account that breaks these rules."],
    },
    {
      heading: "Tools and AI assistants",
      paras: [
        "If you connect a tool or AI assistant with an access token or a connector sign-in, it acts as you, within the access you gave it. You're responsible for what it does. You can revoke it in Settings.",
      ],
    },
    {
      heading: "The service",
      paras: [
        "Get It Done is run by one developer. We work to keep it running and your data safe, but it is provided as it is, without guarantees. It may be slow, go down, lose data or change. Keep your own copy of anything you can't afford to lose.",
        "We may change or stop features, or stop the service. If we stop it, we will try to give you notice first.",
      ],
    },
    {
      heading: "Limits on liability",
      paras: [
        "As far as the law allows, Get It Done and its developer aren't responsible for indirect losses, lost data or lost profits from using or not being able to use the app. Nothing here takes away rights you have under the law where you live.",
      ],
    },
    {
      heading: "Ending your use",
      paras: [
        "You can stop using Get It Done and delete your account in Settings at any time. What happens to your data then is in the Privacy policy.",
      ],
    },
    {
      heading: "Changes to these terms",
      paras: [
        "If these terms change in a way that matters, we will update the date at the top and say so on the Updates page. Using the app after that means you accept the new terms.",
      ],
    },
    {
      heading: "Contact",
      paras: [`Email ${LEGAL_CONTACT} with any question about these terms.`],
    },
  ],
};

/**
 * FEAT-04c: how to delete your data (`/data-deletion`). Facebook Login needs a User Data Deletion URL; this is the
 * instructions page (no callback). Every step matches what the app does (Settings, Delete account and Connected
 * accounts; the 30-day purge; Disconnect deletes the user_identities row at once).
 */
export const dataDeletion: LegalDoc = {
  path: "/data-deletion",
  title: "Delete your data",
  description: "How to delete your Get It Done account and the data we got from Google, Discord or Facebook.",
  lede: "You can delete your Get It Done account and everything in it yourself, at any time. This page says how, also if you sign in with Facebook, Google or Discord.",
  sections: [
    {
      heading: "Delete your account",
      list: [
        "Sign in to Get It Done and open Settings.",
        "Under Delete account, choose Delete account and confirm. If you have a password, enter it. If you only sign in with Facebook, Google or Discord, confirm by signing in with it again.",
        "You are signed out everywhere right away. 30 days later the account and everything it owns are deleted for good, including the account ID, name and email we got from Facebook, Google or Discord.",
      ],
    },
    {
      heading: "Keep your account, remove Facebook",
      paras: [
        "Open Settings, then Connected accounts, and choose Disconnect next to Facebook. We delete the Facebook account ID and email we kept for it right away. If Facebook is your only way to sign in, set a password first (Settings, Password).",
        "You can also remove Get It Done from Facebook's own settings, under Apps and websites. That stops Facebook sharing anything new with us; to delete what we already have, use Disconnect or Delete account above.",
      ],
    },
    {
      heading: "What we got from Facebook",
      paras: [
        "Only your Facebook account ID for Get It Done, your name and your email address (if you shared it). We don't get your password, friends, photos or posts, and we never post to Facebook for you.",
      ],
    },
    {
      heading: "Can't sign in?",
      paras: [
        `Email ${LEGAL_CONTACT} from the address on your account and ask us to delete it. We'll answer by email and delete the account and its data.`,
      ],
    },
  ],
};

/** The footer's Legal column (LEGAL-01). */
export const LEGAL_COLUMN = {
  heading: "Legal",
  links: [
    { label: "Privacy", url: "/privacy" },
    { label: "Terms", url: "/terms" },
    { label: "Data deletion", url: "/data-deletion" },
  ],
};
