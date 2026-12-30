import type {
  CardBalances,
  Reconciliation,
} from "@/lib/firebase/schema/reconciliations";
import type { ReconciliationPatch } from "@/lib/reconciliation/reconciliation-patch";

/**
 * One reconciliation input, named by its path under the month's record:
 * `accountBalances/{id}`, `holdingBalances/{id}`,
 * `cardBalances/{id}/{statementBalance|totalBalance}`,
 * `paidBillPayments/{transactionId}`. Inputs save one field
 * at a time, so each is tracked by this key. "Already invested this month" is
 * no longer an input: recorded trades replace it (#1080).
 */
export type InputFieldKey = string;

export type AmountGroup = "accountBalances" | "holdingBalances";

export type CardBalanceField = keyof CardBalances;

export function amountKey(group: AmountGroup, id: string): InputFieldKey {
  return `${group}/${id}`;
}

export function cardBalanceKey(
  cardId: string,
  field: CardBalanceField,
): InputFieldKey {
  return `cardBalances/${cardId}/${field}`;
}

/** The key of a Bill payment's Paid checkbox (#1352). */
export function paidBillKey(transactionId: string): InputFieldKey {
  return `paidBillPayments/${transactionId}`;
}

/**
 * An amount, or whether a Bill payment is paid; `undefined` is a blank
 * (cleared) input or a payment with no correction.
 */
export type InputValue = boolean | number | undefined;

/** A value per input. */
export type InputValues = Record<InputFieldKey, InputValue>;

/** The inputs as a PATCH body, a blank input clearing its stored value. */
export function toPatch(values: InputValues): ReconciliationPatch {
  const patch: ReconciliationPatch = {};
  for (const [key, value] of Object.entries(values)) {
    const stored = typeof value === "number" ? value : null;
    const [group, id, field] = key.split("/");
    if (group === "cardBalances" && id && field) {
      patch.cardBalances = {
        ...patch.cardBalances,
        [id]: { ...patch.cardBalances?.[id], [field]: stored },
      };
    } else if (
      (group === "accountBalances" || group === "holdingBalances") &&
      id
    ) {
      patch[group] = { ...patch[group], [id]: stored };
    } else if (group === "paidBillPayments" && id) {
      patch.paidBillPayments = {
        ...patch.paidBillPayments,
        [id]: typeof value === "boolean" ? value : null,
      };
    }
  }
  return patch;
}

/** The values shown in the inputs: stored ones, overlaid with `edits`. */
export interface ShownInputs {
  accountBalances: Record<string, number | undefined>;
  /** As entered before trades were recorded; no longer edited (#1080). */
  alreadyInvested: number | undefined;
  cardBalances: Record<string, CardBalances | undefined>;
  holdingBalances: Record<string, number | undefined>;
  /** Corrections to which Bill payments are paid, by transaction id (#1352). */
  paidBillPayments: Record<string, boolean | undefined>;
}

/**
 * The stored inputs (`undefined` if none) with each edit not yet stored laid
 * over them. A cleared edit shows as blank.
 */
export function shownInputs(
  stored: Reconciliation | undefined,
  edits: InputValues,
): ShownInputs {
  const shown: ShownInputs = {
    accountBalances: { ...stored?.accountBalances },
    alreadyInvested: stored?.alreadyInvestedThisMonth,
    cardBalances: { ...stored?.cardBalances },
    holdingBalances: { ...stored?.holdingBalances },
    paidBillPayments: { ...stored?.paidBillPayments },
  };
  for (const [key, value] of Object.entries(edits)) {
    const [group, id, field] = key.split("/");
    const amount = typeof value === "number" ? value : undefined;
    if (group === "cardBalances" && id && field) {
      shown.cardBalances[id] = { ...shown.cardBalances[id], [field]: amount };
    } else if (
      (group === "accountBalances" || group === "holdingBalances") &&
      id
    ) {
      shown[group][id] = amount;
    } else if (group === "paidBillPayments" && id) {
      shown.paidBillPayments[id] =
        typeof value === "boolean" ? value : undefined;
    }
  }
  return shown;
}

/** The ids in `group` with an edit in `edits`, one that changes nothing too. */
export function editedIds(edits: InputValues, group: AmountGroup): string[] {
  return Object.keys(edits).flatMap((key) => {
    const [editedGroup, id] = key.split("/");
    return editedGroup === group && id ? [id] : [];
  });
}
