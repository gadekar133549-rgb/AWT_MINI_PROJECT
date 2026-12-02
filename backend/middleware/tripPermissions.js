const { Trip } = require('../models/Trip');

/**
 * Determine the authenticated user's role within a trip.
 */
function getUserTripRole(trip, userId) {
  if (!trip || !userId) return null;
  const uid = String(userId);
  if (String(trip.owner?._id || trip.owner) === uid) {
    return 'owner';
  }
  const collab = (trip.collaborators || []).find(
    (entry) => String(entry.user?._id || entry.user) === uid
  );
  return collab ? collab.role : null;
}

/**
 * Middleware factory enforcing trip membership and role permissions.
 */
function requireTripRole(allowedRoles = ['owner', 'editor', 'contributor', 'viewer']) {
  return async (req, res, next) => {
    try {
      const tripId = req.params.tripId || req.params.id;
      const trip = await Trip.findById(tripId)
        .populate('owner', 'name email homeCurrency')
        .populate('collaborators.user', 'name email homeCurrency');

      if (!trip) {
        return res.status(404).json({ message: 'Trip not found.' });
      }

      const role = getUserTripRole(trip, req.user._id);
      if (!role || !allowedRoles.includes(role)) {
        return res.status(403).json({
          message: 'You do not have permission to perform this action on this trip.',
        });
      }

      req.trip = trip;
      req.tripRole = role;
      return next();
    } catch (error) {
      if (error.name === 'CastError') {
        return res.status(400).json({ message: 'Invalid trip identifier.' });
      }
      return res.status(500).json({ message: 'Failed to verify trip permissions.' });
    }
  };
}

module.exports = {
  getUserTripRole,
  requireTripRole,
};
