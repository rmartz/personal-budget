import { CONTACT, OPERATOR_NAME } from "@/components/legal/operator";
import { APP_NAME } from "@/lib/app-name";

// Each claim here describes what the code does today. When a change stores
// new data, sends data to another service or changes export, deletion, cookies
// or error reports, update this page and its date in the same PR.
export const PRIVACY_POLICY_COPY = {
  lastUpdated: "Last updated December 29, 2026",
  metaTitle: `Privacy Policy | ${APP_NAME}`,
  sections: [
    {
      heading: "Your Data Is Not Private From the Operator",
      paragraphs: [
        `${APP_NAME} is a personal demonstration project run by ${OPERATOR_NAME} (the operator). Please don't store anything in it that you need kept confidential.`,
        "Google encrypts the stored data on its servers. It is not end-to-end encrypted, so the operator and Google can technically read it. Other users of the app can't.",
      ],
    },
    {
      heading: "What the App Stores",
      items: [
        "Your sign-in details: your email address and the times you signed up and last signed in. If you use a password, Google's sign-in service handles it and the app doesn't store it. If you sign in with Google, Google also shares your name and profile picture.",
        "What you enter: Accounts, balances, credit cards, Bills, Ledgers, Expenses, deposits, Budgets, Goals, Investments, Annuities, monthly Reconciliations and your settings. This includes any names and descriptions you type.",
        "What the app works out and saves from those entries, such as the results of a closed month.",
      ],
      paragraphs: [
        "The app has no connection to your bank. It holds only what you or a program you authorize put in:",
      ],
    },
    {
      heading: "Who Handles Your Data",
      items: [
        "Google (Firebase) runs sign-in and the database that holds everything listed above.",
        "Vercel hosts the app. Your requests and the data in them pass through its servers, along with technical details such as your IP address.",
        "Sentry receives a report when something goes wrong. See Error Reports below.",
      ],
      paragraphs: [
        "Your data is used to run the app and fix problems with it. It is not sold or used for advertising. These companies process it for the app:",
      ],
    },
    {
      heading: "Error Reports",
      paragraphs: [
        "When the app hits an error it sends Sentry a report with the error message, the page address, your browser type and technical details of what the app was doing. A report can include your account ID or the ID of a record you saved.",
        "The app is set up not to send your IP address, cookies or the contents of your requests. It doesn't record your screen. An error message could still contain a piece of what you entered.",
      ],
    },
    {
      heading: "Cookies and Browser Storage",
      paragraphs: [
        "The app sets one cookie, which keeps you signed in. It lasts up to 14 days and renews while you use the app. The app also uses your browser's storage to keep you signed in.",
        "There are no advertising or analytics cookies. If you sign in with Google, its sign-in window follows Google's own privacy policy.",
      ],
    },
    {
      heading: "Access by Other Programs",
      paragraphs: [
        "The app has a connection for programs such as AI assistants, called MCP. A program needs a sign-in token from your account to use it. With one it can read your data, export all of it and create, change or delete Ledgers. Anything it reads is then in that program's hands.",
      ],
    },
    {
      heading: "Exporting and Deleting Your Data",
      items: [
        "Export my data downloads everything you have stored as one JSON file, up to 4 MB.",
        "Delete my account removes your sign-in and all your stored data from the app. It can't be undone.",
      ],
      paragraphs: ["You can do both yourself on the Profile page:"],
    },
    {
      heading: "What Remains After Deletion",
      paragraphs: [
        "A record of your account ID and the time of the deletion stays until the operator clears it. It stops an old session from writing data back. Error reports already sent to Sentry are not removed with your account.",
        "If a deletion can't finish, your sign-in is disabled and the operator completes the rest.",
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
          CONTACT,
        ],
      ],
    },
  ],
  summary: `What ${APP_NAME} stores, who can see it and how to remove it.`,
  title: "Privacy Policy",
} as const;
