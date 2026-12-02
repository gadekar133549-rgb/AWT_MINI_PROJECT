const {
  Trip,
  TRIP_STATUSES,
  TRIP_ROLES,
  ACTIVITY_CATEGORIES,
  PACKING_CATEGORIES,
} = require('../models/Trip');
const { Expense } = require('../models/Expense');
const User = require('../models/User');
const { getUserTripRole } = require('../middleware/tripPermissions');

function serializeTrip(trip, userId) {
  const obj = trip.toObject ? trip.toObject() : { ...trip };
  obj.currentUserRole = getUserTripRole(trip, userId);

  if (Array.isArray(obj.itinerary)) {
    obj.itinerary.sort((a, b) => {
      if (a.dayNumber !== b.dayNumber) return a.dayNumber - b.dayNumber;
      if ((a.order ?? 0) !== (b.order ?? 0)) return (a.order ?? 0) - (b.order ?? 0);
      return (a.startTime || '').localeCompare(b.startTime || '');
    });
  }
  return obj;
}

function parseOptionalCoordinates(coordinates) {
  if (!coordinates || coordinates.lat === '' || coordinates.lng === '' || coordinates.lat == null || coordinates.lng == null) {
    return { lat: null, lng: null };
  }
  const lat = Number(coordinates.lat);
  const lng = Number(coordinates.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    throw new Error('Coordinates must have valid latitude (-90 to 90) and longitude (-180 to 180).');
  }
  return { lat, lng };
}

exports.listTrips = async (req, res) => {
  try {
    const userId = req.user._id;
    const { status, search } = req.query;

    const filter = {
      $or: [{ owner: userId }, { 'collaborators.user': userId }],
    };

    if (status && status !== 'all') {
      filter.status = status;
    }

    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      filter.$and = [
        {
          $or: [
            { name: regex },
            { startingLocation: regex },
            { 'destinations.name': regex },
            { 'destinations.city': regex },
            { 'destinations.country': regex },
          ],
        },
      ];
    }

    const trips = await Trip.find(filter)
      .populate('owner', 'name email homeCurrency')
      .populate('collaborators.user', 'name email homeCurrency')
      .sort({ departureDate: 1 });

    const tripIds = trips.map((t) => t._id);
    const expenses = tripIds.length
      ? await Expense.find({ trip: { $in: tripIds } }).select('trip amount currency').lean()
      : [];

    const spentByTrip = new Map();
    expenses.forEach((e) => {
      const key = String(e.trip);
      if (!spentByTrip.has(key)) spentByTrip.set(key, {});
      const curMap = spentByTrip.get(key);
      const code = (e.currency || 'INR').toUpperCase();
      curMap[code] = Number(((curMap[code] || 0) + e.amount).toFixed(2));
    });

    const data = trips.map((t) => {
      const serialized = serializeTrip(t, userId);
      serialized.spentByCurrency = spentByTrip.get(String(t._id)) || {};
      return serialized;
    });

    return res.json({ trips: data });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to load trips.' });
  }
};

exports.createTrip = async (req, res) => {
  try {
    const {
      name,
      description,
      startingLocation,
      departureDate,
      returnDate,
      estimatedBudget,
      currency,
      status,
      travellers,
    } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ message: 'Trip name is required.' });
    }
    if (!departureDate || !returnDate) {
      return res.status(400).json({ message: 'Departure and return dates are required.' });
    }
    if (new Date(returnDate) < new Date(departureDate)) {
      return res.status(400).json({ message: 'Return date cannot be earlier than departure date.' });
    }

    const validStatus = TRIP_STATUSES.includes(status) ? status : 'planning';
    const initialTravellers = [
      {
        name: req.user.name,
        email: req.user.email,
        user: req.user._id,
      },
    ];

    if (Array.isArray(travellers)) {
      travellers.forEach((t) => {
        const trimmedName = typeof t === 'string' ? t.trim() : t?.name?.trim();
        if (trimmedName && trimmedName.toLowerCase() !== req.user.name.toLowerCase()) {
          initialTravellers.push({
            name: trimmedName,
            email: typeof t === 'object' ? (t.email || '').toLowerCase().trim() : '',
          });
        }
      });
    }

    const trip = await Trip.create({
      name: name.trim(),
      description: (description || '').trim(),
      startingLocation: (startingLocation || '').trim(),
      departureDate,
      returnDate,
      estimatedBudget: Number(estimatedBudget) || 0,
      currency: (currency || req.user.homeCurrency || 'INR').toUpperCase().slice(0, 3),
      status: validStatus,
      owner: req.user._id,
      collaborators: [{ user: req.user._id, role: 'owner' }],
      travellers: initialTravellers,
      packingLists: [{ title: 'Trip Essentials', items: [] }],
    });

    const populated = await Trip.findById(trip._id)
      .populate('owner', 'name email homeCurrency')
      .populate('collaborators.user', 'name email homeCurrency');

    return res.status(201).json({ trip: serializeTrip(populated, req.user._id) });
  } catch (error) {
    return res.status(500).json({ message: error.message || 'Failed to create trip.' });
  }
};

