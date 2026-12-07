// Generic API Response structure
export type GenericApiResponse<T> = {
  code: number;
  message: string;
  responsecode: string;
  object: T;
  resulthashcode?: string;
};

// User types
export type AppUserPersonalInfo = {
  firstname: string;
  middlename: string;
  lastname: string;
  email: string;
  phonenumber: string;
  identitynumber: string;
};

export type AppUser = {
  id: string;
  personalinfo: AppUserPersonalInfo;
  statusset: UserStatusSet;
  username: string;
  localesettings: AppUserLocaleSettings;
};

export type AppUserLocaleSettings = {
  locale: string;
  currency: "EUR" | "USD" | "GBP" | "TRY";
}

export type UserStatusSet = {
  id: string;
  lockstatus: "LOCKED" | "UNLOCKED";
  servicestatus: "ACTIVE" | "INACTIVE" | "SUSPENDED";
  operationstatus: "ENABLED" | "DISABLED";
  verificationstatus: "VERIFIED" | "REJECTED" | "PENDING";
}

export type VillaAdminUser = AppUser & {
  villa: Villa;
};

export type VillaAdminAction = 'deactivate' | 'reactivate' | 'cancel-invitation';

export type VillaAdminSummary = {
  id: string;
  email: string;
  owner: boolean;
  status: 'ACTIVE' | 'INACTIVE' | 'PENDING' | 'EXPIRED';
  canreactivate: boolean;
  expirationdate: number | null;
};

export type SetFirstPassword = {
  passwordsetrequestid: string;
  newpassword: string;
  confirmpassword: string;
};

export type TokenizedUser = {
  accesstoken: string;
  refreshtoken: string;
  accesstokenexpiration?: number;
  refreshtokenexpiration?: number;
  user: AppUser;
};

// Login flow types
export type AppUserLogin_WC_MLS_XAction = {
  login: string;
  password: string;
};

export type AppUserLogin_WC_MLS_XAction_Response = {
  ackid: string;
  requestid: string;
};

export type Verify_LoginVerification_XAction = {
  requestid: string;
  code: string;
};

export type VillaPublicInfo = {
  name: string;
  description: string;
  location: string;
  maxGuests: number;
  bedrooms: number;
  bathrooms: number;
  amenities: string[];
  images: string[];
};

export type VillaPrivateInfo = {
  address: Address;
};

export type Address = {
  street: string;
  city: string;
  state: string;
  postcode: string;
  country: string;
};

export type Price = {
  amount: string;
  currency: string;
};

export type PricingRange = {
  id: string;
  startperiod: string;
  endperiod: string;
  pricepernight: Price;
};

export type VillaPricingSchema = {
  id: string;
  pricingranges: PricingRange[];
};

export type Villa = {
  id: string;
  publicinfo: VillaPublicInfo;
  privateinfo: VillaPrivateInfo;
  pricing: VillaPricingSchema;
  owner: VillaAdminUser;
  operators: VillaOperator[];
};

export type VillaOperator = {
  id: string;
  user: VillaAdminUser;
  villa : Villa;
  priviliges: VillaOperatorPrivileges;
};

export type VillaOperatorPrivileges = {
  bookings: number;
  pricing: number;
  availability: number;
  publicinfo: number;
  privateinfo: number;
  reviews: number;
  messages: number;
};

export interface CreateVillaRequest {
  name: string;
  description: string;
  location: string;
  pricePerNight: number;
  maxGuests: number;
  bedrooms: number;
  bathrooms: number;
  amenities: string[];
  images: string[];
}

export interface UpdateVillaRequest extends Partial<CreateVillaRequest> {
  isActive?: boolean;
}

export interface DashboardStats {
  totalVillas: number;
  activeVillas: number;
  totalBookings: number;
  revenue: number;
  recentBookings: Booking[];
}

export interface Booking {
  id: string;
  villaId: string;
  villaName: string;
  guestName: string;
  guestEmail: string;
  checkIn: string;
  checkOut: string;
  totalPrice: number;
  status: 'pending' | 'confirmed' | 'cancelled' | 'completed';
  createdAt: string;
}

