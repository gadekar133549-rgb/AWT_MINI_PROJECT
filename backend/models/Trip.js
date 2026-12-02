const mongoose = require('mongoose');

const TRIP_STATUSES = ['planning', 'upcoming', 'ongoing', 'completed', 'archived'];
const TRIP_ROLES = ['owner', 'editor', 'contributor', 'viewer'];
const ACTIVITY_CATEGORIES = [
  'Sightseeing',
  'Dining',
  'Transport',
  'Accommodation',
  'Adventure',
  'Leisure',
  'Other',
];
const PACKING_CATEGORIES = [
  'Clothing',
  'Documents',
  'Toiletries',
  'Electronics',
  'Medications',
  'Gear',
  'Footwear',
  'Miscellaneous',
];

const destinationSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    country: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    description: { type: String, default: '', trim: true },
    arrivalDate: { type: Date },
    departureDate: { type: Date },
    notes: { type: String, default: '', trim: true },
    estimatedExpense: { type: Number, default: 0, min: 0 },
    coordinates: {
      lat: { type: Number, min: -90, max: 90, default: null },
      lng: { type: Number, min: -180, max: 180, default: null },
    },
  },
  { timestamps: true }
);

const itineraryItemSchema = new mongoose.Schema(
  {
    dayNumber: { type: Number, required: true, min: 1 },
    date: { type: Date },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '', trim: true },
    location: { type: String, default: '', trim: true },
    startTime: { type: String, default: '09:00', trim: true },
    endTime: { type: String, default: '10:00', trim: true },
    estimatedCost: { type: Number, default: 0, min: 0 },
    category: {
      type: String,
      enum: ACTIVITY_CATEGORIES,
      default: 'Sightseeing',
    },
    order: { type: Number, default: 0 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

const packingItemSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    quantity: { type: Number, default: 1, min: 1 },
    category: {
      type: String,
      enum: PACKING_CATEGORIES,
      default: 'Miscellaneous',
    },
    packed: { type: Boolean, default: false },
    notes: { type: String, default: '', trim: true },
  },
  { timestamps: true }
);

const packingListSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    items: [packingItemSchema],
  },
  { timestamps: true }
);

const collaboratorSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    role: { type: String, enum: TRIP_ROLES, default: 'contributor' },
    addedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const travellerSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, lowercase: true, trim: true, default: '' },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
});

const tripSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Trip name is required'], trim: true },
    description: { type: String, default: '', trim: true },
    startingLocation: { type: String, default: '', trim: true },
    departureDate: { type: Date, required: [true, 'Departure date is required'] },
    returnDate: { type: Date, required: [true, 'Return date is required'] },
    estimatedBudget: { type: Number, default: 0, min: 0 },
    currency: {
      type: String,
      default: 'INR',
      uppercase: true,
      trim: true,
      minlength: 3,
      maxlength: 3,
    },
    status: {
      type: String,
      enum: TRIP_STATUSES,
      default: 'planning',
    },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    collaborators: [collaboratorSchema],
    travellers: [travellerSchema],
    destinations: [destinationSchema],
    itinerary: [itineraryItemSchema],
    packingLists: [packingListSchema],
  },
  { timestamps: true }
);

const Trip = mongoose.model('Trip', tripSchema);

module.exports = {
  Trip,
  TRIP_STATUSES,
  TRIP_ROLES,
  ACTIVITY_CATEGORIES,
  PACKING_CATEGORIES,
};