exports.getTripById = (req, res) => {
  return res.json({ trip: serializeTrip(req.trip, req.user._id) });
};

exports.updateTrip = async (req, res) => {
  try {
    const trip = req.trip;
    const {
      name,
      description,
      startingLocation,
      departureDate,
      returnDate,
      estimatedBudget,
      currency,
      status,
    } = req.body;

    if (name !== undefined) {
      if (!name.trim()) return res.status(400).json({ message: 'Trip name cannot be empty.' });
      trip.name = name.trim();
    }
    if (description !== undefined) trip.description = String(description).trim();
    if (startingLocation !== undefined) trip.startingLocation = String(startingLocation).trim();
    if (departureDate !== undefined) trip.departureDate = departureDate;
    if (returnDate !== undefined) trip.returnDate = returnDate;
    if (new Date(trip.returnDate) < new Date(trip.departureDate)) {
      return res.status(400).json({ message: 'Return date cannot be earlier than departure date.' });
    }
    if (estimatedBudget !== undefined) trip.estimatedBudget = Math.max(0, Number(estimatedBudget) || 0);
    if (currency !== undefined) {
      const code = String(currency).toUpperCase().trim();
      if (!/^[A-Z]{3}$/.test(code)) {
        return res.status(400).json({ message: 'Currency must be a 3-letter ISO code.' });
      }
      trip.currency = code;
    }
    if (status !== undefined) {
      if (!TRIP_STATUSES.includes(status)) {
        return res.status(400).json({ message: 'Invalid trip status.' });
      }
      trip.status = status;
    }

    await trip.save();
    return res.json({ trip: serializeTrip(trip, req.user._id) });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to update trip.' });
  }
};

exports.archiveTrip = async (req, res) => {
  try {
    req.trip.status = req.trip.status === 'archived' ? 'completed' : 'archived';
    await req.trip.save();
    return res.json({ trip: serializeTrip(req.trip, req.user._id) });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to update archive status.' });
  }
};

exports.deleteTrip = async (req, res) => {
  try {
    await Expense.deleteMany({ trip: req.trip._id });
    await Trip.deleteOne({ _id: req.trip._id });
    return res.json({ message: 'Trip deleted successfully.' });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to delete trip.' });
  }
};

// ---------------- Collaborators & Travellers ----------------

exports.inviteCollaborator = async (req, res) => {
  try {
    const { email, role = 'contributor' } = req.body;
    if (!email || !email.trim()) {
      return res.status(400).json({ message: 'Collaborator email is required.' });
    }
    if (!['editor', 'contributor', 'viewer'].includes(role)) {
      return res.status(400).json({ message: 'Role must be editor, contributor, or viewer.' });
    }

    const invitedUser = await User.findOne({ email: email.toLowerCase().trim() });
    if (!invitedUser) {
      return res.status(404).json({ message: 'No registered RouteWise user found with that email.' });
    }
    if (String(invitedUser._id) === String(req.trip.owner._id || req.trip.owner)) {
      return res.status(400).json({ message: 'The trip owner is already part of this trip.' });
    }

    const existing = req.trip.collaborators.find(
      (c) => String(c.user._id || c.user) === String(invitedUser._id)
    );
    if (existing) {
      existing.role = role;
    } else {
      req.trip.collaborators.push({ user: invitedUser._id, role });
    }

    // Ensure the collaborator also exists in the trip's travellers list for expense splitting.
    const existingTraveller = req.trip.travellers.find(
      (t) =>
        (t.user && String(t.user) === String(invitedUser._id)) ||
        (t.email && t.email === invitedUser.email)
    );
    if (!existingTraveller) {
      req.trip.travellers.push({
        name: invitedUser.name,
        email: invitedUser.email,
        user: invitedUser._id,
      });
    } else if (!existingTraveller.user) {
      existingTraveller.user = invitedUser._id;
    }

    await req.trip.save();
    await req.trip.populate('collaborators.user', 'name email homeCurrency');
    return res.json({ trip: serializeTrip(req.trip, req.user._id) });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to invite collaborator.' });
  }
};