export type Page<T> = {
  content: T[];
  last: boolean;
  totalElements: number;
  totalPages: number;
  sort: Sort;
  first: boolean;
  number: number;
  numberOfElements: number;
  size: number;
  empty: boolean;
  pageable: Pageable;
}

export type Pageable = {
  sort: Sort;
  pageNumber: number;
  pageSize: number;
  offset: number;
  paged: boolean;
  unpaged: boolean;
}

export type Sort = {
  sorted: boolean;
  unsorted: boolean;
  empty: boolean;
}

// Calendar Management Types
export type SimpleVillaBooking = {
  id: string;
  origin?: string | null;
  bookingcode: string;
  startdate: string;
  enddate: string;
  inquiror: AppUser;
};

export type VillaPricingWithVillaBooking = {
  pricing: VillaPricingSchema;
  bookings: SimpleVillaBooking[];
};

// Villa Stats Types
export type VillaStat = {
  id: string;
  lastupdate: number; // timestamp
  statcode: string;
  value: string;
  prefix: string;
  suffix: string;
  color: string;
};

export type Get_VillaStats_WC_MLS_XAction_Response = {
  stats: VillaStat[];
};

// Villa Stat Constants (matching Java backend)
export const VillaStatConstants = {
  BOOKINGS_TOTAL_STATCODE: 'bookings.total',
  BOOKING_NIGHTS_TOTAL_STATCODE: 'bookings.nights.total',
  REVENUE_TOTAL_STATCODE: 'bookings.revenue.total',
  VILLA_OCCUPANCY_RATE_STATCODE: 'villa.occupancy.rate',
} as const;

// Villa Booking Types
export type VillaBookingTimestamps = {
  creationdate: number;
  lastupdate: number;
};

export type VillaBookingStatus = "PENDING" | "CONFIRMED" | "CANCELLED" | "REJECTED" | "COMPLETED";

export type PaymentStatus = "PENDING" | "COMPLETED" | "FAILED" | "REFUNDED";

export type Payment = {
  id: string;
  status: PaymentStatus;
  externalid: string;
  amount: string;
  currency: string;
  creationdate: string;
};

export type VillaGuestUser = AppUser & {
  identitynumber: string;
};

export type ServicableItem = {
  id: string;
  name: string;
  description: string;
  price: Price;
  iconlink: string;
  unit: string;
  minimum: number;
  maximum: number;
  status: ServicableItemStatus
};

export type ServicableItemStatus = "ACTIVE" | "INACTIVE";

export type VillaBookingAdditionalService = {
  item: ServicableItem;
  payment?: Payment;
  quantity: number;
};

export type VillaBookingSummaryView = {
  id: string;
  bookingcode: string;
  origin?: string | null;
  timestamps: VillaBookingTimestamps;
  startdate: string; // YYYYMMDD format
  enddate: string; // YYYYMMDD format
  status: VillaBookingStatus;
  inquiror: VillaGuestUser;
  services?: VillaBookingAdditionalService[];
  bookingpayment?: Payment;
  numberofguests: number;
  guests?: VillaBookingGuest[]
};

// Villa Bookings Filter Types
export type VillaBookingsFilter = {
  villaid: string; // required
  startdate?: string; // optional YYYYMMDD format
  enddate?: string; // optional YYYYMMDD format
  query?: string; // optional free text search
  origin?: string;
  page: number;
  size: number;
};

export type VillaBookingGuest = {
  id: string;
  personalinfo: VillaBookingGuestPersonalInfo;
}

export type VillaBookingGuestPersonalInfo = {
  firstname: string;
  middlename: string;
  lastname: string;
  email: string;
  phonenumber: string;
  passportno: string;
  passportcountry: string;
  age: number;
  passportfront: AppFile;
  passportback: AppFile;
};

export type AppFile = {
  id: string;
  filename: string;
  url: string;
  mimetype: string;
  size: number; // in bytes
}

// Booking Details Types
export type BookingInquirorDetails = {
  personalInfo: VillaBookingGuestPersonalInfo;
  contactDetails: {
    email: string;
    phone: string;
    alternatePhone?: string;
  };
  identityVerification: {
    identityNumber: string;
    passportDetails: {
      passportNumber: string;
      country: string;
      frontImage: AppFile;
      backImage: AppFile;
    };
  };
};

