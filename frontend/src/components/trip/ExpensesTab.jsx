import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, Pencil, Plus, Receipt, Split, Trash2 } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import api from '../../api/client';
import {
  EXPENSE_CATEGORIES,
  SUPPORTED_CURRENCIES,
  formatCurrency,
  formatDate,
  toDateInputValue,
} from '../../utils/formatters';

export default function ExpensesTab({ trip, canContribute }) {
  const travellers = trip.travellers || [];
  const [expenses, setExpenses] = useState([]);
  const [summaries, setSummaries] = useState([]);
  const [categoryBreakdown, setCategoryBreakdown] = useState([]);
  const [loading, setLoading] = useState(true);

  const [editingId, setEditingId] = useState(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Food');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState(trip.currency || 'INR');
  const [customCurrency, setCustomCurrency] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [paidByTravellerId, setPaidByTravellerId] = useState(travellers[0]?._id || '');
  const [splitType, setSplitType] = useState('equal');
  const [selectedParticipantIds, setSelectedParticipantIds] = useState(
    travellers.map((t) => String(t._id))
  );
  const [customSplitMap, setCustomSplitMap] = useState({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!paidByTravellerId && travellers[0]?._id) {
      setPaidByTravellerId(travellers[0]._id);
    }
    if (selectedParticipantIds.length === 0 && travellers.length > 0) {
      setSelectedParticipantIds(travellers.map((t) => String(t._id)));
    }
  }, [travellers, paidByTravellerId, selectedParticipantIds.length]);

  const loadExpenses = useCallback(async () => {
    try {
      const res = await api.get(`/trips/${trip._id}/expenses`);
      setExpenses(res.data.expenses || []);
      setSummaries(res.data.summaries || []);
      setCategoryBreakdown(res.data.categoryBreakdown || []);
    } finally {
      setLoading(false);
    }
  }, [trip._id]);

  useEffect(() => {
    loadExpenses();
  }, [loadExpenses]);

  const effectiveCurrency =
    currency === 'OTHER' ? customCurrency.toUpperCase().trim() : currency;

  const customSum = useMemo(
    () =>
      travellers.reduce(
        (sum, t) => sum + (Number(customSplitMap[String(t._id)]) || 0),
        0
      ),
    [travellers, customSplitMap]
  );

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setDescription('');
    setCategory('Food');
    setAmount('');
    setCurrency(trip.currency || 'INR');
    setCustomCurrency('');
    setDate(new Date().toISOString().slice(0, 10));
    setPaidByTravellerId(travellers[0]?._id || '');
    setSplitType('equal');
    setSelectedParticipantIds(travellers.map((t) => String(t._id)));
    setCustomSplitMap({});
    setError('');
  };

  const toggleParticipant = (id) => {
    const strId = String(id);
    setSelectedParticipantIds((prev) =>
      prev.includes(strId) ? prev.filter((item) => item !== strId) : [...prev, strId]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!/^[A-Z]{3}$/.test(effectiveCurrency)) {
      setError('Enter a valid 3-letter currency code (e.g. INR, USD, EUR).');
      return;
    }

    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Amount must be greater than zero.');
      return;
    }

    if (splitType === 'equal' && selectedParticipantIds.length === 0) {
      setError('Select at least one participant to share this expense.');
      return;
    }

    const customSplits = travellers
      .map((t) => ({
        travellerId: t._id,
        amount: Number(customSplitMap[String(t._id)]) || 0,
      }))
      .filter((entry) => entry.amount > 0);

    if (splitType === 'custom' && Math.round(customSum * 100) !== Math.round(numericAmount * 100)) {
      setError(
        `Custom split total (${customSum.toFixed(2)}) must equal expense amount (${numericAmount.toFixed(
          2
        )}).`
      );
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title,
        description,
        category,
        amount: numericAmount,
        currency: effectiveCurrency,
        date,
        paidByTravellerId,
        splitType,
        participantIds: selectedParticipantIds,
        customSplits,
      };

      if (editingId) {
        await api.put(`/trips/${trip._id}/expenses/${editingId}`, payload);
      } else {
        await api.post(`/trips/${trip._id}/expenses`, payload);
      }

      resetForm();
      await loadExpenses();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save expense.');
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (exp) => {
    setEditingId(exp._id);
    setTitle(exp.title || '');
    setDescription(exp.description || '');
    setCategory(exp.category || 'Miscellaneous');
    setAmount(String(exp.amount));
    if (SUPPORTED_CURRENCIES.includes(exp.currency)) {
      setCurrency(exp.currency);
      setCustomCurrency('');
    } else {
      setCurrency('OTHER');
      setCustomCurrency(exp.currency);
    }
    setDate(toDateInputValue(exp.date));
    setPaidByTravellerId(exp.paidBy?.travellerId || travellers[0]?._id || '');
    setSplitType(exp.splitType || 'equal');
    setSelectedParticipantIds((exp.splits || []).map((s) => String(s.travellerId)));
    const map = {};
    (exp.splits || []).forEach((s) => {
      map[String(s.travellerId)] = String(s.amount);
    });
    setCustomSplitMap(map);
  };

  const handleDelete = async (expenseId) => {
    if (!window.confirm('Delete this expense?')) return;
    await api.delete(`/trips/${trip._id}/expenses/${expenseId}`);
    await loadExpenses();
  };

  return (
    <div className="list-stack" style={{ gap: 20 }}>
      {/* Balances & Settlement Summaries */}
      <div className="grid-2" style={{ alignItems: 'start' }}>
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Traveller Balances & Settlements</h3>
            <Split size={18} color="#0d9488" />
          </div>

          {summaries.length === 0 ? (
            <div className="empty-state">
              Record an expense to calculate individual contributions, balances, and settlement
              suggestions.
            </div>
          ) : (
            <div className="list-stack" style={{ gap: 18 }}>
              {summaries.map((summary) => (
                <div key={summary.currency}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: 10,
                    }}
                  >
                    <span className="badge badge-upcoming">{summary.currency} Summary</span>
                    <strong>
                      Total: {formatCurrency(summary.totalSpent, summary.currency)}
                    </strong>
                  </div>

                  <div className="table-wrap" style={{ marginBottom: 14 }}>
                    <table>
                      <thead>
                        <tr>
                          <th>Traveller</th>
                          <th>Paid</th>
                          <th>Share</th>
                          <th>Net Balance</th>
                        </tr>
                      </thead>
                      <tbody>
                        {summary.balances.map((b) => (
                          <tr key={b.travellerId}>
                            <td style={{ fontWeight: 600 }}>{b.name}</td>
                            <td>{formatCurrency(b.totalPaid, summary.currency)}</td>
                            <td>{formatCurrency(b.totalShare, summary.currency)}</td>
                            <td
                              className={
                                b.netBalance > 0
                                  ? 'text-positive'
                                  : b.netBalance < 0
                                  ? 'text-negative'
                                  : ''
                              }
                            >
                              {b.netBalance > 0 ? '+' : ''}
                              {formatCurrency(b.netBalance, summary.currency)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <h4 style={{ fontSize: '0.88rem', marginBottom: 8 }}>Settlement Suggestions</h4>
                  {summary.settlements.length === 0 ? (
                    <div className="alert alert-success">All settled in {summary.currency}!</div>
                  ) : (
                    <div className="list-stack">
                      {summary.settlements.map((s, idx) => (
                        <div key={idx} className="list-row">
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <strong>{s.fromName}</strong>
                            <ArrowRight size={14} color="#64748b" />
                            <strong>{s.toName}</strong>
                          </div>
                          <strong style={{ color: 'var(--primary)' }}>
                            {formatCurrency(s.amount, s.currency)}
                          </strong>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Category Breakdown</h3>
            <Receipt size={18} color="#64748b" />
          </div>
          {categoryBreakdown.length === 0 ? (
            <div className="empty-state">No expense data to chart yet.</div>
          ) : (
            <div style={{ width: '100%', height: 280 }}>
              <ResponsiveContainer>
                <BarChart data={categoryBreakdown}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="category" fontSize={12} />
                  <YAxis fontSize={12} />
                  <Tooltip />
                  <Bar dataKey="amount" name="Spent" fill="#0d9488" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Expense List + Add/Edit Form */}
      <div className="grid-2" style={{ alignItems: 'start' }}>
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Recorded Expenses ({expenses.length})</h3>
          </div>
          {loading ? (
            <p className="muted">Loading expenses…</p>
          ) : expenses.length === 0 ? (
            <div className="empty-state">No expenses recorded for this trip yet.</div>
          ) : (
            <div className="list-stack">
              {expenses.map((exp) => (
                <div key={exp._id} className="list-row" style={{ alignItems: 'flex-start' }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <strong>{exp.title}</strong>
                      <span className="badge badge-neutral">{exp.category}</span>
                      <span className="badge badge-planning">{exp.splitType} split</span>
                    </div>
                    <div className="muted" style={{ fontSize: '0.82rem', marginTop: 4 }}>
                      Paid by <strong>{exp.paidBy?.name}</strong> on {formatDate(exp.date)}
                    </div>
                    {exp.description && (
                      <div style={{ fontSize: '0.85rem', marginTop: 4 }}>{exp.description}</div>
                    )}
                    <div className="muted" style={{ fontSize: '0.78rem', marginTop: 5 }}>
                      Split:{' '}
                      {(exp.splits || [])
                        .map((s) => `${s.name} (${formatCurrency(s.amount, exp.currency)})`)
                        .join(', ')}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'flex-end' }}>
                    <strong style={{ fontSize: '1rem' }}>
                      {formatCurrency(exp.amount, exp.currency)}
                    </strong>
                    {canContribute && (
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => startEdit(exp)}
                        >
                          <Pencil size={13} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => handleDelete(exp._id)}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {canContribute ? (
          <div className="card">
            <div className="card-header">
              <h3 className="card-title">{editingId ? 'Edit Expense' : 'Record New Expense'}</h3>
            </div>

            <form className="form-stack" onSubmit={handleSubmit}>
              {error && <div className="alert alert-error">{error}</div>}

              <div className="form-grid">
                <div className="form-field full">
                  <label className="form-label">Expense Title *</label>
                  <input
                    className="input"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Hotel Check-in / Train Tickets"
                    required
                  />
                </div>

                <div className="form-field">
                  <label className="form-label">Amount *</label>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    className="input"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="3000"
                    required
                  />
                </div>

                <div className="form-field">
                  <label className="form-label">Currency</label>
                  <select
                    className="select"
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                  >
                    {SUPPORTED_CURRENCIES.map((code) => (
                      <option key={code} value={code}>
                        {code}
                      </option>
                    ))}
                    <option value="OTHER">Other (Custom)</option>
                  </select>
                </div>

                {currency === 'OTHER' && (
                  <div className="form-field full">
                    <label className="form-label">Custom 3-Letter Currency Code</label>
                    <input
                      className="input"
                      maxLength={3}
                      value={customCurrency}
                      onChange={(e) => setCustomCurrency(e.target.value.toUpperCase())}
                      placeholder="e.g. CHF"
                      required
                    />
                  </div>
                )}

                <div className="form-field">
                  <label className="form-label">Category</label>
                  <select
                    className="select"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                  >
                    {EXPENSE_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-field">
                  <label className="form-label">Date</label>
                  <input
                    type="date"
                    className="input"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                  />
                </div>

                <div className="form-field">
                  <label className="form-label">Paid By</label>
                  <select
                    className="select"
                    value={paidByTravellerId}
                    onChange={(e) => setPaidByTravellerId(e.target.value)}
                  >
                    {travellers.map((t) => (
                      <option key={t._id} value={t._id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-field">
                  <label className="form-label">Split Method</label>
                  <select
                    className="select"
                    value={splitType}
                    onChange={(e) => setSplitType(e.target.value)}
                  >
                    <option value="equal">Equal Split</option>
                    <option value="custom">Custom Amounts</option>
                  </select>
                </div>

                <div className="form-field full">
                  <label className="form-label">
                    {splitType === 'equal'
                      ? 'Shared Between'
                      : `Custom Amounts (Entered: ${customSum.toFixed(2)} / ${Number(
                          amount || 0
                        ).toFixed(2)})`}
                  </label>

                  {splitType === 'equal' ? (
                    <div className="list-stack">
                      {travellers.map((t) => {
                        const checked = selectedParticipantIds.includes(String(t._id));
                        const sharePreview =
                          checked && selectedParticipantIds.length > 0 && Number(amount) > 0
                            ? Number(amount) / selectedParticipantIds.length
                            : 0;
                        return (
                          <label key={t._id} className="list-row checkbox-row">
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleParticipant(t._id)}
                              />
                              <span>{t.name}</span>
                            </div>
                            <span className="muted" style={{ fontSize: '0.84rem' }}>
                              {checked ? `~${formatCurrency(sharePreview, effectiveCurrency)}` : 'Not included'}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="list-stack">
                      {travellers.map((t) => (
                        <div key={t._id} className="list-row">
                          <span>{t.name}</span>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            className="input"
                            style={{ maxWidth: 140 }}
                            value={customSplitMap[String(t._id)] ?? ''}
                            onChange={(e) =>
                              setCustomSplitMap((prev) => ({
                                ...prev,
                                [String(t._id)]: e.target.value,
                              }))
                            }
                            placeholder="0.00"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="form-field full">
                  <label className="form-label">Notes / Description</label>
                  <input
                    className="input"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Optional receipt or context note"
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                {editingId && (
                  <button type="button" className="btn btn-secondary" onClick={resetForm}>
                    Cancel
                  </button>
                )}
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  <Plus size={15} />
                  {saving ? 'Saving…' : editingId ? 'Update Expense' : 'Add Expense'}
                </button>
              </div>
            </form>
          </div>
        ) : (
          <div className="card">
            <p className="muted" style={{ margin: 0 }}>
              Viewer role has read-only access to trip expenses and settlements.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
