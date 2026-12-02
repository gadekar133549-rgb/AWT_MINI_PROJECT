const { Trip } = require('../models/Trip');
const { Expense } = require('../models/Expense');
const { toMinorUnits, fromMinorUnits } = require('../utils/expenseSplit');

exports.getDashboard = async (req, res) => {
  try {
    const userId = req.user._id;
    const trips = await Trip.find({
      $or: [{ owner: userId }, { 'collaborators.user': userId }],
    })
      .sort({ departureDate: 1 })
      .lean();

    const tripIds = trips.map((t) => t._id);
    const expenses = tripIds.length
      ? await Expense.find({ trip: { $in: tripIds } }).sort({ date: -1, createdAt: -1 }).lean()
      : [];

    const tripNameById = new Map(trips.map((t) => [String(t._id), t.name]));
    const now = new Date();

    const totalTrips = trips.length;
    const completedTrips = trips.filter(
      (t) => t.status === 'completed' || t.status === 'archived'
    ).length;
    const upcomingTrips = trips.filter((t) => {
      if (t.status === 'completed' || t.status === 'archived') return false;
      return t.status === 'upcoming' || t.status === 'planning' || new Date(t.departureDate) >= now;
    }).length;

    const expenditureByCurrencyMinor = new Map();
    const categoryMinor = new Map();
    const tripSpentMinor = new Map();

    expenses.forEach((exp) => {
      const code = (exp.currency || 'INR').toUpperCase();
      const minor = toMinorUnits(exp.amount);

      expenditureByCurrencyMinor.set(
        code,
        (expenditureByCurrencyMinor.get(code) || 0) + minor
      );
      categoryMinor.set(
        exp.category,
        (categoryMinor.get(exp.category) || 0) + minor
      );

      const tId = String(exp.trip);
      if (!tripSpentMinor.has(tId)) {
        tripSpentMinor.set(tId, new Map());
      }
      const perTripCurrency = tripSpentMinor.get(tId);
      perTripCurrency.set(code, (perTripCurrency.get(code) || 0) + minor);
    });

    const expenditureByCurrency = Array.from(expenditureByCurrencyMinor.entries()).map(
      ([currency, minor]) => ({
        currency,
        total: fromMinorUnits(minor),
      })
    );

    const primaryCurrency = req.user.homeCurrency || 'INR';
    const primaryTotal =
      expenditureByCurrency.find((e) => e.currency === primaryCurrency)?.total ??
      expenditureByCurrency[0]?.total ??
      0;
    const displayCurrency =
      expenditureByCurrency.find((e) => e.currency === primaryCurrency)?.currency ??
      expenditureByCurrency[0]?.currency ??
      primaryCurrency;

    const recentTrips = [...trips]
      .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
      .slice(0, 5)
      .map((t) => ({
        _id: t._id,
        name: t.name,
        startingLocation: t.startingLocation,
        departureDate: t.departureDate,
        returnDate: t.returnDate,
        status: t.status,
        currency: t.currency,
        estimatedBudget: t.estimatedBudget,
        destinationCount: t.destinations?.length || 0,
        travellerCount: t.travellers?.length || 0,
      }));

    const upcomingActivities = [];
    trips
      .filter((t) => t.status !== 'completed' && t.status !== 'archived')
      .forEach((t) => {
        (t.itinerary || []).forEach((item) => {
          upcomingActivities.push({
            _id: item._id,
            tripId: t._id,
            tripName: t.name,
            dayNumber: item.dayNumber,
            title: item.title,
            location: item.location,
            startTime: item.startTime,
            endTime: item.endTime,
            category: item.category,
            departureDate: t.departureDate,
          });
        });
      });

    upcomingActivities.sort((a, b) => {
      const dateDiff = new Date(a.departureDate) - new Date(b.departureDate);
      if (dateDiff !== 0) return dateDiff;
      if (a.dayNumber !== b.dayNumber) return a.dayNumber - b.dayNumber;
      return (a.startTime || '').localeCompare(b.startTime || '');
    });

    const recentExpenses = expenses.slice(0, 6).map((exp) => ({
      _id: exp._id,
      tripId: exp.trip,
      tripName: tripNameById.get(String(exp.trip)) || 'Trip',
      title: exp.title,
      category: exp.category,
      amount: exp.amount,
      currency: exp.currency,
      date: exp.date,
      paidBy: exp.paidBy?.name || 'Unknown',
    }));

    const categoryBreakdown = Array.from(categoryMinor.entries()).map(([category, minor]) => ({
      category,
      amount: fromMinorUnits(minor),
    }));

    const tripSpendingSeries = trips.slice(0, 6).map((t) => {
      const spentMap = tripSpentMinor.get(String(t._id));
      const spentInTripCurrency = spentMap ? spentMap.get(t.currency || 'INR') || 0 : 0;
      return {
        name: t.name.length > 16 ? `${t.name.slice(0, 14)}…` : t.name,
        budget: t.estimatedBudget || 0,
        spent: fromMinorUnits(spentInTripCurrency),
        currency: t.currency || 'INR',
      };
    });

    return res.json({
      stats: {
        totalTrips,
        upcomingTrips,
        completedTrips,
        primaryExpenditure: primaryTotal,
        displayCurrency,
        expenditureByCurrency,
        totalDestinations: trips.reduce((acc, t) => acc + (t.destinations?.length || 0), 0),
        totalExpensesCount: expenses.length,
      },
      recentTrips,
      upcomingActivities: upcomingActivities.slice(0, 8),
      recentExpenses,
      categoryBreakdown,
      tripSpendingSeries,
    });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to load dashboard data.' });
  }
};