exports.updateCollaboratorRole = async (req, res) => {
  try {
    const { collaboratorUserId } = req.params;
    const { role } = req.body;
    if (!TRIP_ROLES.includes(role) || role === 'owner') {
      return res.status(400).json({ message: 'Role must be editor, contributor, or viewer.' });
    }

    const collab = req.trip.collaborators.find(
      (c) => String(c.user._id || c.user) === collaboratorUserId
    );
    if (!collab) {
      return res.status(404).json({ message: 'Collaborator not found.' });
    }

    collab.role = role;
    await req.trip.save();
    await req.trip.populate('collaborators.user', 'name email homeCurrency');
    return res.json({ trip: serializeTrip(req.trip, req.user._id) });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to update collaborator role.' });
  }
};

exports.removeCollaborator = async (req, res) => {
  try {
    const { collaboratorUserId } = req.params;
    if (String(req.trip.owner._id || req.trip.owner) === collaboratorUserId) {
      return res.status(400).json({ message: 'Cannot remove the trip owner.' });
    }

    req.trip.collaborators = req.trip.collaborators.filter(
      (c) => String(c.user._id || c.user) !== collaboratorUserId
    );
    await req.trip.save();
    await req.trip.populate('collaborators.user', 'name email homeCurrency');
    return res.json({ trip: serializeTrip(req.trip, req.user._id) });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to remove collaborator.' });
  }
};

exports.addTraveller = async (req, res) => {
  try {
    const { name, email } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ message: 'Traveller name is required.' });
    }
    req.trip.travellers.push({
      name: name.trim(),
      email: (email || '').toLowerCase().trim(),
    });
    await req.trip.save();
    return res.status(201).json({ trip: serializeTrip(req.trip, req.user._id) });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to add traveller.' });
  }
};

exports.removeTraveller = async (req, res) => {
  try {
    const { travellerId } = req.params;
    const traveller = req.trip.travellers.id(travellerId);
    if (!traveller) {
      return res.status(404).json({ message: 'Traveller not found.' });
    }
    if (traveller.user && String(traveller.user) === String(req.trip.owner._id || req.trip.owner)) {
      return res.status(400).json({ message: 'Cannot remove the trip owner from travellers.' });
    }

    const usedInExpense = await Expense.exists({
      trip: req.trip._id,
      $or: [
        { 'paidBy.travellerId': traveller._id },
        { 'splits.travellerId': traveller._id },
      ],
    });
    if (usedInExpense) {
      return res.status(400).json({
        message: 'This traveller is referenced in recorded expenses and cannot be removed.',
      });
    }

    traveller.deleteOne();
    await req.trip.save();
    return res.json({ trip: serializeTrip(req.trip, req.user._id) });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to remove traveller.' });
  }
};

// ---------------- Destinations ----------------

exports.addDestination = async (req, res) => {
  try {
    const { name, country, city, description, arrivalDate, departureDate, notes, estimatedExpense, coordinates } =
      req.body;
    if (!name?.trim() || !country?.trim() || !city?.trim()) {
      return res.status(400).json({ message: 'Destination name, city, and country are required.' });
    }

    const parsedCoords = parseOptionalCoordinates(coordinates);
    req.trip.destinations.push({
      name: name.trim(),
      country: country.trim(),
      city: city.trim(),
      description: (description || '').trim(),
      arrivalDate: arrivalDate || undefined,
      departureDate: departureDate || undefined,
      notes: (notes || '').trim(),
      estimatedExpense: Math.max(0, Number(estimatedExpense) || 0),
      coordinates: parsedCoords,
    });

    await req.trip.save();
    return res.status(201).json({ trip: serializeTrip(req.trip, req.user._id) });
  } catch (error) {
    return res.status(400).json({ message: error.message || 'Failed to add destination.' });
  }
};

