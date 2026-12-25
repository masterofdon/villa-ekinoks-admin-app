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
  villa: Pick<Villa, 'id' | 'publicinfo' | 'privateinfo'>;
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
  minimumnights?: number;
  minimumnightsbydate?: Record<string, number> | null;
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

export type HoldReview = {
  bookingid: string;
  bookingcode: string;
  startdate: string;
  enddate: string;
  status: VillaBookingStatus;
  observedat: number;
  score: number;
  points: {
    networkpoints: number;
    browserpoints: number;
    expiredpoints: number;
    overlappoints: number;
    nightpoints: number;
    paidpoints: number;
  };
  networkaccounts: number;
  browseraccounts: number;
  expiredholds: number;
  overlap: boolean;
  linkednights: number;
  returningguest: boolean;
};

export type HoldReport = { persistentKey: boolean; items: HoldReview[] };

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
  status?: VillaBookingStatus;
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

export type ReviewTopic = 'space' | 'rooms' | 'location';
export type ReviewVersion = {
  title?: string | null;
  review?: string | null;
  excerpts: Partial<Record<ReviewTopic, string>>;
};
export type GuestbookContent = {
  revision: string | null;
  language: string;
  versions: Record<string, ReviewVersion>;
};
export type GuestbookEntry = {
  content?: GuestbookContent | null;
  id: string;
  name: string;
  countrycode?: string | null;
  title: string;
  review: string;
  rating: number;
  publishdate: string;
};

export type Get_GuestbookEntries_WC_MLS_XAction_Response = {
  activeExcerpts?: Record<string, Partial<Record<ReviewTopic, string>>>;
  entries: GuestbookEntry[];
  today: string;
};

export type Create_GuestbookEntry_WC_MLS_XAction = Omit<GuestbookEntry, 'id' | 'content'> & { villaid: string };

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

export type ChannelBlock = {
  arrival: string;
  departure: string;
  reviewed: boolean;
  bookingId?: string;
};

export type ChannelFeed = {
  id: string;
  channel: string;
  refreshed: string;
  failed: boolean;
  blocks: Record<string, ChannelBlock>;
};

export type ChannelBookingSource = {
  feedid: string;
  blockkey: string;
  channel: string;
  arrival: string;
  departure: string;
};

export type Create_VillaBookingManual_WC_MLS_XAction = {
  feedid?: string;
  blockkey?: string;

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
  descriptionTranslations?: Record<string, string>;
  description: string;
  order: number | null;
  capacity: number | null;
  gallery?: PropertyRentableGallery;
  features: PropertyRentableFeature[];
};

export type Create_PropertyRentable_WC_API_XAction = {
  name: string;
  descriptionTranslations?: Record<string, string>;
  description: string;
  order: number;
  capacity: number;
};

export type Create_PropertyRentable_WC_API_XAction_Response = {
  id: string;
};

