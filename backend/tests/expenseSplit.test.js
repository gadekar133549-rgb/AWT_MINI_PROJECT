const test = require('node:test');
const assert = require('node:assert/strict');
const { buildSplits, calculateTripBalances } = require('../utils/expenseSplit');

test('equal split divides ₹3,000 among 3 travellers cleanly', () => {
  const participants = [
    { travellerId: 't1', name: 'Aarav' },
    { travellerId: 't2', name: 'Diya' },
    { travellerId: 't3', name: 'Kabir' },
  ];

  const splits = buildSplits({
    amount: 3000,
    splitType: 'equal',
    participants,
    paidById: 't1',
  });

  assert.deepEqual(
    splits.map((s) => s.amount),
    [1000, 1000, 1000]
  );
});

test('equal split handles rounding remainder without losing a paisa (₹100 / 3)', () => {
  const participants = [
    { travellerId: 't1', name: 'Aarav' },
    { travellerId: 't2', name: 'Diya' },
    { travellerId: 't3', name: 'Kabir' },
  ];

  const splits = buildSplits({
    amount: 100,
    splitType: 'equal',
    participants,
    paidById: 't1',
  });

  const sum = Number(splits.reduce((acc, s) => acc + s.amount, 0).toFixed(2));
  assert.equal(sum, 100);
  // Payer gets 33.33 and one non-payer carries the extra 0.01
  assert.equal(splits.find((s) => s.travellerId === 't1').amount, 33.33);
  assert.equal(splits.find((s) => s.travellerId === 't2').amount, 33.34);
  assert.equal(splits.find((s) => s.travellerId === 't3').amount, 33.33);
});

test('custom split validates exact total and rejects mismatched totals', () => {
  const customSplits = [
    { travellerId: 't1', name: 'Aarav', amount: 1200 },
    { travellerId: 't2', name: 'Diya', amount: 800 },
  ];

  const valid = buildSplits({
    amount: 2000,
    splitType: 'custom',
    customSplits,
  });
  assert.equal(valid.length, 2);

  assert.throws(
    () =>
      buildSplits({
        amount: 2500,
        splitType: 'custom',
        customSplits,
      }),
    /must equal the expense amount/
  );
});

test('calculateTripBalances computes accurate net balances and settlement suggestions', () => {
  const travellers = [
    { _id: 't1', name: 'Aarav' },
    { _id: 't2', name: 'Diya' },
    { _id: 't3', name: 'Kabir' },
  ];

  const expenses = [
    {
      amount: 3000,
      currency: 'INR',
      paidBy: { travellerId: 't1', name: 'Aarav' },
      splits: [
        { travellerId: 't1', name: 'Aarav', amount: 1000 },
        { travellerId: 't2', name: 'Diya', amount: 1000 },
        { travellerId: 't3', name: 'Kabir', amount: 1000 },
      ],
    },
    {
      amount: 600,
      currency: 'INR',
      paidBy: { travellerId: 't2', name: 'Diya' },
      splits: [
        { travellerId: 't1', name: 'Aarav', amount: 200 },
        { travellerId: 't2', name: 'Diya', amount: 200 },
        { travellerId: 't3', name: 'Kabir', amount: 200 },
      ],
    },
  ];

  const [inrSummary] = calculateTripBalances(travellers, expenses);
  assert.equal(inrSummary.totalSpent, 3600);

  const aarav = inrSummary.balances.find((b) => b.travellerId === 't1');
  const diya = inrSummary.balances.find((b) => b.travellerId === 't2');
  const kabir = inrSummary.balances.find((b) => b.travellerId === 't3');

  assert.equal(aarav.netBalance, 1800); // paid 3000, share 1200
  assert.equal(diya.netBalance, -600); // paid 600, share 1200
  assert.equal(kabir.netBalance, -1200); // paid 0, share 1200

  assert.deepEqual(inrSummary.settlements, [
    {
      fromTravellerId: 't3',
      fromName: 'Kabir',
      toTravellerId: 't1',
      toName: 'Aarav',
      amount: 1200,
      currency: 'INR',
    },
    {
      fromTravellerId: 't2',
      fromName: 'Diya',
      toTravellerId: 't1',
      toName: 'Aarav',
      amount: 600,
      currency: 'INR',
    },
  ]);
});
