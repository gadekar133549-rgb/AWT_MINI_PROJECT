const express = require('express');
const { protect } = require('../middleware/authMiddleware');
const { requireTripRole } = require('../middleware/tripPermissions');
const tripController = require('../controllers/tripController');
const expenseController = require('../controllers/expenseController');

const router = express.Router();

router.use(protect);

// Trip collection & metadata
router.get('/', tripController.listTrips);
router.post('/', tripController.createTrip);
router.get('/:tripId', requireTripRole(['owner', 'editor', 'contributor', 'viewer']), tripController.getTripById);
router.put('/:tripId', requireTripRole(['owner', 'editor']), tripController.updateTrip);
router.patch('/:tripId/archive', requireTripRole(['owner', 'editor']), tripController.archiveTrip);
router.delete('/:tripId', requireTripRole(['owner']), tripController.deleteTrip);

// Collaborators & Travellers
router.post('/:tripId/collaborators', requireTripRole(['owner']), tripController.inviteCollaborator);
router.patch(
  '/:tripId/collaborators/:collaboratorUserId',
  requireTripRole(['owner']),
  tripController.updateCollaboratorRole
);
router.delete(
  '/:tripId/collaborators/:collaboratorUserId',
  requireTripRole(['owner']),
  tripController.removeCollaborator
);
router.post('/:tripId/travellers', requireTripRole(['owner', 'editor']), tripController.addTraveller);
router.delete(
  '/:tripId/travellers/:travellerId',
  requireTripRole(['owner']),
  tripController.removeTraveller
);

// Destinations
router.post('/:tripId/destinations', requireTripRole(['owner', 'editor']), tripController.addDestination);
router.put(
  '/:tripId/destinations/:destinationId',
  requireTripRole(['owner', 'editor']),
  tripController.updateDestination
);
router.delete(
  '/:tripId/destinations/:destinationId',
  requireTripRole(['owner', 'editor']),
  tripController.deleteDestination
);

// Itinerary Builder
router.post(
  '/:tripId/itinerary',
  requireTripRole(['owner', 'editor', 'contributor']),
  tripController.addItineraryItem
);
router.put(
  '/:tripId/itinerary/reorder',
  requireTripRole(['owner', 'editor', 'contributor']),
  tripController.reorderItinerary
);
router.put(
  '/:tripId/itinerary/:itemId',
  requireTripRole(['owner', 'editor', 'contributor']),
  tripController.updateItineraryItem
);
router.delete(
  '/:tripId/itinerary/:itemId',
  requireTripRole(['owner', 'editor', 'contributor']),
  tripController.deleteItineraryItem
);

// Expenses & Splitting
router.get(
  '/:tripId/expenses',
  requireTripRole(['owner', 'editor', 'contributor', 'viewer']),
  expenseController.listTripExpenses
);
router.post(
  '/:tripId/expenses',
  requireTripRole(['owner', 'editor', 'contributor']),
  expenseController.addExpense
);
router.put(
  '/:tripId/expenses/:expenseId',
  requireTripRole(['owner', 'editor', 'contributor']),
  expenseController.updateExpense
);
router.delete(
  '/:tripId/expenses/:expenseId',
  requireTripRole(['owner', 'editor', 'contributor']),
  expenseController.deleteExpense
);

// Packing Checklists
router.post(
  '/:tripId/packing-lists',
  requireTripRole(['owner', 'editor', 'contributor']),
  tripController.createPackingList
);
router.delete(
  '/:tripId/packing-lists/:listId',
  requireTripRole(['owner', 'editor']),
  tripController.deletePackingList
);
router.post(
  '/:tripId/packing-lists/:listId/items',
  requireTripRole(['owner', 'editor', 'contributor']),
  tripController.addPackingItem
);
router.put(
  '/:tripId/packing-lists/:listId/items/:itemId',
  requireTripRole(['owner', 'editor', 'contributor']),
  tripController.updatePackingItem
);
router.delete(
  '/:tripId/packing-lists/:listId/items/:itemId',
  requireTripRole(['owner', 'editor', 'contributor']),
  tripController.deletePackingItem
);

module.exports = router;
