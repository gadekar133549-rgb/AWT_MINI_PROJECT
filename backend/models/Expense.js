const mongoose = require('mongoose');

const EXPENSE_CATEGORIES = [
  'Accommodation',
  'Transportation',
  'Food',
  'Activities',
  'Shopping',
  'Miscellaneous',
];

const splitEntrySchema = new mongoose.Schema(
  {
    travellerId: { type: mongoose.Schema.Types.ObjectId, required: true },
    name: { type: String, required: true, trim: true },
    amount: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const expenseSchema = new mongoose.Schema(
  {
    trip: { type: mongoose.Schema.Types.ObjectId, ref: 'Trip', required: true, index: true },
    title: { type: String, required: [true, 'Expense title is required'], trim: true },
    description: { type: String, default: '', trim: true },
    category: {
      type: String,
      enum: EXPENSE_CATEGORIES,
      default: 'Miscellaneous',
    },
    amount: { type: Number, required: [true, 'Amount is required'], min: [0.01, 'Amount must be positive'] },
    currency: {
      type: String,
      default: 'INR',
      uppercase: true,
      trim: true,
      minlength: 3,
      maxlength: 3,
    },
    date: { type: Date, default: Date.now },
    paidBy: {
      travellerId: { type: mongoose.Schema.Types.ObjectId, required: true },
      name: { type: String, required: true, trim: true },
    },
    splitType: {
      type: String,
      enum: ['equal', 'custom'],
      default: 'equal',
    },
    splits: {
      type: [splitEntrySchema],
      default: [],
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

const Expense = mongoose.model('Expense', expenseSchema);

module.exports = {
  Expense,
  EXPENSE_CATEGORIES,
};
