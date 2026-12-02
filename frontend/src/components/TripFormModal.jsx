import { useState } from 'react';
import { X } from 'lucide-react';
import {
  SUPPORTED_CURRENCIES,
  TRIP_STATUSES,
  toDateInputValue,
} from '../utils/formatters';

export default function TripFormModal({
  isOpen,
  onClose,
  onSubmit,
  initialTrip = null,
  defaultCurrency = 'INR',
}) {
  const [name, setName] = useState(initialTrip?.name || '');
  const [description, setDescription] = useState(initialTrip?.description || '');
  const [startingLocation, setStartingLocation] = useState(initialTrip?.startingLocation || '');
  const [departureDate, setDepartureDate] = useState(
    toDateInputValue(initialTrip?.departureDate)
  );
  const [returnDate, setReturnDate] = useState(toDateInputValue(initialTrip?.returnDate));
  const [estimatedBudget, setEstimatedBudget] = useState(
    initialTrip?.estimatedBudget ?? ''
  );
  const [currency, setCurrency] = useState(initialTrip?.currency || defaultCurrency);
  const [status, setStatus] = useState(initialTrip?.status || 'planning');
  const [travellersInput, setTravellersInput] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!name.trim()) {
      setError('Trip name is required.');
      return;
    }
    if (!departureDate || !returnDate) {
      setError('Please select departure and return dates.');
      return;
    }
    if (new Date(returnDate) < new Date(departureDate)) {
      setError('Return date cannot be earlier than departure date.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        description: description.trim(),
        startingLocation: startingLocation.trim(),
        departureDate,
        returnDate,
        estimatedBudget: Number(estimatedBudget) || 0,
        currency,
        status,
      };

      if (!initialTrip && travellersInput.trim()) {
        payload.travellers = travellersInput
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean);
      }

      await onSubmit(payload);
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to save trip.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>{initialTrip ? 'Edit Trip' : 'Create New Trip'}</h2>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <form className="form-stack" onSubmit={handleSubmit}>
          {error && <div className="alert alert-error">{error}</div>}

          <div className="form-grid">
            <div className="form-field full">
              <label className="form-label">Trip Name *</label>
              <input
                className="input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Rajasthan Winter Circuit"
                required
              />
            </div>

            <div className="form-field">
              <label className="form-label">Starting Location</label>
              <input
                className="input"
                value={startingLocation}
                onChange={(e) => setStartingLocation(e.target.value)}
                placeholder="e.g. Bengaluru, India"
              />
            </div>

            <div className="form-field">
              <label className="form-label">Status</label>
              <select
                className="select"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                {TRIP_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s.charAt(0).toUpperCase() + s.slice(1)}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label className="form-label">Departure Date *</label>
              <input
                type="date"
                className="input"
                value={departureDate}
                onChange={(e) => setDepartureDate(e.target.value)}
                required
              />
            </div>

            <div className="form-field">
              <label className="form-label">Return Date *</label>
              <input
                type="date"
                className="input"
                value={returnDate}
                onChange={(e) => setReturnDate(e.target.value)}
                required
              />
            </div>

            <div className="form-field">
              <label className="form-label">Estimated Budget</label>
              <input
                type="number"
                min="0"
                step="0.01"
                className="input"
                value={estimatedBudget}
                onChange={(e) => setEstimatedBudget(e.target.value)}
                placeholder="50000"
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
              </select>
            </div>

            {!initialTrip && (
              <div className="form-field full">
                <label className="form-label">
                  Additional Travellers (comma-separated names)
                </label>
                <input
                  className="input"
                  value={travellersInput}
                  onChange={(e) => setTravellersInput(e.target.value)}
                  placeholder="e.g. Diya, Kabir, Meera"
                />
              </div>
            )}

            <div className="form-field full">
              <label className="form-label">Description</label>
              <textarea
                className="textarea"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Key goals, travel style, or notes for your group…"
              />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6 }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving…' : initialTrip ? 'Save Changes' : 'Create Trip'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
