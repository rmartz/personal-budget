import { describe, expect, it } from "vitest";

import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import { calculateAccountTargets } from "@/lib/reconciliation/account-targets";
import { cardExpenses } from "@/lib/reconciliation/card-expenses";
import { cardPayments } from "@/lib/reconciliation/card-payments";

const { Reserve, ShortTerm } = ReconciliationAccountTier;

const pursue = { id: "pursue", name: "Pursue Checking", tier: ShortTerm };
const thrift = { id: "thrift", name: "Thrift Checking", tier: ShortTerm };
const alley = { id: "alley", name: "Alley Savings", tier: Reserve };
const ACCOUNTS = [pursue, thrift, alley];
// Thrift holds more, so it is Everyday's anchor.
const BALANCES = { alley: 3000, pursue: 800, thrift: 2400 };

const rewards = { id: "rewards", name: "Rewards Card" };

describe("cardPayments", () => {
  it("puts the statement on the account the card names", () => {
    expect(
      cardPayments({
        accountBalances: BALANCES,
        accounts: ACCOUNTS,
        cardBalances: { rewards: { statementBalance: 640 } },
        cards: [{ ...rewards, dueDay: 15, payingAccountId: "pursue" }],
      }),
    ).toEqual([
      {
        accountId: "pursue",
        accountName: "Pursue Checking",
        amount: 640,
        cardId: "rewards",
        chosen: true,
        dueDay: 15,
        name: "Rewards Card",
        primaryKnown: false,
      },
    ]);
  });

  it("puts a card that names no account on Everyday's anchor", () => {
    const [payment] = cardPayments({
      accountBalances: BALANCES,
      accounts: ACCOUNTS,
      cardBalances: { rewards: { statementBalance: 640 } },
      cards: [rewards],
    });
    expect(payment?.accountId).toBe("thrift");
  });

  it("puts a card naming a Savings account on Everyday's anchor", () => {
    const [payment] = cardPayments({
      accountBalances: BALANCES,
      accounts: ACCOUNTS,
      cardBalances: { rewards: { statementBalance: 640 } },
      cards: [{ ...rewards, payingAccountId: "alley" }],
    });
    expect(payment?.accountId).toBe("thrift");
  });

  it("counts only what is still owed on a partly paid statement", () => {
    const [payment] = cardPayments({
      accountBalances: BALANCES,
      accounts: ACCOUNTS,
      cardBalances: { rewards: { statementBalance: 640, totalBalance: 200 } },
      cards: [rewards],
    });
    expect(payment?.amount).toBe(200);
  });

  it("lists a card that owes nothing at 0, to name its payer", () => {
    const [payment] = cardPayments({
      accountBalances: BALANCES,
      accounts: ACCOUNTS,
      cardBalances: { rewards: { statementBalance: 0 } },
      cards: [rewards],
    });
    expect(payment?.amount).toBe(0);
  });

  it("marks the anchor as picked for a card that names no account", () => {
    const [payment] = cardPayments({
      accountBalances: BALANCES,
      accounts: ACCOUNTS,
      cardBalances: {},
      cards: [rewards],
    });
    expect(payment?.chosen).toBe(false);
  });

  it("counts the only Everyday account as the Primary, not chosen", () => {
    const [payment] = cardPayments({
      accountBalances: BALANCES,
      accounts: [thrift, alley],
      cardBalances: {},
      cards: [rewards],
    });
    expect(payment?.chosen).toBe(false);
  });

  it("leaves out every card with no Everyday account", () => {
    expect(
      cardPayments({
        accountBalances: BALANCES,
        accounts: [alley],
        cardBalances: { rewards: { statementBalance: 640 } },
        cards: [rewards],
      }),
    ).toEqual([]);
  });

  // Guards against the two drifting apart: the account named here must be
  // the one whose target pays the statement.
  it("names the account whose target pays the statement", () => {
    const cards = [rewards];
    const cardBalances = { rewards: { statementBalance: 640 } };
    const [payment] = cardPayments({
      accountBalances: BALANCES,
      accounts: ACCOUNTS,
      cardBalances,
      cards,
    });
    const tiers = { longTerm: 0, reserve: 0, shortTerm: 640 };
    const { accountTargets } = calculateAccountTargets({
      accountBalances: BALANCES,
      accounts: ACCOUNTS,
      expenseAmounts: {},
      expenses: cardExpenses(cards, cardBalances),
      plannedTargets: tiers,
      recommendedInvestment: 0,
      tierTargets: tiers,
    });
    expect(
      accountTargets.find((t) => t.accountId === payment?.accountId)?.pays,
    ).toBe(640);
  });
});

describe("cardPayments — the chosen Primary account (#1212)", () => {
  it("puts a card that names no account on the chosen Primary, though its balance is lower", () => {
    const [payment] = cardPayments({
      accountBalances: BALANCES,
      accounts: ACCOUNTS,
      cardBalances: { rewards: { statementBalance: 640 } },
      cards: [rewards],
      primaryAccountId: "pursue",
    });
    expect(payment?.accountId).toBe("pursue");
  });

  it("names the same account as the targets do", () => {
    const [payment] = cardPayments({
      accountBalances: BALANCES,
      accounts: ACCOUNTS,
      cardBalances: { rewards: { statementBalance: 640 } },
      cards: [rewards],
      primaryAccountId: "pursue",
    });
    const { accountTargets } = calculateAccountTargets({
      accountBalances: BALANCES,
      accounts: ACCOUNTS,
      chosenPrimaryAccountId: "pursue",
      expenseAmounts: {},
      expenses: cardExpenses([rewards], { rewards: { statementBalance: 640 } }),
      plannedTargets: { longTerm: 0, reserve: 0, shortTerm: 640 },
      recommendedInvestment: 0,
      tierTargets: { longTerm: 0, reserve: 0, shortTerm: 640 },
    });
    expect(accountTargets.find((t) => t.pays > 0)?.accountId).toBe(
      payment?.accountId,
    );
  });

  it("keeps a card's own payer over the chosen Primary", () => {
    const [payment] = cardPayments({
      accountBalances: BALANCES,
      accounts: ACCOUNTS,
      cardBalances: { rewards: { statementBalance: 640 } },
      cards: [{ ...rewards, payingAccountId: "thrift" }],
      primaryAccountId: "pursue",
    });
    expect(payment?.accountId).toBe("thrift");
  });
});
