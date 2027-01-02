import { LEGAL_OPERATOR_COPY } from "@/components/legal/copy";
import { APP_NAME } from "@/lib/app-name";
import { PRIVACY_PATH } from "@/lib/legal-paths";

// Some claims here repeat the privacy policy's. src/AGENTS.md says which
// changes must update both.
export const TERMS_OF_SERVICE_COPY = {
  lastUpdated: "Last updated December 29, 2026",
  metaTitle: `Terms of Service | ${APP_NAME}`,
  sections: [
    {
      heading: "A Test-Phase Project",
      paragraphs: [
        [
          { text: `${APP_NAME} is a personal demonstration project run by ` },
          { text: LEGAL_OPERATOR_COPY.name },
          {
            text: " (the operator). It is in a test phase. Features can change or break, and the app can go offline or shut down at any time.",
          },
        ],
      ],
    },
    {
      heading: "No Warranty",
      paragraphs: [
        "The app is provided as is, with no warranty of any kind. Its figures can be wrong, so check them against your own records before you rely on them.",
        "There are no automatic backups, so lost data may not be recoverable. Export your data from the Profile page to keep your own copy.",
        "As far as the law allows, the operator is not responsible for any loss that comes from using the app or being unable to use it.",
      ],
    },
    {
      heading: "Not Financial Advice",
      paragraphs: [
        "The app does arithmetic on the numbers you enter. Its recommendations, projections and warnings are not financial, investment, tax or legal advice. Decisions about your money are yours.",
      ],
    },
    {
      heading: "Your Data",
      paragraphs: [
        [
          {
            text: "The operator can technically read what you store, so don't enter anything you need kept confidential. The ",
          },
          { href: PRIVACY_PATH, text: "Privacy Policy" },
          { text: " explains what is stored and how to delete it." },
        ],
      ],
    },
    {
      heading: "Using the App",
      items: [
        "Keep your sign-in to yourself. You are responsible for what is done with your account.",
        "Don't try to reach other people's data or get around the app's security.",
        "Don't overload or disrupt the app.",
      ],
      paragraphs: [
        "You must be 18 or older to use the app.",
        "When you use it:",
      ],
    },
    {
      heading: "Ending Your Use",
      paragraphs: [
        "You can stop at any time and delete your account from the Profile page. The operator can remove an account or end the project.",
      ],
    },
    {
      heading: "Changes to These Terms",
      paragraphs: [
        "These terms can change. The date at the top shows when they last changed. If you keep using the app after a change, the new terms apply.",
      ],
    },
    {
      heading: "Contact",
      paragraphs: [
        [
          { text: "For a question about these terms, contact the operator: " },
          LEGAL_OPERATOR_COPY.contact,
        ],
      ],
    },
  ],
  summary: `What to expect from ${APP_NAME} and what it expects from you.`,
  title: "Terms of Service",
} as const;
