import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarClock,
  CheckCircle2,
  Compass,
  IndianRupee,
  Plus,
  Receipt,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import TripFormModal from '../components/TripFormModal';
import { formatCurrency, formatDate } from '../utils/formatters';

const PIE_COLORS = ['#0d9488', '#0284c7', '#f59e0b', '#8b5cf6', '#ec4899', '#64748b'];

export default function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const loadDashboard = useCallback(async () => {
    try {
      setError('');
      const res = await api.get('/dashboard');
      setData(res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleQuickCreateTrip = async (payload) => {
    await api.post('/trips', payload);
    await loadDashboard();
  };

  if (loading) {
    return <p className="muted">Loading dashboard statistics…</p>;
  }

  const stats = data?.stats || {};
  const recentTrips = data?.recentTrips || [];
  const upcomingActivities = data?.upcomingActivities || [];
  const recentExpenses = data?.recentExpenses || [];
  const categoryBreakdown = data?.categoryBreakdown || [];
  const tripSpendingSeries = data?.tripSpendingSeries || [];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Welcome back, {user?.name?.split(' ')[0]}</h1>
          <p className="page-subtitle">
            Live overview across your trips, itineraries, and travel expenses.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
          <Plus size={17} />
          Quick Create Trip
        </button>
      </div>

      {error && (
        <div className="alert alert-error" style={{ marginBottom: 18 }}>
          {error}
        </div>
      )}

      <div className="stats-grid">
        <div className="stat-card">
          <div>
            <div className="stat-label">Total Trips</div>
            <div className="stat-value">{stats.totalTrips ?? 0}</div>
          </div>
          <div className="stat-icon" style={{ background: '#e0f2fe', color: '#0284c7' }}>
            <Compass size={22} />
          </div>
        </div>

        <div className="stat-card">
          <div>
            <div className="stat-label">Upcoming Trips</div>
            <div className="stat-value">{stats.upcomingTrips ?? 0}</div>
          </div>
          <div className="stat-icon" style={{ background: '#ccfbf1', color: '#0d9488' }}>
            <CalendarClock size={22} />
          </div>
        </div>

        <div className="stat-card">
          <div>
            <div className="stat-label">Completed</div>
            <div className="stat-value">{stats.completedTrips ?? 0}</div>
          </div>
          <div className="stat-icon" style={{ background: '#dcfce7', color: '#16a34a' }}>
            <CheckCircle2 size={22} />
          </div>
        </div>

        <div className="stat-card">
          <div>
            <div className="stat-label">Total Expenditure</div>
            <div className="stat-value">
              {formatCurrency(stats.primaryExpenditure ?? 0, stats.displayCurrency || 'INR')}
            </div>
            {stats.expenditureByCurrency?.length > 1 && (
              <div className="muted" style={{ fontSize: '0.75rem', marginTop: 4 }}>
                +{stats.expenditureByCurrency.length - 1} other currenc
                {stats.expenditureByCurrency.length - 1 === 1 ? 'y' : 'ies'}
              </div>
            )}
          </div>
          <div className="stat-icon" style={{ background: '#fef3c7', color: '#d97706' }}>
            <IndianRupee size={22} />
          </div>
        </div>
      </div>

      <div className="grid-2" style={{ marginBottom: 20 }}>
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Budget vs. Actual Spend</h3>
          </div>
          {tripSpendingSeries.length === 0 ? (
            <div className="empty-state">Create a trip to compare budget and spend.</div>
          ) : (
            <div style={{ width: '100%', height: 260 }}>
              <ResponsiveContainer>
                <BarChart data={tripSpendingSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" fontSize={12} />
                  <YAxis fontSize={12} />
                  <Tooltip />
                  <Bar dataKey="budget" name="Budget" fill="#cbd5e1" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="spent" name="Spent" fill="#0d9488" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Expenses by Category</h3>
          </div>
          {categoryBreakdown.length === 0 ? (
            <div className="empty-state">Record trip expenses to see spending categories.</div>
          ) : (
            <div style={{ width: '100%', height: 260 }}>
              <ResponsiveContainer>
                <PieChart>
                  <Pie
                    data={categoryBreakdown}
                    dataKey="amount"
                    nameKey="category"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={88}
                    paddingAngle={3}
                    label={({ category }) => category}
                  >
                    {categoryBreakdown.map((entry, idx) => (
                      <Cell key={entry.category} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Recent Trips</h3>
            <Link to="/trips" className="btn btn-ghost btn-sm">
              View All
            </Link>
          </div>
          {recentTrips.length === 0 ? (
            <div className="empty-state">
              No trips yet. Click <strong>Quick Create Trip</strong> to begin!
            </div>
          ) : (
            <div className="list-stack">
              {recentTrips.map((trip) => (
                <Link key={trip._id} to={`/trips/${trip._id}`} className="list-row">
                  <div>
                    <div style={{ fontWeight: 600 }}>{trip.name}</div>
                    <div className="muted" style={{ fontSize: '0.82rem' }}>
                      {formatDate(trip.departureDate)} — {formatDate(trip.returnDate)} •{' '}
                      {trip.destinationCount} destinations
                    </div>
                  </div>
                  <span className={`badge badge-${trip.status}`}>{trip.status}</span>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Upcoming Itinerary Activities</h3>
          </div>
          {upcomingActivities.length === 0 ? (
            <div className="empty-state">No itinerary activities scheduled yet.</div>
          ) : (
            <div className="list-stack">
              {upcomingActivities.map((act) => (
                <Link key={act._id} to={`/trips/${act.tripId}`} className="list-row">
                  <div>
                    <div style={{ fontWeight: 600 }}>{act.title}</div>
                    <div className="muted" style={{ fontSize: '0.82rem' }}>
                      {act.tripName} • Day {act.dayNumber} ({act.startTime}–{act.endTime})
                      {act.location ? ` • ${act.location}` : ''}
                    </div>
                  </div>
                  <span className="badge badge-neutral">{act.category}</span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="card" style={{ marginTop: 20 }}>
        <div className="card-header">
          <h3 className="card-title">Recent Expenses</h3>
          <Receipt size={18} color="#64748b" />
        </div>
        {recentExpenses.length === 0 ? (
          <div className="empty-state">No expenses recorded yet.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Expense</th>
                  <th>Trip</th>
                  <th>Category</th>
                  <th>Paid By</th>
                  <th>Date</th>
                  <th>Amount</th>
                </tr>
              </thead>
              <tbody>
                {recentExpenses.map((exp) => (
                  <tr key={exp._id}>
                    <td style={{ fontWeight: 600 }}>{exp.title}</td>
                    <td>
                      <Link to={`/trips/${exp.tripId}`} style={{ color: 'var(--primary)' }}>
                        {exp.tripName}
                      </Link>
                    </td>
                    <td>
                      <span className="badge badge-neutral">{exp.category}</span>
                    </td>
                    <td>{exp.paidBy}</td>
                    <td>{formatDate(exp.date)}</td>
                    <td style={{ fontWeight: 600 }}>
                      {formatCurrency(exp.amount, exp.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <TripFormModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSubmit={handleQuickCreateTrip}
        defaultCurrency={user?.homeCurrency || 'INR'}
      />
    </div>
  );
}