export type Update_PropertyRentable_WC_API_XAction = {
  name: string;
  descriptionTranslations?: Record<string, string>;
  description: string;
  order: number;
  capacity: number | null;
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

export type SocialPlatform = 'INSTAGRAM' | 'FACEBOOK';

export type SocialCaptionKey = {
  configured: boolean;
  id: string | null;
  version: number | null;
};

export type SocialMediaUsage = {
  postid: string;
  sentat: number;
  type: SocialPostType;
  imageids: string[];
  instagram: boolean;
  facebook: boolean;
};

export type CaptionRequest = {
  imageids?: string[];
  mode: 'WRITE' | 'REWRITE' | 'TRANSLATE';
  brief: string;
  language: string;
  tone: 'Warm' | 'Elegant' | 'Playful' | 'Informative' | 'Romantic';
  length: 'Short' | 'Medium' | 'Long';
  format: 'Photo' | 'Carousel' | 'Video' | 'Reel' | 'Text';
  instagram: boolean;
  facebook: boolean;
  hashtags: boolean;
  emojis: boolean;
};

export type PlanFormat = SocialPostType | 'CAROUSEL';

export type InboxSource = { platform: SocialPlatform; postid?: string; after?: string };
export type InboxPost = {
  platform: SocialPlatform; postid: string; type: SocialPostType; publishedat: number; direct: boolean;
};
export type InquiryStage = 'NEW' | 'CONTACTED' | 'QUOTED' | 'BOOKED' | 'LOST';
export type FollowupAction = 'SNOOZE' | 'COMPLETE';
export type InquiryReservation = { id: string; bookingcode: string; guest: string; startdate: string; enddate: string };
export type OutcomeCounts = { inquiries: number; quoted: number; bookings: number };
export type SocialPostOutcome = OutcomeCounts & { postid: string; platform: SocialPlatform; campaignid?: string | null };
export type InquiryChannel = { platform: SocialPlatform; inquiries: number; quoted: number; reservations: number };
export type InquirySourcePost = {
  id: string; type: SocialPostType; publishedat: number; caption?: string | null; thumbnail?: string | null; campaignid?: string | null;
};
export type InquirySourcePage = { posts: InquirySourcePost[]; after?: string | null; issue?: SocialInsightIssue | null };
export type GuestInquiry = {
  manualpostid?: string | null;
  bookingid?: string | null;
  followupat?: number | null;
  threadkey: string;
  version: number;
  platform: SocialPlatform;
  postid?: string | null;
  guest: string;
  stage: InquiryStage;
  notes?: string | null;
  startdate?: string | null;
  enddate?: string | null;
  bookingcode?: string | null;
  createdat: number;
  updatedat: number;
};
export type SaveInquiry = Omit<GuestInquiry, 'manualpostid' | 'followupat' | 'version' | 'createdat' | 'updatedat'> & {
  version?: number; after?: string; revision?: string; sourcechange?: { postid: string | null };
};
export type InboxThread = {
  threadkey?: string | null;
  revision: string;
  lines: { author: string; text: string; sentat: number; own: boolean }[];
  status: 'OPEN' | 'ANSWERED' | 'UNCONFIRMED' | 'VIEW_ONLY' | 'EXPIRED';
  expiresat?: number | null;
};
export type InboxPage = { threads: InboxThread[]; after?: string | null };
export type InboxQuote = { stay: SocialStay; url: string };
export type InboxRequest = InboxSource & { revision: string; stay?: SocialStay };
export type InboxReply = InboxRequest & { message: string; approved: true };

export type RecommendationGoal = 'REACH' | 'ENGAGEMENT' | 'BOOKINGS';

export type SocialRecommendationRequest = {
  from: number;
  until: number;
  goal: RecommendationGoal;
  platform?: SocialPlatform;
  format?: PlanFormat;
  campaignid?: string;
};

export type PerformanceEvidence = {
  platform: SocialPlatform;
  format: PlanFormat;
  posts: number;
  score: number;
  reach?: number;
  interactions?: number;
  visits?: number;
  searches?: number;
  inquiries?: number;
  checkouts?: number;
  converted?: number;
  bookings?: number;
};

export type SocialRecommendations = {
  generatedat: number;
  evidence: PerformanceEvidence[];
  ideas: { source: number; title: string; rationale: string; experiment: string; brief: string }[];
};

export type PlannerSuggestion = Pick<PerformanceEvidence, 'platform' | 'format'> & { title: string; brief: string };

export type SocialPlanRequest = Pick<CaptionRequest, 'brief' | 'language' | 'tone' | 'hashtags' | 'instagram' | 'facebook' | 'imageids'> & {
  campaignid: string | null;
  stay?: SocialStay | null;
  startdate: string;
  time: string;
  period: 'WEEK' | 'MONTH';
  count: number;
  formats: PlanFormat[];
};

export type SocialPlanIdea = {
  publishlocal: string;
  format: PlanFormat;
  title: string;
  direction: string;
  caption: string;
  imageids: string[];
};

export type SaveSocialPlan = {
  stay?: SocialStay | null;
  campaignid: string | null;
  instagramid: string | null;
  facebookid: string | null;
  ideas: SocialPlanIdea[];
};

export type SocialPostingSample = {
  direct?: boolean;
  campaignid?: string | null;
  platform: SocialPlatform;
  sentat: number;
  type: SocialPostType;
  carousel: boolean;
  reach: number;
  reactions: number;
  comments: number;
};

export type SocialInsightIssue = 'ACCOUNT' | 'KEY' | 'TOKEN' | 'PERMISSION' | 'RATE_LIMIT' | 'UNAVAILABLE' | 'PARTIAL';

export type DirectSocialPost = {
  id: string;
  type: Exclude<SocialPostType, 'STORY'>;
  carousel: boolean;
  caption: string;
  imageurl: string | null;
  permalink: string | null;
  publishedat: number;
  metrics: SocialInsights;
};

export type DirectSocialPosts = {
  posts: DirectSocialPost[];
  after?: string | null;
  issue?: SocialInsightIssue | null;
};

export type SocialInsights = {
  checkedat: number;
  views: number | null;
  reach: number | null;
  reactions: number | null;
  comments: number | null;
  shares: number | null;
  saves: number | null;
  issue: SocialInsightIssue | null;
};

export type SocialHealthStatus = 'CONNECTED' | 'UNREADABLE' | 'INVALID' | 'EXPIRED' | 'MISMATCH'
  | 'DENIED' | 'MISSING_PERMISSIONS' | 'LIMITED' | 'UNAVAILABLE';
export type SocialHealthAccount = {
  id: string;
  version: number;
  platform: SocialPlatform;
  checkedat: number | null;
  reading: { status: SocialHealthStatus; expiresat: number | null; permissionschecked: boolean; missing: string[] } | null;
};
export type SocialAlert = {
  id: string;
  platform: SocialPlatform;
  reason: Exclude<SocialHealthStatus, 'CONNECTED'> | 'EXPIRING' | 'STALE' | 'FAILED' | 'UNKNOWN' | 'ACCOUNT_CHANGED' | 'SCHEDULE_EXPIRY' | 'SCHEDULE_ACCESS' | 'SCHEDULE_STAY' | 'STORY_READY';
  time: number;
  postid: string | null;
  type: SocialPostType | null;
  read: boolean;
};
export type InquiryFollowup = Pick<GuestInquiry, 'threadkey' | 'guest' | 'stage' | 'platform'> & {
  id: string; time: number; read: boolean;
};
export type SocialHealth = { accounts: SocialHealthAccount[]; alerts: SocialAlert[]; followups?: InquiryFollowup[] };

export type SocialAccount = {
  id: string;
  version: number;
  platform: SocialPlatform;
  accountid: string;
};

export type SaveSocialAccount = {
  id?: string;
  version?: number;
  platform: SocialPlatform;
  accountid: string;
  accesstoken?: string;
};

export type SocialTextType = 'CAPTION' | 'HASHTAGS';

export type SocialTextTemplate = {
  id: string;
  version: number;
  updatedat: number;
  type: SocialTextType;
  title: string;
  language: string | null;
  content: string;
};

export type SaveSocialTextTemplate = Omit<SocialTextTemplate, 'id' | 'version' | 'updatedat'> &
  ({ id: string; version: number } | { id?: never; version?: never });

export type StudioKit = {
  logo: string | null;
  footer: string;
  font: 'sans' | 'serif' | 'mono';
  accent: string;
  foreground: string;
  background: string;
  opacity: number;
  showlogo: boolean;
  showfooter: boolean;
};
export type StudioBrand = { version: number; kit: StudioKit };
export type StudioSlide = {
  imageid: string | null;
  seconds: number;
  overlay: { text: string; position: 'top' | 'middle' | 'bottom'; theme: 'dark' | 'light' | 'olive' | 'brand' };
};
export type StudioTimeline = {
  settings: { motion: 'still' | 'zoom' | 'pan'; crossfade: boolean; logo: boolean; website: boolean; fit: boolean };
  slides: StudioSlide[];
  music: { id: string; start: number; end: number; volume: number } | null;
};
export type StudioDesign = {
  id: string;
  version: number;
  updatedat: number;
  type: 'STORY' | 'REEL';
  template: boolean;
  name: string;
  timeline: StudioTimeline;
};
export type SaveStudioDesign = Omit<StudioDesign, 'id' | 'version' | 'updatedat'> & { id?: string; version?: number };
export type SocialStudio = { designs: StudioDesign[]; brand: StudioBrand | null };

export type SocialMusicTrack = {
  id: string;
  title: string;
  mimetype: string;
  size: number;
  createdat: number;
};

export type SocialPostType = 'TEXT' | 'PHOTO' | 'VIDEO' | 'REEL' | 'STORY';
export type InstagramFraming = 'FIT' | 'CROP';
export type SocialPostStatus = 'SENDING' | 'PROCESSING' | 'PUBLISHED' | 'FAILED' | 'UNKNOWN';

export type SocialCampaign = {
  id: string;
  version: number;
  name: string;
  goal: string | null;
  startdate: string | null;
  enddate: string | null;
  archived: boolean;
  drafts: number;
  scheduled: number;
  published: number;
};

export type SaveSocialCampaign = Pick<SocialCampaign, 'name' | 'goal' | 'startdate' | 'enddate' | 'archived'> & {
  id?: string;
  version?: number;
};

export type SocialStay = {
  startdate: string;
  enddate: string;
  amount: string;
  currency: string;
  staycampaignid: string | null;
};

export type SocialStays = {
  options: { stay: SocialStay; name: string | null; nights: number; gap: boolean; lastminute: boolean }[];
};

export type SocialConversion = {
  postid: string;
  platform: SocialPlatform;
  campaignid: string | null;
  sentat: number;
  type: SocialPostType;
  carousel: boolean;
  caption: string;
  visits: number;
  searches: number;
  inquiries: number;
  checkouts: number;
  converted: number;
  bookings: number;
  revenue: Record<string, string>;
};

export type SocialCaptions = {
  instagramassisted?: boolean | null;
  stay?: SocialStay | null;
  instagramtracking?: boolean | null;
  facebooktracking?: boolean | null;
  facebooklinkpreview?: boolean | null;
  instagramlink?: string | null;
  facebooklink?: string | null;
  caption: string;
  instagramcaption?: string | null;
  facebookcaption?: string | null;
};

export type SocialDraftFields = SocialCaptions & {
  campaignid?: string | null;
  type: SocialPostType;
  imageids: string[];
  instagramframing: InstagramFraming | null;
  instagramid: string | null;
  facebookid: string | null;
  publishlocal: string | null;
};

export type SocialPostChange = {
  sourceid: string;
  sourceversion: number;
  originaltime: number;
  platform: SocialPlatform | null;
  unconfirmed: boolean;
};

export type SavedSocialDraft = SocialDraftFields & {
  plannote?: string | null;
  postchange?: SocialPostChange | null;
  videothumbnail?: string | null;
  id: string;
  version: number;
  updatedat: number;
  videoname: string | null;
};

export type SaveSocialDraft = SocialDraftFields & {
  id?: string;
  version?: number;
  video?: File;
  keepvideo: boolean;
};

export type SocialPostDraft = SocialCaptions & {
  postchange?: SocialPostChange | null;
  campaignid?: string | null;
  type: SocialPostType;
  scheduledat?: number;
  imageid?: string;
  imageids?: string[];
  sourceimageids?: string[];
  instagramframing?: InstagramFraming;
  video?: File;
  instagram: boolean;
  facebook: boolean;
};

export type SocialPostPhoto = {
  imageid: string;
  imageurl: string;
  instagramimageurl: string | null;
};

export type SocialPost = SocialCaptions & {
  postchange?: SocialPostChange | null;
  replacedby?: string | null;
  facebookresolution?: string | null;
  instagramresolution?: string | null;
  campaignid?: string | null;
  videothumbnail?: string | null;
  id: string;
  type: SocialPostType;
  imageurl: string | null;
  photos?: SocialPostPhoto[] | null;
  instagramframing?: InstagramFraming | null;
  instagramimageurl?: string | null;
  approvedat: number | null;
  scheduledat?: number | null;
  startedat?: number | null;
  cancelledat?: number | null;
  scheduleerror?: string | null;
  version?: number;
  instagramid: string | null;
  instagramstatus: SocialPostStatus | null;
  instagramref: string | null;
  facebookid: string | null;
  facebookstatus: SocialPostStatus | null;
  facebookref: string | null;
};

export type SocialPosts = {
  owner: boolean;
  instagramid: string | null;
  facebookid: string | null;
  posts: SocialPost[];
  scheduled?: ScheduledPost[];
};

export type ScheduledPost = SocialPost & { scheduledat: number; version: number };

export type DuplicateSocialSource = { id: string; version: number } & (
  | { source: 'POST' | 'DRAFT' | 'EDIT' }
  | { source: 'RETRY'; platform: SocialPlatform }
);

export type ScheduleChange = {
  id: string;
  version: number;
} & ({ action: 'cancel' } | { action: 'reschedule'; scheduledat: number });
