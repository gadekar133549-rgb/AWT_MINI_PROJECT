const { Expense, EXPENSE_CATEGORIES } = require('../models/Expense');
const { buildSplits, calculateTripBalances } = require('../utils/expenseSplit');

function resolveExpenseParticipants(trip, paidByTravellerId, participantIds, splitType, customSplits) {
  const travellerMap = new Map(trip.travellers.map((t) => [String(t._id), t]));
  const payer = travellerMap.get(String(paidByTravellerId));
  if (!payer) {
    throw new Error('Selected payer is not a traveller on this trip.');
  }

  let participants = [];
  if (splitType === 'equal') {
    const ids = Array.isArray(participantIds) && participantIds.length
      ? participantIds
      : trip.travellers.map((t) => String(t._id));

    participants = ids.map((id) => {
      const t = travellerMap.get(String(id));
      if (!t) throw new Error('One or more selected participants are not on this trip.');
      return { travellerId: t._id, name: t.name };
    });
  }

  let normalizedCustom = [];
  if (splitType === 'custom') {
    normalizedCustom = (customSplits || []).map((entry) => {
      const t = travellerMap.get(String(entry.travellerId));
      if (!t) throw new Error('One or more custom split participants are not on this trip.');
      return {
        travellerId: t._id,
        name: t.name,
        amount: entry.amount,
      };
    });
  }

  return { payer, participants, normalizedCustom };
}

exports.listTripExpenses = async (req, res) => {
  try {
    const expenses = await Expense.find({ trip: req.trip._id }).sort({ date: -1, createdAt: -1 });
    const summaries = calculateTripBalances(req.trip.travellers, expenses);

    const categoryMap = new Map();
    expenses.forEach((exp) => {
      const cur = (exp.currency || 'INR').toUpperCase();
      const key = `${exp.category}::${cur}`;
      const existing = categoryMap.get(key) || { category: exp.category, currency: cur, amount: 0 };
      existing.amount = Number((existing.amount + exp.amount).toFixed(2));
      categoryMap.set(key, existing);
    });

    return res.json({
      expenses,
      summaries,
      categoryBreakdown: Array.from(categoryMap.values()),
    });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to load trip expenses.' });
  }
};

exports.addExpense = async (req, res) => {
  try {
    const {
      title,
      description,
      category,
      amount,
      currency,
      date,
      paidByTravellerId,
      splitType = 'equal',
      participantIds,
      customSplits,
    } = req.body;

    if (!title?.trim()) {
      return res.status(400).json({ message: 'Expense title or description is required.' });
    }
    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      return res.status(400).json({ message: 'Expense amount must be greater than zero.' });
    }

    const code = (currency || req.trip.currency || 'INR').toUpperCase().trim();
    if (!/^[A-Z]{3}$/.test(code)) {
      return res.status(400).json({ message: 'Currency must be a valid 3-letter ISO code.' });
    }

    const payerId = paidByTravellerId || req.trip.travellers[0]?._id;
    const { payer, participants, normalizedCustom } = resolveExpenseParticipants(
      req.trip,
      payerId,
      participantIds,
      splitType,
      customSplits
    );

    const splits = buildSplits({
      amount: numericAmount,
      splitType,
      participants,
      customSplits: normalizedCustom,
      paidById: payer._id,
    });

    const expense = await Expense.create({
      trip: req.trip._id,
      title: title.trim(),
      description: (description || '').trim(),
      category: EXPENSE_CATEGORIES.includes(category) ? category : 'Miscellaneous',
      amount: Number(numericAmount.toFixed(2)),
      currency: code,
      date: date || new Date(),
      paidBy: { travellerId: payer._id, name: payer.name },
      splitType,
      splits,
      createdBy: req.user._id,
    });

    return res.status(201).json({ expense });
  } catch (error) {
    return res.status(400).json({ message: error.message || 'Failed to add expense.' });
  }
};

exports.updateExpense = async (req, res) => {
  try {
    const expense = await Expense.findOne({ _id: req.params.expenseId, trip: req.trip._id });
    if (!expense) {
      return res.status(404).json({ message: 'Expense not found.' });
    }

    const title = req.body.title !== undefined ? req.body.title.trim() : expense.title;
    if (!title) {
      return res.status(400).json({ message: 'Expense title cannot be empty.' });
    }

    const numericAmount =
      req.body.amount !== undefined ? Number(req.body.amount) : expense.amount;
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      return res.status(400).json({ message: 'Expense amount must be greater than zero.' });
    }

    const splitType = req.body.splitType || expense.splitType;
    const payerId = req.body.paidByTravellerId || expense.paidBy.travellerId;
    const participantIds =
      req.body.participantIds || expense.splits.map((s) => String(s.travellerId));
    const customSplits = req.body.customSplits || expense.splits;

    const { payer, participants, normalizedCustom } = resolveExpenseParticipants(
      req.trip,
      payerId,
      participantIds,
      splitType,
      customSplits
    );

    const splits = buildSplits({
      amount: numericAmount,
      splitType,
      participants,
      customSplits: normalizedCustom,
      paidById: payer._id,
    });

    expense.title = title;
    if (req.body.description !== undefined) expense.description = String(req.body.description).trim();
    if (req.body.category !== undefined && EXPENSE_CATEGORIES.includes(req.body.category)) {
      expense.category = req.body.category;
    }
    if (req.body.currency !== undefined) {
      const code = String(req.body.currency).toUpperCase().trim();
      if (!/^[A-Z]{3}$/.test(code)) {
        return res.status(400).json({ message: 'Currency must be a valid 3-letter ISO code.' });
      }
      expense.currency = code;
    }
    if (req.body.date !== undefined) expense.date = req.body.date;

    expense.amount = Number(numericAmount.toFixed(2));
    expense.paidBy = { travellerId: payer._id, name: payer.name };
    expense.splitType = splitType;
    expense.splits = splits;

    await expense.save();
    return res.json({ expense });
  } catch (error) {
    return res.status(400).json({ message: error.message || 'Failed to update expense.' });
  }
};

exports.deleteExpense = async (req, res) => {
  try {
    const deleted = await Expense.findOneAndDelete({
      _id: req.params.expenseId,
      trip: req.trip._id,
    });
    if (!deleted) {
      return res.status(404).json({ message: 'Expense not found.' });
    }
    return res.json({ message: 'Expense deleted successfully.' });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to delete expense.' });
  }
};
