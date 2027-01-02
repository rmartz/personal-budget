import { LEGAL_OPERATOR_COPY } from "@/components/legal/copy";
import { APP_NAME } from "@/lib/app-name";

// Each claim here describes what the app does today. src/AGENTS.md says which
// changes must update it.
export const PRIVACY_POLICY_COPY = {
  lastUpdated: "Last updated December 30, 2026",
  metaTitle: `Privacy Policy | ${APP_NAME}`,
  sections: [
    {
      heading: "Your Data Is Not Private From the Operator",
      paragraphs: [
        [
          {
            text: `${APP_NAME} is a personal demonstration project for adults aged 18 or older. It is run by `,
          },
          { text: LEGAL_OPERATOR_COPY.name },
          {
            text: " (the operator). Please don't store anything in it that you need kept confidential.",
          },
        ],
        "Google encrypts the stored data on its servers. It is not end-to-end encrypted, so the operator and Google can technically read it. Other users of the app can't.",
      ],
    },
    {
      heading: "What the App Stores",
      items: [
        "Your sign-in details: your email address and the times you signed up and last signed in. If you use a password, Google's sign-in service handles it and the app doesn't store it. If you sign in with Google, Google also shares your name and profile picture.",
        "What you or a program you authorize enters: Accounts, balances, credit cards, Bills, Ledgers, Expenses, deposits, Budgets, Goals, Investments, Annuities, monthly Reconciliations and your settings. This includes any names and descriptions typed in.",
        "What the app works out and saves from those entries, such as the results of a closed month. It also saves when you made some entries, such as the day you entered a balance.",
      ],
      paragraphs: ["The app has no connection to your bank. It holds:"],
    },
    {
      heading: "Who Handles Your Data",
      items: [
        "Google (Firebase) runs sign-in and the database that holds everything listed above.",
        "Vercel hosts the app. Your requests and the data in them pass through its servers.",
        "Sentry counts visits and receives error reports. See Visit and Error Reports below.",
      ],
      paragraphs: [
        "Your data is used to run the app and fix problems with it. It is not sold or used for advertising. These companies process it for the app and can see your IP address when your browser connects to them:",
      ],
    },
    {
      heading: "Visit and Error Reports",
      paragraphs: [
        "Each time you load the app it tells Sentry that a visit started, with your browser type and the app version. This shows how many visits hit an error.",
        "When the app hits an error it sends Sentry the error message, the page address, the page you came from, your browser type, language and time zone, and the pages, requests and browser log messages just before the error. Page and request addresses can contain the ID of a record, such as a Ledger or a Goal. Some reports include your account ID, such as when a saved record can't be read.",
        "The app tells Sentry not to record your IP address. It doesn't send cookies or the contents of your requests and it doesn't record your screen. An error message could still contain a piece of what you entered.",
      ],
    },
    {
      heading: "Cookies and Browser Storage",
      paragraphs: [
        "The app sets one cookie, which keeps you signed in. It lasts up to 14 days and renews while you use the app. The app also uses your browser's storage to hold your sign-in details, when your sign-in was last renewed and whether you signed out. Google's Firebase software keeps its own connection details there too, and the recent dates you used the app, which it sends to Google.",
        "There are no advertising or analytics cookies. If you sign in with Google, its sign-in window follows Google's own privacy policy.",
      ],
    },
    {
      heading: "Access by Other Programs",
      paragraphs: [
        "The app has a connection for programs such as AI assistants, called MCP. Its tools can read and export your data and can create, change or delete Ledgers with everything in them.",
        "A program needs a sign-in token from your account to connect. That token gives it the same access as you: it can read, change or delete any of your data. Only give one to a program you trust with all of it.",
      ],
    },
    {
      heading: "Exporting and Deleting Your Data",
      items: [
        "Export my data downloads your saved data as one JSON file. It leaves out your sign-in details and doesn't work for more than about 4 MB of data.",
        "Delete my account removes your sign-in and all your saved data from the app. It can't be undone.",
      ],
      paragraphs: ["You can do both yourself on the Profile page:"],
    },
    {
      heading: "What Remains After Deletion",
      paragraphs: [
        "A record of your account ID and the time of the deletion stays until the operator clears it. It stops an old session from writing data back. Error reports and server logs already written are not removed with your account.",
        "There are no automatic backups. The operator may occasionally take a manual export for maintenance, and a deleted account's data can remain in that copy until the copy is deleted.",
        "If a deletion stops part way, try it again. If your sign-in is already disabled, the operator completes the rest.",
      ],
    },
    {
      heading: "Changes to This Policy",
      paragraphs: [
        "This page will change as the app does. The date at the top shows when it last changed.",
      ],
    },
    {
      heading: "Contact",
      paragraphs: [
        [
          {
            text: "For a privacy question, or to ask for your data to be deleted if you can't sign in, contact the operator: ",
          },
          LEGAL_OPERATOR_COPY.contact,
        ],
      ],
    },
  ],
  summary: `What ${APP_NAME} stores, who can see it and how to remove it.`,
  title: "Privacy Policy",
} as const;