exports.updateDestination = async (req, res) => {
  try {
    const dest = req.trip.destinations.id(req.params.destinationId);
    if (!dest) {
      return res.status(404).json({ message: 'Destination not found.' });
    }

    const fields = ['name', 'country', 'city', 'description', 'arrivalDate', 'departureDate', 'notes'];
    fields.forEach((field) => {
      if (req.body[field] !== undefined) {
        dest[field] = typeof req.body[field] === 'string' ? req.body[field].trim() : req.body[field];
      }
    });
    if (req.body.estimatedExpense !== undefined) {
      dest.estimatedExpense = Math.max(0, Number(req.body.estimatedExpense) || 0);
    }
    if (req.body.coordinates !== undefined) {
      dest.coordinates = parseOptionalCoordinates(req.body.coordinates);
    }

    await req.trip.save();
    return res.json({ trip: serializeTrip(req.trip, req.user._id) });
  } catch (error) {
    return res.status(400).json({ message: error.message || 'Failed to update destination.' });
  }
};

exports.deleteDestination = async (req, res) => {
  try {
    const dest = req.trip.destinations.id(req.params.destinationId);
    if (!dest) {
      return res.status(404).json({ message: 'Destination not found.' });
    }
    dest.deleteOne();
    await req.trip.save();
    return res.json({ trip: serializeTrip(req.trip, req.user._id) });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to delete destination.' });
  }
};

// ---------------- Itinerary ----------------

exports.addItineraryItem = async (req, res) => {
  try {
    const { dayNumber, date, title, description, location, startTime, endTime, estimatedCost, category } =
      req.body;
    if (!title?.trim()) {
      return res.status(400).json({ message: 'Activity name is required.' });
    }
    const day = Math.max(1, Number(dayNumber) || 1);
    const sameDayItems = req.trip.itinerary.filter((i) => i.dayNumber === day);
    const nextOrder = sameDayItems.length
      ? Math.max(...sameDayItems.map((i) => i.order || 0)) + 1
      : 0;

    req.trip.itinerary.push({
      dayNumber: day,
      date: date || undefined,
      title: title.trim(),
      description: (description || '').trim(),
      location: (location || '').trim(),
      startTime: startTime || '09:00',
      endTime: endTime || '10:00',
      estimatedCost: Math.max(0, Number(estimatedCost) || 0),
      category: ACTIVITY_CATEGORIES.includes(category) ? category : 'Sightseeing',
      order: nextOrder,
      createdBy: req.user._id,
    });

    await req.trip.save();
    return res.status(201).json({ trip: serializeTrip(req.trip, req.user._id) });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to add itinerary activity.' });
  }
};

exports.updateItineraryItem = async (req, res) => {
  try {
    const item = req.trip.itinerary.id(req.params.itemId);
    if (!item) {
      return res.status(404).json({ message: 'Activity not found.' });
    }

    const { dayNumber, date, title, description, location, startTime, endTime, estimatedCost, category } =
      req.body;
    if (dayNumber !== undefined) item.dayNumber = Math.max(1, Number(dayNumber) || 1);
    if (date !== undefined) item.date = date || undefined;
    if (title !== undefined) {
      if (!title.trim()) return res.status(400).json({ message: 'Activity name cannot be empty.' });
      item.title = title.trim();
    }
    if (description !== undefined) item.description = String(description).trim();
    if (location !== undefined) item.location = String(location).trim();
    if (startTime !== undefined) item.startTime = startTime;
    if (endTime !== undefined) item.endTime = endTime;
    if (estimatedCost !== undefined) item.estimatedCost = Math.max(0, Number(estimatedCost) || 0);
    if (category !== undefined && ACTIVITY_CATEGORIES.includes(category)) item.category = category;

    await req.trip.save();
    return res.json({ trip: serializeTrip(req.trip, req.user._id) });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to update activity.' });
  }
};

