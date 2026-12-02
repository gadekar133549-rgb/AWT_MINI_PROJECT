/**
 * Precision expense splitting and settlement calculator using integer minor units
 * (e.g. paise for INR, cents for USD) to eliminate floating-point rounding drift.
 */

function toMinorUnits(amount) {
  const numeric = Number(amount);
  if (!Number.isFinite(numeric)) {
    throw new Error('Invalid monetary amount.');
  }
  return Math.round(numeric * 100);
}

function fromMinorUnits(minorUnits) {
  return Number((minorUnits / 100).toFixed(2));
}

/**
 * Compute exact per-participant split entries whose sum equals `amount` down to the last minor unit.
 */
function buildSplits({ amount, splitType = 'equal', participants = [], customSplits = [], paidById = null }) {
  const totalMinor = toMinorUnits(amount);
  if (totalMinor <= 0) {
    throw new Error('Expense amount must be greater than zero.');
  }

  if (splitType === 'equal') {
    if (!Array.isArray(participants) || participants.length === 0) {
      throw new Error('Select at least one participant to split the expense with.');
    }

    const count = participants.length;
    const baseMinor = Math.floor(totalMinor / count);
    const remainder = totalMinor % count;

    // Order participants deterministically, placing non-payers first so rounding cents
    // never silently favor the payer when splitting unevenly.
    const ordered = [...participants].sort((a, b) => {
      const aIsPayer = paidById && String(a.travellerId) === String(paidById) ? 1 : 0;
      const bIsPayer = paidById && String(b.travellerId) === String(paidById) ? 1 : 0;
      return aIsPayer - bIsPayer;
    });

    const bonusById = new Map();
    for (let i = 0; i < remainder; i += 1) {
      bonusById.set(String(ordered[i].travellerId), 1);
    }

    return participants.map((participant) => {
      const id = String(participant.travellerId);
      const minor = baseMinor + (bonusById.get(id) || 0);
      return {
        travellerId: participant.travellerId,
        name: participant.name,
        amount: fromMinorUnits(minor),
      };
    });
  }

  if (splitType === 'custom') {
    if (!Array.isArray(customSplits) || customSplits.length === 0) {
      throw new Error('Provide custom split amounts for participants.');
    }

    let sumMinor = 0;
    const normalized = customSplits.map((entry) => {
      const minor = toMinorUnits(entry.amount);
      if (minor < 0) {
        throw new Error('Split amounts cannot be negative.');
      }
      sumMinor += minor;
      return {
        travellerId: entry.travellerId,
        name: entry.name,
        amount: fromMinorUnits(minor),
      };
    });

    if (sumMinor !== totalMinor) {
      throw new Error(
        `Custom split total (${fromMinorUnits(sumMinor).toFixed(2)}) must equal the expense amount (${fromMinorUnits(totalMinor).toFixed(2)}).`
      );
    }

    return normalized.filter((entry) => entry.amount > 0);
  }

  throw new Error(`Unsupported split type: ${splitType}`);
}

/**
 * Compute per-traveller paid/owed/net balances and minimal settlement transfers,
 * grouped by currency code.
 */
function calculateTripBalances(travellers = [], expenses = []) {
  const byCurrency = new Map();

  const ensureCurrencyBucket = (currency) => {
    const code = (currency || 'INR').toUpperCase();
    if (!byCurrency.has(code)) {
      const map = new Map();
      travellers.forEach((t) => {
        map.set(String(t._id), {
          travellerId: String(t._id),
          name: t.name,
          paidMinor: 0,
          owedMinor: 0,
        });
      });
      byCurrency.set(code, { totalMinor: 0, members: map });
    }
    return byCurrency.get(code);
  };

  expenses.forEach((expense) => {
    const bucket = ensureCurrencyBucket(expense.currency);
    const expenseMinor = toMinorUnits(expense.amount);
    bucket.totalMinor += expenseMinor;

    const payerId = String(expense.paidBy?.travellerId || '');
    if (payerId) {
      if (!bucket.members.has(payerId)) {
        bucket.members.set(payerId, {
          travellerId: payerId,
          name: expense.paidBy?.name || 'Traveller',
          paidMinor: 0,
          owedMinor: 0,
        });
      }
      bucket.members.get(payerId).paidMinor += expenseMinor;
    }

    const splits = Array.isArray(expense.splits) ? expense.splits : [];
    splits.forEach((split) => {
      const memberId = String(split.travellerId);
      if (!bucket.members.has(memberId)) {
        bucket.members.set(memberId, {
          travellerId: memberId,
          name: split.name || 'Traveller',
          paidMinor: 0,
          owedMinor: 0,
        });
      }
      bucket.members.get(memberId).owedMinor += toMinorUnits(split.amount);
    });
  });

  const summaries = [];

  for (const [currency, bucket] of byCurrency.entries()) {
    const balances = [];
    const debtors = [];
    const creditors = [];

    for (const member of bucket.members.values()) {
      const netMinor = member.paidMinor - member.owedMinor;
      balances.push({
        travellerId: member.travellerId,
        name: member.name,
        totalPaid: fromMinorUnits(member.paidMinor),
        totalShare: fromMinorUnits(member.owedMinor),
        netBalance: fromMinorUnits(netMinor),
      });

      if (netMinor < 0) {
        debtors.push({
          travellerId: member.travellerId,
          name: member.name,
          remainingMinor: -netMinor,
        });
      } else if (netMinor > 0) {
        creditors.push({
          travellerId: member.travellerId,
          name: member.name,
          remainingMinor: netMinor,
        });
      }
    }

    debtors.sort((a, b) => b.remainingMinor - a.remainingMinor);
    creditors.sort((a, b) => b.remainingMinor - a.remainingMinor);

    const settlements = [];
    let dIdx = 0;
    let cIdx = 0;

    while (dIdx < debtors.length && cIdx < creditors.length) {
      const debtor = debtors[dIdx];
      const creditor = creditors[cIdx];
      const transferMinor = Math.min(debtor.remainingMinor, creditor.remainingMinor);

      if (transferMinor > 0) {
        settlements.push({
          fromTravellerId: debtor.travellerId,
          fromName: debtor.name,
          toTravellerId: creditor.travellerId,
          toName: creditor.name,
          amount: fromMinorUnits(transferMinor),
          currency,
        });
      }

      debtor.remainingMinor -= transferMinor;
      creditor.remainingMinor -= transferMinor;

      if (debtor.remainingMinor === 0) dIdx += 1;
      if (creditor.remainingMinor === 0) cIdx += 1;
    }

    summaries.push({
      currency,
      totalSpent: fromMinorUnits(bucket.totalMinor),
      balances,
      settlements,
    });
  }

  return summaries;
}

module.exports = {
  toMinorUnits,
  fromMinorUnits,
  buildSplits,
  calculateTripBalances,
};
