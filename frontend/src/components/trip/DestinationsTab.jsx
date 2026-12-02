import { useEffect, useMemo, useState } from 'react';
import {
  MapContainer,
  Marker,
  Popup,
  TileLayer,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import L from 'leaflet';
import { Crosshair, MapPin, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import api from '../../api/client';
import { formatCurrency, formatDate, toDateInputValue } from '../../utils/formatters';

// Clean div-based pin icon so markers render reliably across Vite builds without broken asset paths.
const pinIcon = L.divIcon({
  className: 'routewise-pin-wrapper',
  html: `<div style="width:26px;height:26px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:#0d9488;border:3px solid #ffffff;box-shadow:0 3px 8px rgba(15,23,42,0.35);"></div>`,
  iconSize: [26, 26],
  iconAnchor: [13, 26],
  popupAnchor: [0, -24],
});

function FitBounds({ points }) {
  const map = useMap();

  useEffect(() => {
    if (points.length === 1) {
      map.setView([points[0].coordinates.lat, points[0].coordinates.lng], 10);
    } else if (points.length > 1) {
      const bounds = L.latLngBounds(
        points.map((p) => [p.coordinates.lat, p.coordinates.lng])
      );
      map.fitBounds(bounds, { padding: [40, 40] });
    }
  }, [map, points]);

  return null;
}

function MapClickPicker({ enabled, onPick }) {
  useMapEvents({
    click(e) {
      if (enabled) {
        onPick({
          lat: Number(e.latlng.lat.toFixed(6)),
          lng: Number(e.latlng.lng.toFixed(6)),
        });
      }
    },
  });
  return null;
}

const emptyForm = {
  name: '',
  city: '',
  country: '',
  description: '',
  arrivalDate: '',
  departureDate: '',
  notes: '',
  estimatedExpense: '',
  lat: '',
  lng: '',
};

export default function DestinationsTab({ trip, canEdit, onTripUpdated }) {
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [pickOnMap, setPickOnMap] = useState(false);
  const [geocoding, setGeocoding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const mappableDestinations = useMemo(
    () =>
      (trip.destinations || []).filter(
        (d) =>
          d.coordinates &&
          typeof d.coordinates.lat === 'number' &&
          typeof d.coordinates.lng === 'number'
      ),
    [trip.destinations]
  );

  const handleLookupCoordinates = async () => {
    const query = [form.name, form.city, form.country].filter(Boolean).join(', ');
    if (!query.trim()) {
      setError('Enter destination name, city, or country before looking up coordinates.');
      return;
    }

    setError('');
    setInfo('');
    setGeocoding(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(
          query
        )}`
      );
      const results = await res.json();
      if (!Array.isArray(results) || results.length === 0) {
        setInfo('No coordinates found for that place name. You can enter lat/lng or click on the map.');
        return;
      }
      setForm((prev) => ({
        ...prev,
        lat: Number(results[0].lat).toFixed(6),
        lng: Number(results[0].lon).toFixed(6),
      }));
      setInfo(`Found coordinates for "${results[0].display_name.split(',')[0]}".`);
    } catch {
      setInfo('Unable to reach geocoding service right now. You can pick a point directly on the map.');
    } finally {
      setGeocoding(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setSaving(true);
    try {
      const hasCoords = form.lat !== '' && form.lng !== '';
      const payload = {
        name: form.name,
        city: form.city,
        country: form.country,
        description: form.description,
        arrivalDate: form.arrivalDate || undefined,
        departureDate: form.departureDate || undefined,
        notes: form.notes,
        estimatedExpense: Number(form.estimatedExpense) || 0,
        coordinates: hasCoords
          ? { lat: Number(form.lat), lng: Number(form.lng) }
          : { lat: null, lng: null },
      };

      const res = editingId
        ? await api.put(`/trips/${trip._id}/destinations/${editingId}`, payload)
        : await api.post(`/trips/${trip._id}/destinations`, payload);

      onTripUpdated(res.data.trip);
      setForm(emptyForm);
      setEditingId(null);
      setPickOnMap(false);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save destination.');
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (dest) => {
    setEditingId(dest._id);
    setForm({
      name: dest.name || '',
      city: dest.city || '',
      country: dest.country || '',
      description: dest.description || '',
      arrivalDate: toDateInputValue(dest.arrivalDate),
      departureDate: toDateInputValue(dest.departureDate),
      notes: dest.notes || '',
      estimatedExpense: dest.estimatedExpense ?? '',
      lat: dest.coordinates?.lat ?? '',
      lng: dest.coordinates?.lng ?? '',
    });
  };

  const handleDelete = async (destinationId) => {
    if (!window.confirm('Remove this destination?')) return;
    const res = await api.delete(`/trips/${trip._id}/destinations/${destinationId}`);
    onTripUpdated(res.data.trip);
  };

  return (
    <div className="grid-2" style={{ alignItems: 'start' }}>
      <div className="list-stack" style={{ gap: 18 }}>
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Interactive Destination Map</h3>
            {canEdit && (
              <button
                type="button"
                className={`btn btn-sm ${pickOnMap ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setPickOnMap((prev) => !prev)}
              >
                <Crosshair size={14} />
                {pickOnMap ? 'Click map to set pin…' : 'Pick Coordinates on Map'}
              </button>
            )}
          </div>

          <div className="map-container">
            <MapContainer
              center={[20, 0]}
              zoom={2}
              style={{ height: '100%', width: '100%' }}
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              <FitBounds points={mappableDestinations} />
              <MapClickPicker
                enabled={pickOnMap}
                onPick={({ lat, lng }) => {
                  setForm((prev) => ({ ...prev, lat: String(lat), lng: String(lng) }));
                  setPickOnMap(false);
                  setInfo(`Selected coordinates: ${lat}, ${lng}`);
                }}
              />

              {mappableDestinations.map((dest) => (
                <Marker
                  key={dest._id}
                  position={[dest.coordinates.lat, dest.coordinates.lng]}
                  icon={pinIcon}
                >
                  <Popup>
                    <strong>{dest.name}</strong>
                    <div>
                      {dest.city}, {dest.country}
                    </div>
                    {dest.arrivalDate && (
                      <div style={{ fontSize: '0.8rem', marginTop: 4 }}>
                        {formatDate(dest.arrivalDate)} — {formatDate(dest.departureDate)}
                      </div>
                    )}
                  </Popup>
                </Marker>
              ))}
            </MapContainer>
          </div>
          <p className="muted" style={{ fontSize: '0.8rem', margin: '10px 0 0' }}>
            Showing {mappableDestinations.length} of {trip.destinations?.length || 0} destinations
            with saved coordinates.
          </p>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Destinations ({trip.destinations?.length || 0})</h3>
          </div>
          {!trip.destinations?.length ? (
            <div className="empty-state">No destinations added to this trip yet.</div>
          ) : (
            <div className="list-stack">
              {trip.destinations.map((dest) => {
                const hasCoords =
                  typeof dest.coordinates?.lat === 'number' &&
                  typeof dest.coordinates?.lng === 'number';
                return (
                  <div key={dest._id} className="list-row" style={{ alignItems: 'flex-start' }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <strong>{dest.name}</strong>
                        <span className="badge badge-neutral">
                          {dest.city}, {dest.country}
                        </span>
                        {!hasCoords && (
                          <span className="badge badge-archived">No coordinates</span>
                        )}
                      </div>
                      {(dest.arrivalDate || dest.departureDate) && (
                        <div className="muted" style={{ fontSize: '0.82rem', marginTop: 4 }}>
                          {formatDate(dest.arrivalDate)} — {formatDate(dest.departureDate)}
                        </div>
                      )}
                      {dest.description && (
                        <p style={{ margin: '6px 0 0', fontSize: '0.88rem' }}>{dest.description}</p>
                      )}
                      {dest.notes && (
                        <div className="muted" style={{ fontSize: '0.82rem', marginTop: 4 }}>
                          Note: {dest.notes}
                        </div>
                      )}
                      <div style={{ fontSize: '0.82rem', marginTop: 6, color: 'var(--primary)' }}>
                        Est. Expense: {formatCurrency(dest.estimatedExpense || 0, trip.currency)}
                        {hasCoords && (
                          <span className="muted">
                            {' '}
                            • ({dest.coordinates.lat.toFixed(3)}, {dest.coordinates.lng.toFixed(3)})
                          </span>
                        )}
                      </div>
                    </div>
                    {canEdit && (
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => startEdit(dest)}
                        >
                          <Pencil size={13} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => handleDelete(dest._id)}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {canEdit ? (
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">
              {editingId ? 'Edit Destination' : 'Add Destination'}
            </h3>
            <MapPin size={18} color="#0d9488" />
          </div>

          <form className="form-stack" onSubmit={handleSubmit}>
            {error && <div className="alert alert-error">{error}</div>}
            {info && <div className="alert alert-info">{info}</div>}

            <div className="form-grid">
              <div className="form-field full">
                <label className="form-label">Destination Name *</label>
                <input
                  className="input"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Amber Fort / Old City"
                  required
                />
              </div>

              <div className="form-field">
                <label className="form-label">City *</label>
                <input
                  className="input"
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  placeholder="Jaipur"
                  required
                />
              </div>

              <div className="form-field">
                <label className="form-label">Country *</label>
                <input
                  className="input"
                  value={form.country}
                  onChange={(e) => setForm({ ...form, country: e.target.value })}
                  placeholder="India"
                  required
                />
              </div>

              <div className="form-field">
                <label className="form-label">Planned Arrival</label>
                <input
                  type="date"
                  className="input"
                  value={form.arrivalDate}
                  onChange={(e) => setForm({ ...form, arrivalDate: e.target.value })}
                />
              </div>

              <div className="form-field">
                <label className="form-label">Planned Departure</label>
                <input
                  type="date"
                  className="input"
                  value={form.departureDate}
                  onChange={(e) => setForm({ ...form, departureDate: e.target.value })}
                />
              </div>

              <div className="form-field full">
                <label className="form-label">Estimated Expense ({trip.currency})</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  className="input"
                  value={form.estimatedExpense}
                  onChange={(e) => setForm({ ...form, estimatedExpense: e.target.value })}
                  placeholder="8500"
                />
              </div>

              <div className="form-field">
                <label className="form-label">Latitude (Optional)</label>
                <input
                  type="number"
                  step="any"
                  className="input"
                  value={form.lat}
                  onChange={(e) => setForm({ ...form, lat: e.target.value })}
                  placeholder="e.g. 26.9855"
                />
              </div>

              <div className="form-field">
                <label className="form-label">Longitude (Optional)</label>
                <input
                  type="number"
                  step="any"
                  className="input"
                  value={form.lng}
                  onChange={(e) => setForm({ ...form, lng: e.target.value })}
                  placeholder="e.g. 75.8513"
                />
              </div>

              <div className="form-field full">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={handleLookupCoordinates}
                  disabled={geocoding}
                >
                  <Search size={14} />
                  {geocoding ? 'Looking up…' : 'Look Up Coordinates (OpenStreetMap)'}
                </button>
              </div>

              <div className="form-field full">
                <label className="form-label">Description</label>
                <textarea
                  className="textarea"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Highlights, neighborhoods, or must-sees…"
                />
              </div>

              <div className="form-field full">
                <label className="form-label">Notes</label>
                <input
                  className="input"
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Booking reference, entry timings, etc."
                />
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              {editingId && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setEditingId(null);
                    setForm(emptyForm);
                  }}
                >
                  Cancel
                </button>
              )}
              <button type="submit" className="btn btn-primary" disabled={saving}>
                <Plus size={15} />
                {saving ? 'Saving…' : editingId ? 'Update Destination' : 'Add Destination'}
              </button>
            </div>
          </form>
        </div>
      ) : (
        <div className="card">
          <p className="muted" style={{ margin: 0 }}>
            You have <strong>{trip.currentUserRole}</strong> access on this trip. Only trip
            owners and editors can add or modify destinations.
          </p>
        </div>
      )}
    </div>
  );
}