exports.deleteItineraryItem = async (req, res) => {
  try {
    const item = req.trip.itinerary.id(req.params.itemId);
    if (!item) {
      return res.status(404).json({ message: 'Activity not found.' });
    }
    item.deleteOne();
    await req.trip.save();
    return res.json({ trip: serializeTrip(req.trip, req.user._id) });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to delete activity.' });
  }
};

exports.reorderItinerary = async (req, res) => {
  try {
    const { dayNumber, orderedIds } = req.body;
    if (!Array.isArray(orderedIds)) {
      return res.status(400).json({ message: 'orderedIds array is required.' });
    }

    orderedIds.forEach((id, index) => {
      const item = req.trip.itinerary.id(id);
      if (item) {
        if (dayNumber !== undefined) item.dayNumber = Math.max(1, Number(dayNumber));
        item.order = index;
      }
    });

    await req.trip.save();
    return res.json({ trip: serializeTrip(req.trip, req.user._id) });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to reorder activities.' });
  }
};

// ---------------- Packing Checklists ----------------

exports.createPackingList = async (req, res) => {
  try {
    const { title } = req.body;
    if (!title?.trim()) {
      return res.status(400).json({ message: 'Packing list title is required.' });
    }
    req.trip.packingLists.push({ title: title.trim(), items: [] });
    await req.trip.save();
    return res.status(201).json({ trip: serializeTrip(req.trip, req.user._id) });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to create packing list.' });
  }
};

exports.deletePackingList = async (req, res) => {
  try {
    const list = req.trip.packingLists.id(req.params.listId);
    if (!list) {
      return res.status(404).json({ message: 'Packing list not found.' });
    }
    list.deleteOne();
    await req.trip.save();
    return res.json({ trip: serializeTrip(req.trip, req.user._id) });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to delete packing list.' });
  }
};

exports.addPackingItem = async (req, res) => {
  try {
    const list = req.trip.packingLists.id(req.params.listId);
    if (!list) {
      return res.status(404).json({ message: 'Packing list not found.' });
    }

    const { name, quantity, category, notes } = req.body;
    if (!name?.trim()) {
      return res.status(400).json({ message: 'Item name is required.' });
    }

    list.items.push({
      name: name.trim(),
      quantity: Math.max(1, Number(quantity) || 1),
      category: PACKING_CATEGORIES.includes(category) ? category : 'Miscellaneous',
      packed: false,
      notes: (notes || '').trim(),
    });

    await req.trip.save();
    return res.status(201).json({ trip: serializeTrip(req.trip, req.user._id) });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to add packing item.' });
  }
};

exports.updatePackingItem = async (req, res) => {
  try {
    const list = req.trip.packingLists.id(req.params.listId);
    if (!list) {
      return res.status(404).json({ message: 'Packing list not found.' });
    }
    const item = list.items.id(req.params.itemId);
    if (!item) {
      return res.status(404).json({ message: 'Packing item not found.' });
    }

    const { name, quantity, category, packed, notes } = req.body;
    if (name !== undefined) {
      if (!name.trim()) return res.status(400).json({ message: 'Item name cannot be empty.' });
      item.name = name.trim();
    }
    if (quantity !== undefined) item.quantity = Math.max(1, Number(quantity) || 1);
    if (category !== undefined && PACKING_CATEGORIES.includes(category)) item.category = category;
    if (packed !== undefined) item.packed = Boolean(packed);
    if (notes !== undefined) item.notes = String(notes).trim();

    await req.trip.save();
    return res.json({ trip: serializeTrip(req.trip, req.user._id) });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to update packing item.' });
  }
};

exports.deletePackingItem = async (req, res) => {
  try {
    const list = req.trip.packingLists.id(req.params.listId);
    if (!list) {
      return res.status(404).json({ message: 'Packing list not found.' });
    }
    const item = list.items.id(req.params.itemId);
    if (!item) {
      return res.status(404).json({ message: 'Packing item not found.' });
    }
    item.deleteOne();
    await req.trip.save();
    return res.json({ trip: serializeTrip(req.trip, req.user._id) });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to delete packing item.' });
  }
};
