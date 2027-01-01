import { describe, expect, it } from "vitest";

import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import {
  type ReconciliationAccount,
  ReconciliationAccountTier,
} from "@/lib/firebase/schema/reconciliation-accounts";
import { calculateAccountTargets } from "@/lib/reconciliation/account-targets";
import { cardExpenses } from "@/lib/reconciliation/card-expenses";
import { cardReserves } from "@/lib/reconciliation/card-reserves";

const { LongTerm, Reserve, ShortTerm } = ReconciliationAccountTier;

const pursue = { id: "pursue", name: "Pursue Checking", tier: ShortTerm };
const thrift = { id: "thrift", name: "Thrift Checking", tier: ShortTerm };
const alley = { id: "alley", name: "Alley Savings", tier: Reserve };
const rainy = { id: "rainy", name: "Rainy Day Savings", tier: Reserve };
const market = { id: "market", name: "Money Market", tier: LongTerm };
const vault = { id: "vault", name: "Vault", tier: LongTerm };
// Alley holds more than Rainy Day, so it is Savings' anchor.
const BALANCES = {
  alley: 3000,
  market: 900,
  pursue: 800,
  rainy: 500,
  thrift: 2400,
  vault: 100,
};

const rewards = { id: "rewards", name: "Rewards Card" };
/** $210 pending beyond the statement. */
const cardBalances = { rewards: { statementBalance: 640, totalBalance: 850 } };

function reservesOf(
  accounts: ReconciliationAccount[],
  card: CreditCard = rewards,
  primaryAccountId?: string,
) {
  return cardReserves({
    accountBalances: BALANCES,
    accounts,
    cardBalances,
    cards: [card],
    ...(primaryAccountId !== undefined ? { primaryAccountId } : {}),
  });
}

describe("cardReserves", () => {
  it("puts pending charges on the Savings account the card names", () => {
    expect(
      reservesOf([pursue, alley, rainy], {
        ...rewards,
        reserveAccountId: "rainy",
      }),
    ).toEqual([{ accountId: "rainy", amount: 210 }]);
  });

  it("puts a card that names no account on Savings' largest balance", () => {
    expect(reservesOf([pursue, rainy, alley])).toEqual([
      { accountId: "alley", amount: 210 },
    ]);
  });

  it("puts a card naming an account outside Savings on Savings' largest balance", () => {
    expect(
      reservesOf([pursue, rainy, alley], {
        ...rewards,
        reserveAccountId: "pursue",
      }),
    ).toEqual([{ accountId: "alley", amount: 210 }]);
  });

  it("puts them on the Primary account with no Savings account", () => {
    expect(reservesOf([pursue, thrift], rewards, "pursue")).toEqual([
      { accountId: "pursue", amount: 210 },
    ]);
  });

  it("leaves out a card whose total balance is blank", () => {
    expect(
      cardReserves({
        accountBalances: BALANCES,
        accounts: [alley],
        cardBalances: { rewards: { statementBalance: 640 } },
        cards: [rewards],
      }),
    ).toEqual([]);
  });
});

// Guards against the two drifting apart: the account named here must be the
// one whose target holds the charges, so its target rises by them.
describe("cardReserves — the account whose target holds them", () => {
  it.each<[string, ReconciliationAccount[], CreditCard]>([
    [
      "the named account",
      [pursue, alley, rainy],
      {
        ...rewards,
        reserveAccountId: "rainy",
      },
    ],
    ["Savings' anchor", [pursue, alley, rainy], rewards],
    ["the Primary account with no Savings", [pursue, thrift, market], rewards],
    ["the Primary account with only Long-term", [market, vault], rewards],
  ])("is %s", (_name, accounts, card) => {
    const tiers = { longTerm: 0, reserve: 210, shortTerm: 640 };
    const { accountTargets, primaryAccountId } = calculateAccountTargets({
      // No balance to keep, so each account holds only what it must.
      accountBalances: {},
      accounts,
      expenses: cardExpenses([card], cardBalances),
      plannedTargets: tiers,
      recommendedInvestment: 0,
      tierTargets: tiers,
    });
    const reserves = cardReserves({
      accountBalances: {},
      accounts,
      cardBalances,
      cards: [card],
      primaryAccountId,
    });
    expect(reserves).toEqual(
      accountTargets
        .filter(({ holds }) => holds > 0)
        .map(({ accountId, holds }) => ({ accountId, amount: holds })),
    );
  });
});