export type BookingPaymentDetails = {
  bookingPayment: Payment;
  additionalServices: VillaBookingAdditionalService[];
  totalAmount: number;
  currency: string;
  paymentBreakdown: {
    accommodationTotal: number;
    servicesTotal: number;
    taxesAndFees: number;
    discounts: number;
  };
};

export type BookingFullDetails = VillaBookingSummaryView & {
  inquirorDetails: BookingInquirorDetails;
  paymentDetails: BookingPaymentDetails;
  villa: Villa;
  specialRequests?: string;
  internalNotes?: string;
};

export type GuestbookEntry = {
  id: string;
  name: string;
  countrycode?: string | null;
  title: string;
  review: string;
  rating: number;
  publishdate: string;
};

export type Get_GuestbookEntries_WC_MLS_XAction_Response = {
  entries: GuestbookEntry[];
  today: string;
};

export type Create_GuestbookEntry_WC_MLS_XAction = Omit<GuestbookEntry, 'id'> & { villaid: string };

export type Get_DiscountCode_WC_MLS_XAction_Response = {
  codes: DiscountCode[];
};

export type DiscountCode = {
  id: string;
  code: string;
  createdby: VillaAdminUser;
  discounttype: DiscountType;
  value: string;
  status: DiscountCodeStatus;
  timestamps: DiscountCodeTimestamps;
  usagetype: DiscountCodeUsageType;
};

export type DiscountCodeTimestamps = {
  creationdate: number;
  expirationdate?: number | null; // optional expiration
}

export type DiscountType = "PERCENTAGE" | "FIXED_AMOUNT";

export type CampaignText = {
  name?: string | null;
  description?: string | null;
};

type CampaignContent = CampaignText & {
  translations?: Record<string, CampaignText>;
  coverimageid?: string | null;
};

export type SpecialDiscount = CampaignContent & {
  id: string;
  coverimageurl?: string | null;
  startperiod: string;
  endperiod: string;
  discounttype: DiscountType;
  value: string;
  active: boolean;
};

export type Save_SpecialDiscount_WC_MLS_XAction = CampaignContent & {
  villaid: string;
  startperiod: string;
  endperiod: string;
  type: DiscountType;
  value: string;
  active: boolean;
};

export type DiscountCodeStatus = "ACTIVE" | "INACTIVE" | "EXPIRED";

export type DiscountCodeUsageType = "SINGLE_USE" | "MULTI_USE";

export type Create_DiscountCode_WC_MLS_XAction = {
  villaid: string;
  type: DiscountType;
  value: string;
  usagetype: DiscountCodeUsageType;
  expirationdate?: number | null; // timestamp, optional
}

export type Create_DiscountCode_WC_MLS_XAction_Response = {
  id: string;
};

export type Update_DiscountCodeStatus_WC_MLS_XAction = {
  status: DiscountCodeStatus;
}

export type Update_DiscountCodeStatus_WC_MLS_XAction_Response = {
  id: string;
}

export type Create_ServiceableItem_WC_MLS_XAction = {

  villaid: string;
  name: string;
  description: string;
  iconlink: string;
  unit: string;
  price: Price;
  minimum: number;
  maximum: number;
}

export type Create_ServicableItem_WC_MLS_XAction_Response = {
  id: string;
}

export type Update_ServicableItem_WC_MLS_XAction = {
  name: string;
  description: string;
  iconlink: string;
  unit: string;
  price: Price;
  minimum: number;
  maximum: number;
}

export type Update_ServicableItem_WC_MLS_XAction_Response = {
  id: string;
}

export type Update_ServicableItemStatus_WC_MLS_XAction = {
  status: ServicableItemStatus;
}

export type Update_ServicableItemStatus_WC_MLS_XAction_Response = {
  id: string;
}

export type SimpleVillaFacilityItemView = {
  name: string;
  icon: string;
}

export type Get_VillaFacilityItems_WC_MLS_XAction_Response = {
  [key: string]: SimpleVillaFacilityItemView[];
};

export type Get_VillaFacilities_WC_MLS_XAction_Response = {
  [key: string]: VillaFacilityCategoryMapView;
}

export type VillaFacilityCategoryMapView = {
  id: string;
  priority: number;
  facilities: VillaFacilitySimpleView[];
}

