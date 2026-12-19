export type IconName =
  | 'car'
  | 'document'
  | 'clock'
  | 'check'
  | 'tow'
  | 'map'
  | 'plate'
  | 'copy'
  | 'handshake';

export interface Service {
  id: string;
  name: string;
  icon: IconName;
  summary: string;
  bring: string[];
}

/**
 * NOTE: "What to bring" lists are general guidance only.
 * Please review them against current CT DMV requirements before going live.
 */
export const SERVICES: Service[] = [
  {
    id: 'registration',
    name: 'Vehicle Registrations & Renewals',
    icon: 'car',
    summary:
      'New registrations and renewals for cars, trucks, and motorcycles, handled for you without the trip to the DMV.',
    bring: [
      'Valid driver’s license or state ID',
      'Vehicle title or current registration',
      'Proof of Connecticut auto insurance',
      'Bill of sale (for newly purchased vehicles)',
      'Emissions test results, if your vehicle is due',
    ],
  },
  {
    id: 'title-transfers',
    name: 'Title Transfers',
    icon: 'document',
    summary:
      'Buying or selling privately, gifting a vehicle, or transferring within the family? We prepare and process the paperwork.',
    bring: [
      'Original title, signed by the seller(s)',
      'Bill of sale with purchase price, date, and VIN',
      'Valid ID for the buyer',
      'Odometer disclosure (where required)',
      'Lien release, if the vehicle was financed',
    ],
  },
  {
    id: 'temporary-plates',
    name: 'Temporary Plates',
    icon: 'clock',
    summary:
      'Need to drive a newly purchased vehicle right away? We can help you get temporary plates quickly.',
    bring: [
      'Valid driver’s license or state ID',
      'Proof of ownership (title or bill of sale)',
      'Proof of Connecticut auto insurance',
    ],
  },
  {
    id: 'auto-insurance',
    name: 'Auto Insurance Services',
    icon: 'check',
    summary:
      'Get covered so you can register and drive. We help you find auto insurance that fits your vehicle and budget.',
    bring: [
      'Driver’s license for each driver',
      'Vehicle VIN, year, make, and model',
      'Current or previous insurance declarations page (if any)',
    ],
  },
  {
    id: 'salvage-rebuilt',
    name: 'Salvage to Rebuilt Title Assistance',
    icon: 'tow',
    summary:
      'Rebuilt a salvage vehicle? We guide you through the inspection and paperwork to get a rebuilt title.',
    bring: [
      'Salvage title or salvage certificate',
      'Receipts and bills of sale for major parts used',
      'Before and after photos of repairs',
      'Valid driver’s license or state ID',
    ],
  },
  {
    id: 'out-of-state',
    name: 'Out-of-State Registrations',
    icon: 'map',
    summary:
      'New to Connecticut? We transfer your out-of-state vehicle registration and title to CT.',
    bring: [
      'Out-of-state title (or lienholder information)',
      'Current out-of-state registration',
      'Valid driver’s license',
      'Proof of Connecticut auto insurance',
      'VIN verification, if required',
    ],
  },
  {
    id: 'plate-transfers',
    name: 'License Plate Transfers',
    icon: 'plate',
    summary:
      'Keep your plates when you change vehicles. We transfer your existing plates to your new car.',
    bring: [
      'Current registration for the plates being transferred',
      'Title or bill of sale for the new vehicle',
      'Proof of Connecticut auto insurance for the new vehicle',
      'Valid driver’s license or state ID',
    ],
  },
  {
    id: 'duplicates',
    name: 'Duplicate Titles & Registrations',
    icon: 'copy',
    summary:
      'Lost, stolen, or damaged title or registration? We help you get a replacement.',
    bring: [
      'Valid driver’s license or state ID',
      'Vehicle VIN and plate number',
      'Lien release, if the loan has been paid off',
    ],
  },
  {
    id: 'dealer',
    name: 'Dealer Registration Services',
    icon: 'handshake',
    summary:
      'Registration and title processing for dealerships, so your customers drive away sooner.',
    bring: [
      'Dealer license information',
      'Deal jacket / sales paperwork',
      'Title or manufacturer’s certificate of origin (MCO)',
      'Buyer’s ID and proof of insurance',
    ],
  },
];

export const BUSINESS = {
  name: 'CT Registration and Title Services',
  phone: '860-888-8393',
  phoneHref: 'tel:+18608888393',
  smsHref: 'sms:+18608888393',
  addressLine1: '151 Middle Tpke',
  addressLine2: 'Manchester, CT 06040',
  mapsQuery: '151 Middle Tpke, Manchester, CT 06040',
  // Online booking page (e.g. Google Calendar appointment schedule, Calendly).
  // Leave empty to have "Make an Appointment" open a text message instead.
  bookingUrl: '',
  // TODO: replace placeholders with real details
  email: 'info@example.com',
  hours: [
    { days: 'Monday – Friday', time: '9:00 AM – 6:00 PM' },
    { days: 'Saturday', time: '10:00 AM – 2:00 PM' },
    { days: 'Sunday', time: 'Closed' },
  ],
};