export type VillaFacilitySimpleView = {
  id: string;
  name: string;
  description: string;
  priority: number;
}

export type Create_VillaFacilityItem_WC_MLS_XAction = {
  villafacilityids: string[];
}

export type Create_VillaFacilityItem_WC_MLS_XAction_Response = {
  id: string;
}

export type VillaNearbyService = {
  id: string;
  type: VillaNearbyServiceType;
  name: string;
  distance: string;
  location: LatLng;
}

export type LatLng = {
  latitude: number;
  longitude: number;
}

export type VillaNearbyServiceType =
  "RESTAURANT" |
  "HOSPITAL" |
  "SHOPPING_MALL" |
  "PARK" |
  "BEACH" |
  "AIRPORT" |
  "TRAIN_STATION" |
  "BUS_STOP";

export type Create_VillaNearbyService_WC_MLS_XAction = {
  villaid: string;
  type: VillaNearbyServiceType;
  name: string;
  distance: string;
  location: LatLng;
}

export type Create_VillaNearbyService_WC_MLS_XAction_Response = {
  id: string;
}

export type PropertyGallery = {
  id: string;
  name: string;
  description: string;
  images: PropertyImage[];
  timestamps: PropertyGalleryTimestamps;
};

export type PropertyGalleryTimestamps = {
  creationdate: number;
  lastupdate: number;
}

export type PropertyImage = {
  order?: number | null;
  id: string;
  name: string;
  description: string;
  file: AppFile;
  previewfile: AppFile;
  resizedlargefile: AppFile;
};

export type Create_PropertyGallery_WC_MLS_XAction = {
  name: string;
  description: string;
};

export type Create_PropertyGallery_WC_MLS_XAction_Response = {
  id: string;
};

export type Get_VillaPropertyGalleries_WC_MLS_XAction_Response = {
  galleries: PropertyGallery[];
};

export type Upload_PropertyGallery_Images_Response = {
  id: string;
}

// Upload job tracking types
export type UploadJobStatus = 'pending' | 'uploading' | 'completed' | 'failed';

// Upload progress stages from backend SSE
export type UploadProgressStage =
  | 'started'
  | 'validating'
  | 'preparing'
  | 'uploading-original'
  | 'uploading-preview'
  | 'uploading-resized'
  | 'creating-records'
  | 'finalizing'
  | 'complete'
  | 'error';

export type UploadProgressEvent = {
  stage: UploadProgressStage;
  timestamp: number; // timestamp of the event 
  message?: string;
  percentage?: number;
  error?: string;
};

export type UploadJob = {
  id: string;
  uploadId?: string; // Backend upload ID for SSE tracking
  file: File;
  description: string;
  status: UploadJobStatus;
  progress: number;
  stage?: UploadProgressStage;
  stageMessage?: string;
  error?: string;
  result?: Upload_PropertyGallery_Images_Response;
};

export type UploadProgress = {
  jobs: UploadJob[];
  totalJobs: number;
  completedJobs: number;
  failedJobs: number;
  isAllCompleted: boolean;
};

export type Update_PropertyGalleryImageOrders_WC_MLS_XAction = {
  idordermap: Record<string, number>;
};

export type Update_PropertyGalleryOrders_WC_MLS_XAction = {
  idordermap: { [id: string]: number };
};

export type Update_PropertyGalleryOrders_WC_MLS_XAction_Response = {
  id: string;
}

export type VillaRatePlan = {
  id: string;
  villa: Villa;
  timestamps: VillaRatePlanTimestamps;
  name: string;
  startperiod: string; // YYYYMMDD format
  endperiod: string; // YYYYMMDD format
  conditiontype: VillaRatePlanConditionType;
  conditionoperator: VillaRatePlanConditionOperator;
  conditionvalue: string;
  applicationtype: VillaRatePlanApplicationType;
  applicationvalue: string;
  applicationvaluetype: VillaRatePlanApplicationValueType;
}

export type VillaRatePlanConditionType = "NUMBEROFGUESTS" | "NUMBEROFNIGHTS";

export type VillaRatePlanConditionOperator = "EQUALS" | "GREATER_THAN" | "LESS_THAN";

export type VillaRatePlanApplicationValueType = "PERCENTAGE" | "AMOUNT";

export type VillaRatePlanApplicationType = "PERGUEST" | "PERDAY" | "PERGUESTPERDAY";

export type VillaRatePlanTimestamps = {
  creationdate: number;
  lastupdate: number;
}

export type Create_VillaRatePlan_WC_MLS_XAction = {
  name: string;
  startperiod: string;
  endperiod: string;
  conditiontype: VillaRatePlanConditionType;
  conditionoperator: VillaRatePlanConditionOperator;
  conditionvalue: string;
  applicationtype: VillaRatePlanApplicationType;
  applicationvalue: string;
  applicationvaluetype: VillaRatePlanApplicationValueType;
}

export type Create_VillaRatePlan_WC_MLS_XAction_Response = {
  id: string;
}

export type ParityRate = {
  id: string;
  fromCurrency: string;
  toCurrency: string;
  rate: string;
  lastupdate: number;
}

export type Get_ParityRates_WC_MLS_XAction_Response = {
  rates: Record<string, string>;
}

export type Create_ParityRate_WC_MLS_XAction = {
  fromcurrency: string;
  tocurrency: string;
  rate: string;
}

export type Create_ParityRate_WC_MLS_XAction_Response = {
  id: string;
}

export type Create_VillaBookingManual_WC_MLS_XAction = {

  villaid: string;
  inquiroremail: string;
  inquirorname: string;
  inquirorlastname: string;
  inquirorlocale: string;
  inquirorcurrency: string;
  startdate: string;
  enddate: string;
  numberofguests: number;
  numberofchildren: number;
  origin?: string;
  totalamount: string;
  totalamountcurrency: string;
  additionalservices: Create_VillaBookingAdditionalService_WC_MLS_XAction[];
}

export type Create_VillaBookingAdditionalService_WC_MLS_XAction = {
  servicableitemid: string;
  quantity: number;
}

export type Create_VillaBookingManual_WC_MLS_XAction_Response = {
  id: string;
}

export type Reset_VillaAdminUserPassword_WC_MLS_XAction = {
  email: string;
}

export type Reset_VillaAdminUserPassword_WC_MLS_XAction_Response = {
  id: string;
}

export type Update_VillaAdminUserPersonalInfo_WC_MLS_XAction = {
  firstname: string;
  middlename: string;
  lastname: string;
  email: string;
  phonenumber: string;
}

export type Update_VillaAdminUserPersonalInfo_WC_MLS_XAction_Response = {
  id: string;
}

export type EkinoksImage = {
  id: string;
  name: string;
  description: string;
  alt: string;
  lg: AppFile;
  md: AppFile;
  sm: AppFile;
};

export type PropertyRentableGalleryImage = {
  id: string;
  image: EkinoksImage;
  order: number;
};

export type Update_PropertyRentableGalleryImageOrders_WC_API_XAction = {
  idordermap: { [id: string]: number };
};

export type PropertyRentableGallery = {
  id: string;
  name: string;
  description: string;
  images: PropertyRentableGalleryImage[];
};

export type PropertyRentableFeature = {
  id: string;
  name: string;
  description: string;
  value: string;
  icon: string;
};

export type PropertyRentable = {
  id: string;
  name: string;
  description: string;
  order: number | null;
  capacity: number | null;
  gallery?: PropertyRentableGallery;
  features: PropertyRentableFeature[];
};

export type Create_PropertyRentable_WC_API_XAction = {
  name: string;
  description: string;
  order: number;
  capacity: number;
};

export type Create_PropertyRentable_WC_API_XAction_Response = {
  id: string;
};

export type Update_PropertyRentable_WC_API_XAction = {
  name: string;
  description: string;
  order: number;
  capacity: number;
};

export type Update_PropertyRentable_WC_API_XAction_Response = {
  id: string;
};

export type Update_PropertyRentableOrders_WC_API_XAction = {
  idordermap: { [id: string]: number };
};

export type Update_PropertyRentableOrders_WC_API_XAction_Response = {
  id: string;
};
export type ChatConversation = {
  id: string;
  email: string | null;
  lastmessage: string;
  lastmessagedate: number;
  fromguest: boolean;
  unread: number;
};

export type ChatMessage = {
  id: string;
  text: string;
  creationdate: number;
  fromguest: boolean;
};
