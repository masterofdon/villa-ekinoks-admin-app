import { withActiveVilla } from '@/lib/villa-workspace';
import type { ChannelFeed } from "@/types";
import api, { publicApi } from '@/lib/api';
import { isAxiosError } from 'axios';
import { videoThumbnail } from './social-video-thumbnail';
import type {
  SocialAccount,
  SocialHealth,
  SocialCaptionKey,
  CaptionRequest,
  SocialPlanRequest,
  SocialRecommendationRequest,
  InquirySourcePage, InquirySourcePost, SocialPostOutcome, InquiryChannel, InquiryReservation, FollowupAction, GuestInquiry, SaveInquiry, InboxPost, InboxSource, InboxPage, InboxRequest, InboxQuote, InboxReply,
  SocialRecommendations,
  SocialPlanIdea,
  SaveSocialPlan,
  SaveSocialAccount,
  SocialPost,
  SocialConversion,
  SocialStays,
  SocialPosts,
  SocialPlatform,
  DirectSocialPosts,
  SocialInsights,
  SocialPostingSample,
  SocialMediaUsage,
  SocialCampaign,
  SaveSocialCampaign,
  SocialPostDraft,
  SaveSocialDraft,
  SavedSocialDraft,
  DuplicateSocialSource,
  ScheduleChange,
  SocialMusicTrack,
  SocialStudio,
  StudioDesign,
  SaveStudioDesign,
  StudioKit,
  StudioBrand,
  SocialTextTemplate,
  SaveSocialTextTemplate,
  ChatConversation,
  ChatMessage,
  AppUserLogin_WC_MLS_XAction,
  AppUserLogin_WC_MLS_XAction_Response,
  Verify_LoginVerification_XAction,
  TokenizedUser,
  AppUser,
  VillaAdminUser,
  VillaAdminAction,
  VillaAdminSummary,
  SetFirstPassword,
  GenericApiResponse,
  Reset_VillaAdminUserPassword_WC_MLS_XAction,
  Reset_VillaAdminUserPassword_WC_MLS_XAction_Response,
  Update_VillaAdminUserPersonalInfo_WC_MLS_XAction,
  Update_VillaAdminUserPersonalInfo_WC_MLS_XAction_Response,
  Villa,
  CreateVillaRequest,
  UpdateVillaRequest,
  DashboardStats,
  Page,
  VillaPricingWithVillaBooking,
  Get_VillaStats_WC_MLS_XAction_Response,
  HoldReport,
  VillaBookingSummaryView,
  VillaBookingsFilter,
  GuestbookContent,
  GuestbookEntry,
  Create_GuestbookEntry_WC_MLS_XAction,
  Get_GuestbookEntries_WC_MLS_XAction_Response,
  SpecialDiscount,
  Save_SpecialDiscount_WC_MLS_XAction,
  Get_DiscountCode_WC_MLS_XAction_Response,
  Create_DiscountCode_WC_MLS_XAction,
  Create_DiscountCode_WC_MLS_XAction_Response,
  Update_DiscountCodeStatus_WC_MLS_XAction,
  Update_DiscountCodeStatus_WC_MLS_XAction_Response,
  ServicableItem,
  Create_ServiceableItem_WC_MLS_XAction,
  Create_ServicableItem_WC_MLS_XAction_Response,
  Update_ServicableItem_WC_MLS_XAction,
  Update_ServicableItem_WC_MLS_XAction_Response,
  Update_ServicableItemStatus_WC_MLS_XAction,
  Update_ServicableItemStatus_WC_MLS_XAction_Response,
  Get_VillaFacilityItems_WC_MLS_XAction_Response,
  Get_VillaFacilities_WC_MLS_XAction_Response,
  Create_VillaFacilityItem_WC_MLS_XAction,
  Create_VillaFacilityItem_WC_MLS_XAction_Response,
  VillaNearbyService,
  Create_VillaNearbyService_WC_MLS_XAction,
  Create_VillaNearbyService_WC_MLS_XAction_Response,
  Get_VillaPropertyGalleries_WC_MLS_XAction_Response,
  Create_PropertyGallery_WC_MLS_XAction,
  Create_PropertyGallery_WC_MLS_XAction_Response,
  Upload_PropertyGallery_Images_Response,
  Update_PropertyGalleryImageOrders_WC_MLS_XAction,
  Update_PropertyGalleryOrders_WC_MLS_XAction,
  Update_PropertyGalleryOrders_WC_MLS_XAction_Response,
  VillaRatePlan,
  Create_VillaRatePlan_WC_MLS_XAction,
  Create_VillaRatePlan_WC_MLS_XAction_Response,
  Get_ParityRates_WC_MLS_XAction_Response,
  Create_ParityRate_WC_MLS_XAction,
  Create_ParityRate_WC_MLS_XAction_Response,
  Create_VillaBookingManual_WC_MLS_XAction,
  Create_VillaBookingManual_WC_MLS_XAction_Response,
  PropertyRentable,
  Create_PropertyRentable_WC_API_XAction,
  Create_PropertyRentable_WC_API_XAction_Response,
  Update_PropertyRentable_WC_API_XAction,
  Update_PropertyRentable_WC_API_XAction_Response,
  Update_PropertyRentableOrders_WC_API_XAction,
  Update_PropertyRentableOrders_WC_API_XAction_Response,
  Update_PropertyRentableGalleryImageOrders_WC_API_XAction,
} from '@/types';
import { imageCacheService } from './image-cache';
import { clearSession, storeSession } from './auth-session';

export const villaAdminsApi = {
  list: async (villaid: string) => {
    const response = await api.get<GenericApiResponse<VillaAdminSummary[]>>('/villa-admin-users', {
      params: { villaid },
    });
    return response.data.object;
  },

  invite: async (villaid: string, email: string) => {
    const response = await api.post<GenericApiResponse<VillaAdminSummary>>(
      '/villa-admin-users', { email }, { params: { villaid } }
    );
    return response.data.object;
  },

  resend: async (villaid: string, id: string) => {
    const response = await api.post<GenericApiResponse<VillaAdminSummary>>(
      `/villa-admin-users/${id}/resend-invitation`, null, { params: { villaid } }
    );
    return response.data.object;
  },

  manage: async (villaid: string, id: string, action: VillaAdminAction) => {
    await api.post<GenericApiResponse<VillaAdminSummary | null>>(
      `/villa-admin-users/${id}/${action}`, null, { params: { villaid } }
    );
  },

  setFirstPassword: async (data: SetFirstPassword) => {
    const response = await publicApi.post<GenericApiResponse<{ id: string }>>(
      '/user-registrations/villa-admin-users/set-password-first-time', data
    );
    return response.data.object;
  },
};

export const authApi = {
  // Step 1: Initial login request
  login: async (credentials: AppUserLogin_WC_MLS_XAction): Promise<AppUserLogin_WC_MLS_XAction_Response> => {
    const response = await api.post<GenericApiResponse<AppUserLogin_WC_MLS_XAction_Response>>('/oauth/login', credentials);
    return response.data.object;
  },

  // Step 2: Verify login with code
  verifyLogin: async (verification: Verify_LoginVerification_XAction): Promise<TokenizedUser> => {
    const response = await api.post<GenericApiResponse<TokenizedUser>>('/verification-pair-controller/login-verifications', verification);
    
    // Store tokens, expirations and user data in localStorage (only on client side)
    const tokenizedUser = response.data.object;
    storeSession(tokenizedUser);
    
    return tokenizedUser;
  },

  logout: async (): Promise<void> => {
    clearSession();
    // You can add a logout API call here if needed
  },

  // Check if user is authenticated
  isAuthenticated: (): boolean => {
    if (typeof window === 'undefined') {
      // Server-side rendering, assume not authenticated
      return false;
    }
    return !!localStorage.getItem('accesstoken');
  },

  // Get current access token
  getAccessToken: (): string | null => {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem('accesstoken');
  },

  // Get current refresh token
  getRefreshToken: (): string | null => {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem('refreshtoken');
  },

  // Get current user data
  getCurrentUser: (): AppUser | null => {
    if (typeof window === 'undefined') return null;
    const userStr = localStorage.getItem('user');
    if (!userStr) return null;
    
    try {
      return withActiveVilla(JSON.parse(userStr) as VillaAdminUser);
    } catch (error) {
      console.error('Failed to parse user data from localStorage:', error);
      localStorage.removeItem('user'); // Remove corrupted data
      return null;
    }
  },

  // Get current villa admin user (includes villa data)
  getCurrentVillaAdminUser: (): VillaAdminUser | null => {
    if (typeof window === 'undefined') return null;
    const userStr = localStorage.getItem('user');
    if (!userStr) return null;
    
    try {
      const user = withActiveVilla(JSON.parse(userStr) as VillaAdminUser);
      // Check if user has villa data
      if (!user.villa || !user.villa.id) {
        return null;
      }
      return user;
    } catch (error) {
      console.error('Failed to parse villa admin user data from localStorage:', error);
      localStorage.removeItem('user'); // Remove corrupted data
      return null;
    }
  },

  resetPassword: async (data: Reset_VillaAdminUserPassword_WC_MLS_XAction): Promise<Reset_VillaAdminUserPassword_WC_MLS_XAction_Response> => {
    const response = await api.post<GenericApiResponse<Reset_VillaAdminUserPassword_WC_MLS_XAction_Response>>('/villa-admin-users/reset-password', data);
    return response.data.object;
  },

  updatePersonalInfo: async (
    userId: string,
    data: Update_VillaAdminUserPersonalInfo_WC_MLS_XAction
  ): Promise<Update_VillaAdminUserPersonalInfo_WC_MLS_XAction_Response> => {
    const response = await api.put<GenericApiResponse<Update_VillaAdminUserPersonalInfo_WC_MLS_XAction_Response>>(
      `/villa-admin-users/${userId}/personal-info`,
      data
    );
    // Update localStorage with the new personal info
    if (typeof window !== 'undefined') {
      const userStr = localStorage.getItem('user');
      if (userStr) {
        const user = JSON.parse(userStr) as AppUser;
        user.personalinfo = { ...user.personalinfo, ...data };
        localStorage.setItem('user', JSON.stringify(user));
      }
    }
    return response.data.object;
  },
};

export const dashboardApi = {
  getStats: async (): Promise<DashboardStats> => {
    const response = await api.get<GenericApiResponse<DashboardStats>>('/dashboard/stats');
    return response.data.object;
  },
};

export const villasApi = {
  getVillas: async (page = 1, limit = 10): Promise<Page<Villa>> => {
    const response = await api.get<GenericApiResponse<Page<Villa>>>('/villas', {
      params: { page, limit },
    });
    return response.data.object;
  },

  getVilla: async (id: string): Promise<Villa> => {
    const response = await api.get<GenericApiResponse<Villa>>(`/villas/${id}`);
    return response.data.object;
  },

  createVilla: async (villa: CreateVillaRequest): Promise<Villa> => {
    const response = await api.post<GenericApiResponse<Villa>>('/villas', villa);
    return response.data.object;
  },

  updateVilla: async (id: string, villa: UpdateVillaRequest): Promise<Villa> => {
    const response = await api.put<GenericApiResponse<Villa>>(`/villas/${id}`, villa);
    return response.data.object;
  },

  deleteVilla: async (id: string): Promise<void> => {
    await api.delete(`/villas/${id}`);
  },

  toggleVillaStatus: async (id: string): Promise<Villa> => {
    const response = await api.patch<GenericApiResponse<Villa>>(`/villas/${id}/toggle-status`);
    return response.data.object;
  },
};

export type MinimumNightsUpdate =
  | { minimumnights: number }
  | ({ startperiod: string; endperiod: string } & ({ minimumnights: number } | { reset: true }));

export const villaPricingApi = {
  updateMinimumNights: async (villaId: string, update: MinimumNightsUpdate) => {
    const response = await api.put<GenericApiResponse<{ minimumnights: number }>>(
      `/villas/${villaId}/pricing-schema/minimum-nights`, update
    );
    return response.data.object;
  },

  getDetailedPricing: async (villaId: string): Promise<VillaPricingWithVillaBooking> => {
    const response = await api.get<GenericApiResponse<VillaPricingWithVillaBooking>>(`/villa-pricing/detailed`, {
      params: { villaid: villaId },
    });
    return response.data.object;
  },

  // Helper function to get pricing for current user's villa
  getCurrentVillaPricing: async (): Promise<VillaPricingWithVillaBooking> => {
    const villaAdminUser = authApi.getCurrentVillaAdminUser();
    if (!villaAdminUser || !villaAdminUser.villa.id) {
      throw new Error('No villa found for current user');
    }
    return villaPricingApi.getDetailedPricing(villaAdminUser.villa.id);
  },
};

export const villaStatsApi = {
  getVillaStats: async (): Promise<Get_VillaStats_WC_MLS_XAction_Response> => {
    const villaAdminUser = authApi.getCurrentVillaAdminUser();
    if (!villaAdminUser || !villaAdminUser.villa.id) {
      throw new Error('No villa found for current user');
    }
    
    const response = await api.get<GenericApiResponse<Get_VillaStats_WC_MLS_XAction_Response>>('/villa-stats', {
      params: { villaid: villaAdminUser.villa.id },
    });
    return response.data.object;
  },
};

export const villaBookingsApi = {
  getHoldObservations: async (villaid: string): Promise<HoldReport> => {
    const response = await api.get<GenericApiResponse<HoldReport>>('/villa-bookings/hold-observations', {
      params: { villaid },
    });
    return response.data.object;
  },

  getOrigins: async (villaid: string): Promise<string[]> => {
    const response = await api.get<GenericApiResponse<string[]>>('/villa-bookings/origins', {
      params: { villaid },
    });
    return response.data.object;
  },

  getVillaBookings: async (filter: VillaBookingsFilter): Promise<Page<VillaBookingSummaryView>> => {
    const params: Record<string, string | number> = {
      villaid: filter.villaid,
      page: filter.page,
      size: filter.size,
      sort: 'startdate,enddate,id,asc',
    };

    if (filter.startdate) {
      params.startdate = filter.startdate;
    }
    if (filter.enddate) {
      params.enddate = filter.enddate;
    }
    if (filter.query) {
      params.query = filter.query;
    }
    if (filter.status) {
      params.status = filter.status;
    }
    if (filter.origin) {
      params.origin = filter.origin;
      params.originexact = 'true';
    }

    const response = await api.get<GenericApiResponse<Page<VillaBookingSummaryView>>>('/villa-bookings', {
      params,
    });
    return response.data.object;
  },

  // Helper function to get bookings for current user's villa
  getCurrentVillaBookings: async (filter: Omit<VillaBookingsFilter, 'villaid'>): Promise<Page<VillaBookingSummaryView>> => {
    const villaAdminUser = authApi.getCurrentVillaAdminUser();
    if (!villaAdminUser || !villaAdminUser.villa.id) {
      throw new Error('No villa found for current user');
    }
    
    return villaBookingsApi.getVillaBookings({
      ...filter,
      villaid: villaAdminUser.villa.id,
    });
  },

  cancelBooking: async (id: string): Promise<void> => {
    const response = await api.patch<GenericApiResponse<{ id: string }>>(
      `/villa-bookings/${id}/cancel-booking`
    );
    if (response.data.object?.id !== id) {
      throw new Error('Booking cancellation was not confirmed.');
    }
  },

  updateOrigin: async (id: string, origin: string | null): Promise<VillaBookingSummaryView> => {
    const response = await api.patch<GenericApiResponse<VillaBookingSummaryView>>(
      `/villa-bookings/${id}/origin`, { origin }
    );
    return response.data.object;
  },

  createManualBooking: async (bookingData: Create_VillaBookingManual_WC_MLS_XAction): Promise<Create_VillaBookingManual_WC_MLS_XAction_Response> => {
    const response = await api.post<GenericApiResponse<Create_VillaBookingManual_WC_MLS_XAction_Response>>('/villa-bookings/manual-creations', bookingData);
    return response.data.object;
  },

  createCurrentVillaManualBooking: async (
    bookingData: Omit<Create_VillaBookingManual_WC_MLS_XAction, 'villaid'>
  ): Promise<Create_VillaBookingManual_WC_MLS_XAction_Response> => {
    const villaAdminUser = authApi.getCurrentVillaAdminUser();
    if (!villaAdminUser || !villaAdminUser.villa.id) {
      throw new Error('No villa found for current user');
    }
    return villaBookingsApi.createManualBooking({
      ...bookingData,
      villaid: villaAdminUser.villa.id,
    });
  },
};

export const guestbookApi = {
  saveContent: async (villaid: string, id: string, content: GuestbookContent) => {
    const response = await api.put<GenericApiResponse<GuestbookEntry>>(
      `/guestbook-entries/${encodeURIComponent(id)}/content`, { villaid, content },
    );
    return response.data.object;
  },
  list: async (villaid: string) => {
    const response = await api.get<GenericApiResponse<Get_GuestbookEntries_WC_MLS_XAction_Response>>(
      '/guestbook-entries', { params: { villaid } },
    );
    return response.data.object;
  },
  create: async (entry: Create_GuestbookEntry_WC_MLS_XAction) => {
    const response = await api.post<GenericApiResponse<{ id: string }>>('/guestbook-entries', entry);
    return response.data.object;
  },
};

export const specialDiscountsApi = {
  list: async (villaid: string) => {
    const response = await api.get<GenericApiResponse<{ discounts: SpecialDiscount[] }>>(
      '/special-discounts', { params: { villaid } },
    );
    return response.data.object.discounts;
  },

  save: async (request: Save_SpecialDiscount_WC_MLS_XAction, id?: string) => {
    const response = await api.request<GenericApiResponse<{ id: string }>>({
      method: id ? 'PUT' : 'POST',
      url: id ? `/special-discounts/${id}` : '/special-discounts',
      data: request,
    });
    return response.data.object;
  },
};

export const discountCodesApi = {
  // Get discount codes for a villa
  getDiscountCodes: async (villaid: string): Promise<Get_DiscountCode_WC_MLS_XAction_Response> => {
    const response = await api.get<GenericApiResponse<Get_DiscountCode_WC_MLS_XAction_Response>>('/discount-codes', {
      params: { villaid },
    });
    return response.data.object;
  },

  // Helper function to get discount codes for current user's villa
  getCurrentVillaDiscountCodes: async (): Promise<Get_DiscountCode_WC_MLS_XAction_Response> => {
    const villaAdminUser = authApi.getCurrentVillaAdminUser();
    if (!villaAdminUser || !villaAdminUser.villa.id) {
      throw new Error('No villa found for current user');
    }
    
    return discountCodesApi.getDiscountCodes(villaAdminUser.villa.id);
  },

  // Create a new discount code
  createDiscountCode: async (discountCodeData: Create_DiscountCode_WC_MLS_XAction): Promise<Create_DiscountCode_WC_MLS_XAction_Response> => {
    const response = await api.post<GenericApiResponse<Create_DiscountCode_WC_MLS_XAction_Response>>('/discount-codes', discountCodeData);
    return response.data.object;
  },

  // Helper function to create discount code for current user's villa
  createCurrentVillaDiscountCode: async (
    discountCodeData: Omit<Create_DiscountCode_WC_MLS_XAction, 'villaid'>
  ): Promise<Create_DiscountCode_WC_MLS_XAction_Response> => {
    const villaAdminUser = authApi.getCurrentVillaAdminUser();
    if (!villaAdminUser || !villaAdminUser.villa.id) {
      throw new Error('No villa found for current user');
    }
    
    return discountCodesApi.createDiscountCode({
      ...discountCodeData,
      villaid: villaAdminUser.villa.id,
    });
  },

  // Update discount code status
  updateDiscountCodeStatus: async (
    discountCodeId: string, 
    statusData: Update_DiscountCodeStatus_WC_MLS_XAction
  ): Promise<Update_DiscountCodeStatus_WC_MLS_XAction_Response> => {
    const response = await api.put<GenericApiResponse<Update_DiscountCodeStatus_WC_MLS_XAction_Response>>(
      `/discount-codes/${discountCodeId}/status`, 
      statusData
    );
    return response.data.object;
  },
};

// Serviceable Items API
export const servicableItemsApi = {
  // Get serviceable items for a villa
  getServicableItems: async (villaid: string, page = 0, size = 10): Promise<Page<ServicableItem>> => {
    const response = await api.get<GenericApiResponse<Page<ServicableItem>>>('/servicable-items', {
      params: { villaid, page, size }
    });
    return response.data.object;
  },

  // Get serviceable items for current user's villa
  getCurrentVillaServicableItems: async (page = 0, size = 10): Promise<Page<ServicableItem>> => {
    const villaAdminUser = authApi.getCurrentVillaAdminUser();
    if (!villaAdminUser || !villaAdminUser.villa.id) {
      throw new Error('No villa found for current user');
    }
    
    return servicableItemsApi.getServicableItems(villaAdminUser.villa.id, page, size);
  },

  // Create serviceable item
  createServicableItem: async (servicableItemData: Create_ServiceableItem_WC_MLS_XAction): Promise<Create_ServicableItem_WC_MLS_XAction_Response> => {
    const response = await api.post<GenericApiResponse<Create_ServicableItem_WC_MLS_XAction_Response>>('/servicable-items', servicableItemData);
    return response.data.object;
  },

  // Helper function to create serviceable item for current user's villa
  createCurrentVillaServicableItem: async (
    servicableItemData: Omit<Create_ServiceableItem_WC_MLS_XAction, 'villaid'>
  ): Promise<Create_ServicableItem_WC_MLS_XAction_Response> => {
    const villaAdminUser = authApi.getCurrentVillaAdminUser();
    if (!villaAdminUser || !villaAdminUser.villa.id) {
      throw new Error('No villa found for current user');
    }
    
    return servicableItemsApi.createServicableItem({
      ...servicableItemData,
      villaid: villaAdminUser.villa.id,
    });
  },

  // Update serviceable item details
  updateServicableItem: async (
    servicableItemId: string,
    itemData: Update_ServicableItem_WC_MLS_XAction
  ): Promise<Update_ServicableItem_WC_MLS_XAction_Response> => {
    const response = await api.put<GenericApiResponse<Update_ServicableItem_WC_MLS_XAction_Response>>(
      `/servicable-items/${servicableItemId}`,
      itemData
    );
    return response.data.object;
  },

  // Update serviceable item status
  updateServicableItemStatus: async (
    servicableItemId: string, 
    statusData: Update_ServicableItemStatus_WC_MLS_XAction
  ): Promise<Update_ServicableItemStatus_WC_MLS_XAction_Response> => {
    const response = await api.put<GenericApiResponse<Update_ServicableItemStatus_WC_MLS_XAction_Response>>(
      `/servicable-items/${servicableItemId}/status`, 
      statusData
    );
    return response.data.object;
  },

  // Delete serviceable item
  deleteServicableItem: async (servicableItemId: string): Promise<void> => {
    await api.delete(`/servicable-items/${servicableItemId}`);
  },
};

// Villa Facilities API
export const villaFacilitiesApi = {
  // Get villa facilities for a villa (current facilities)
  getVillaFacilityItems: async (villaid: string): Promise<Get_VillaFacilityItems_WC_MLS_XAction_Response> => {
    const response = await api.get<GenericApiResponse<Get_VillaFacilityItems_WC_MLS_XAction_Response>>(`/villas/${villaid}/villa-facilities`);
    return response.data.object;
  },

  // Get villa facilities for current user's villa
  getCurrentVillaFacilityItems: async (): Promise<Get_VillaFacilityItems_WC_MLS_XAction_Response> => {
    const villaAdminUser = authApi.getCurrentVillaAdminUser();
    if (!villaAdminUser || !villaAdminUser.villa.id) {
      throw new Error('No villa found for current user');
    }
    
    return villaFacilitiesApi.getVillaFacilityItems(villaAdminUser.villa.id);
  },

  // Get all available villa facilities from pool
  getAvailableVillaFacilities: async (): Promise<Get_VillaFacilities_WC_MLS_XAction_Response> => {
    const response = await api.get<GenericApiResponse<Get_VillaFacilities_WC_MLS_XAction_Response>>('/villa-facilities');
    return response.data.object;
  },

  // Create villa facility item (add facility to villa)
  createVillaFacilityItem: async (
    villaid: string, 
    facilityData: Create_VillaFacilityItem_WC_MLS_XAction
  ): Promise<Create_VillaFacilityItem_WC_MLS_XAction_Response> => {
    const response = await api.post<GenericApiResponse<Create_VillaFacilityItem_WC_MLS_XAction_Response>>(
      `/villas/${villaid}/villa-facilities`, 
      facilityData
    );
    return response.data.object;
  },

  // Create villa facility item for current user's villa
  createCurrentVillaFacilityItem: async (
    facilityData: Create_VillaFacilityItem_WC_MLS_XAction
  ): Promise<Create_VillaFacilityItem_WC_MLS_XAction_Response> => {
    const villaAdminUser = authApi.getCurrentVillaAdminUser();
    if (!villaAdminUser || !villaAdminUser.villa.id) {
      throw new Error('No villa found for current user');
    }
    
    return villaFacilitiesApi.createVillaFacilityItem(villaAdminUser.villa.id, facilityData);
  },
};

// Villa Nearby Services API
export const villaNearbyServicesApi = {
  // Get villa nearby services for a villa
  getVillaNearbyServices: async (villaid: string): Promise<VillaNearbyService[]> => {
    const response = await api.get<GenericApiResponse<VillaNearbyService[]>>('/villa-nearby-services', {
      params: { villaid }
    });
    return response.data.object;
  },

  // Get villa nearby services for current user's villa
  getCurrentVillaNearbyServices: async (): Promise<VillaNearbyService[]> => {
    const villaAdminUser = authApi.getCurrentVillaAdminUser();
    if (!villaAdminUser || !villaAdminUser.villa.id) {
      throw new Error('No villa found for current user');
    }
    
    return villaNearbyServicesApi.getVillaNearbyServices(villaAdminUser.villa.id);
  },

  // Create villa nearby service
  createVillaNearbyService: async (
    serviceData: Create_VillaNearbyService_WC_MLS_XAction
  ): Promise<Create_VillaNearbyService_WC_MLS_XAction_Response> => {
    const response = await api.post<GenericApiResponse<Create_VillaNearbyService_WC_MLS_XAction_Response>>(
      '/villa-nearby-services', 
      serviceData
    );
    return response.data.object;
  },

  // Create villa nearby service for current user's villa
  createCurrentVillaNearbyService: async (
    serviceData: Omit<Create_VillaNearbyService_WC_MLS_XAction, 'villaid'>
  ): Promise<Create_VillaNearbyService_WC_MLS_XAction_Response> => {
    const villaAdminUser = authApi.getCurrentVillaAdminUser();
    if (!villaAdminUser || !villaAdminUser.villa.id) {
      throw new Error('No villa found for current user');
    }
    
    return villaNearbyServicesApi.createVillaNearbyService({
      ...serviceData,
      villaid: villaAdminUser.villa.id,
    });
  },

  // Delete villa nearby service
  deleteVillaNearbyService: async (id: string): Promise<void> => {
    await api.delete<GenericApiResponse<void>>(`/villa-nearby-services/${id}`);
  },
};

// Property Galleries API
export const propertyGalleriesApi = {
  getPropertyGalleries: async (villaId: string): Promise<Get_VillaPropertyGalleries_WC_MLS_XAction_Response> => {
    const response = await api.get<GenericApiResponse<Get_VillaPropertyGalleries_WC_MLS_XAction_Response>>(
      `/villas/${villaId}/property-galleries`
    );
    return response.data.object;
  },

  getCurrentVillaPropertyGalleries: async (): Promise<Get_VillaPropertyGalleries_WC_MLS_XAction_Response> => {
    const villaAdminUser = authApi.getCurrentVillaAdminUser();
    if (!villaAdminUser || !villaAdminUser.villa.id) {
      throw new Error('No villa found for current user');
    }
    return propertyGalleriesApi.getPropertyGalleries(villaAdminUser.villa.id);
  },

  createPropertyGallery: async (
    villaId: string,
    galleryData: Create_PropertyGallery_WC_MLS_XAction
  ): Promise<Create_PropertyGallery_WC_MLS_XAction_Response> => {
    const response = await api.post<GenericApiResponse<Create_PropertyGallery_WC_MLS_XAction_Response>>(
      `/villas/${villaId}/property-galleries`,
      galleryData
    );
    return response.data.object;
  },

  createCurrentVillaPropertyGallery: async (
    galleryData: Create_PropertyGallery_WC_MLS_XAction
  ): Promise<Create_PropertyGallery_WC_MLS_XAction_Response> => {
    const villaAdminUser = authApi.getCurrentVillaAdminUser();
    if (!villaAdminUser || !villaAdminUser.villa.id) {
      throw new Error('No villa found for current user');
    }
    return propertyGalleriesApi.createPropertyGallery(villaAdminUser.villa.id, galleryData);
  },

  uploadGalleryImages: async (
    galleryId: string,
    file: File,
    description?: string,
    uploadId?: string
  ): Promise<Upload_PropertyGallery_Images_Response> => {
    const formData = new FormData();
    formData.append('file', file);
    if (description && description.trim() !== '') {
      formData.append('description', description.trim());
    }
    if (uploadId) {
      formData.append('uploadId', uploadId);
    }

    const response = await api.post<Upload_PropertyGallery_Images_Response>(
      `/property-galleries/${galleryId}/images`,
      formData,
      { headers: { 'Content-Type': 'multipart/form-data' } }
    );
    
    return response.data;
  },

  deleteGalleryImage: async (galleryId: string, imageId: string): Promise<void> => {
    await api.delete(`/property-galleries/${galleryId}/images/${imageId}`);
  },

  deletePropertyGallery: async (galleryId: string): Promise<void> => {
    await api.delete(`/property-galleries/${galleryId}`);
  },

  reorderGalleryImages: async (
    galleryId: string,
    body: Update_PropertyGalleryImageOrders_WC_MLS_XAction
  ): Promise<void> => {
    await api.patch<GenericApiResponse<void>>(`/property-galleries/${galleryId}/images/re-order`, body);
  },

  reorderPropertyGalleries: async (
    body: Update_PropertyGalleryOrders_WC_MLS_XAction
  ): Promise<Update_PropertyGalleryOrders_WC_MLS_XAction_Response> => {
    const response = await api.patch<GenericApiResponse<Update_PropertyGalleryOrders_WC_MLS_XAction_Response>>(
      '/property-galleries/re-order',
      body
    );
    return response.data.object;
  },
};

// Image Cache API
export const imageCacheApi = {
  // Get cached image URL or fetch and cache if not available
  getCachedImageUrl: async (imageUrl: string): Promise<string | null> => {
    try {
      return await imageCacheService.getImage(imageUrl);
    } catch (error) {
      console.error('Failed to get cached image:', error);
      return null;
    }
  },

  // Preload multiple images for better performance
  preloadImages: async (imageUrls: string[]): Promise<void> => {
    try {
      await imageCacheService.preloadImages(imageUrls);
    } catch (error) {
      console.error('Failed to preload images:', error);
    }
  },

  // Clear all cached images
  clearImageCache: async (): Promise<void> => {
    try {
      await imageCacheService.clearCache();
    } catch (error) {
      console.error('Failed to clear image cache:', error);
    }
  },

  // Get cache statistics for debugging/monitoring
  getCacheStats: async () => {
    try {
      return await imageCacheService.getCacheStats();
    } catch (error) {
      console.error('Failed to get cache stats:', error);
      return {
        memoryEntries: 0,
        memorySizeMB: 0,
        indexedDBEntries: 0,
        indexedDBSizeMB: 0,
      };
    }
  },

  // Helper method to get property gallery image URLs for preloading
  preloadPropertyGalleryImages: async (villaId?: string): Promise<void> => {
    try {
      const galleries = villaId 
        ? await propertyGalleriesApi.getPropertyGalleries(villaId)
        : await propertyGalleriesApi.getCurrentVillaPropertyGalleries();
      
      const imageUrls: string[] = [];
      galleries.galleries?.forEach(gallery => {
        gallery.images?.forEach(image => {
          if (image.resizedlargefile.url) {
            imageUrls.push(image.resizedlargefile.url);
          }
        });
      });

      if (imageUrls.length > 0) {
        await imageCacheApi.preloadImages(imageUrls);
      }
    } catch (error) {
      console.error('Failed to preload property gallery images:', error);
    }
  },
};

// Villa Rate Plans API
export const villaRatePlansApi = {
  // Get villa rate plans for a villa
  getVillaRatePlans: async (villaId: string): Promise<VillaRatePlan[]> => {
    const response = await api.get<GenericApiResponse<VillaRatePlan[]>>(`/villas/${villaId}/villa-rate-plans`);
    return response.data.object;
  },

  // Helper function to get villa rate plans for current user's villa
  getCurrentVillaRatePlans: async (): Promise<VillaRatePlan[]> => {
    const villaAdminUser = authApi.getCurrentVillaAdminUser();
    if (!villaAdminUser || !villaAdminUser.villa.id) {
      throw new Error('No villa found for current user');
    }
    
    return villaRatePlansApi.getVillaRatePlans(villaAdminUser.villa.id);
  },

  // Create a new villa rate plan
  createVillaRatePlan: async (villaId: string, ratePlanData: Create_VillaRatePlan_WC_MLS_XAction): Promise<Create_VillaRatePlan_WC_MLS_XAction_Response> => {
    const response = await api.post<GenericApiResponse<Create_VillaRatePlan_WC_MLS_XAction_Response>>(`/villas/${villaId}/villa-rate-plans`, ratePlanData);
    return response.data.object;
  },

  // Helper function to create villa rate plan for current user's villa
  createCurrentVillaRatePlan: async (
    ratePlanData: Create_VillaRatePlan_WC_MLS_XAction
  ): Promise<Create_VillaRatePlan_WC_MLS_XAction_Response> => {
    const villaAdminUser = authApi.getCurrentVillaAdminUser();
    if (!villaAdminUser || !villaAdminUser.villa.id) {
      throw new Error('No villa found for current user');
    }
    
    return villaRatePlansApi.createVillaRatePlan(villaAdminUser.villa.id, ratePlanData);
  },

  // Delete a villa rate plan
  deleteVillaRatePlan: async (ratePlanId: string): Promise<void> => {
    await api.delete(`/villa-rate-plans/${ratePlanId}`);
  },
};

// Property Rentables API
export const propertyRentablesApi = {
  getPropertyRentables: async (villaId: string): Promise<PropertyRentable[]> => {
    const response = await api.get<GenericApiResponse<PropertyRentable[]>>('/property-rentables', {
      params: { villaid: villaId },
    });
    return response.data.object;
  },

  getCurrentVillaPropertyRentables: async (): Promise<PropertyRentable[]> => {
    const villaAdminUser = authApi.getCurrentVillaAdminUser();
    if (!villaAdminUser?.villa.id) {
      throw new Error('No villa found for current user');
    }
    return propertyRentablesApi.getPropertyRentables(villaAdminUser.villa.id);
  },

  createPropertyRentable: async (
    villaId: string,
    data: Create_PropertyRentable_WC_API_XAction
  ): Promise<Create_PropertyRentable_WC_API_XAction_Response> => {
    const response = await api.post<GenericApiResponse<Create_PropertyRentable_WC_API_XAction_Response>>(
      `/villas/${villaId}/property-rentables`,
      data
    );
    return response.data.object;
  },

  createCurrentVillaPropertyRentable: async (
    data: Create_PropertyRentable_WC_API_XAction
  ): Promise<Create_PropertyRentable_WC_API_XAction_Response> => {
    const villaAdminUser = authApi.getCurrentVillaAdminUser();
    if (!villaAdminUser?.villa.id) {
      throw new Error('No villa found for current user');
    }
    return propertyRentablesApi.createPropertyRentable(villaAdminUser.villa.id, data);
  },

  updatePropertyRentable: async (
    rentableId: string,
    data: Update_PropertyRentable_WC_API_XAction
  ): Promise<Update_PropertyRentable_WC_API_XAction_Response> => {
    const response = await api.put<GenericApiResponse<Update_PropertyRentable_WC_API_XAction_Response>>(
      `/property-rentables/${rentableId}`,
      data
    );
    return response.data.object;
  },

  reorderPropertyRentables: async (
    data: Update_PropertyRentableOrders_WC_API_XAction
  ): Promise<Update_PropertyRentableOrders_WC_API_XAction_Response> => {
    const response = await api.patch<GenericApiResponse<Update_PropertyRentableOrders_WC_API_XAction_Response>>(
      '/property-rentables/re-order',
      data
    );
    return response.data.object;
  },

  deletePropertyRentable: async (rentableId: string): Promise<void> => {
    await api.delete(`/property-rentables/${rentableId}`);
  },

  reorderGalleryImages: async (
    rentableId: string,
    galleryId: string,
    data: Update_PropertyRentableGalleryImageOrders_WC_API_XAction
  ): Promise<void> => {
    await api.patch(
      `/property-rentables/${rentableId}/gallery/${galleryId}/images/re-order`,
      data
    );
  },

  uploadGalleryImages: async (
    rentableId: string,
    galleryId: string,
    files: File[],
    uploadId?: string,
    imageOrder?: number
  ): Promise<PropertyRentable> => {
    const formData = new FormData();
    files.forEach((file) => formData.append('files', file));
    if (uploadId) formData.append('uploadId', uploadId);
    if (imageOrder !== undefined) formData.append('imageOrder', String(imageOrder));

    const response = await api.post<GenericApiResponse<PropertyRentable>>(
      `/property-rentables/${rentableId}/gallery/${galleryId}/images`,
      formData,
      { headers: { 'Content-Type': 'multipart/form-data' } }
    );
    return response.data.object;
  },

  deleteGalleryImage: async (
    rentableId: string,
    galleryId: string,
    imageId: string
  ): Promise<void> => {
    await api.delete(
      `/property-rentables/${rentableId}/gallery/${galleryId}/images/${imageId}`
    );
  },
};

// Parity Rates API
export const parityRatesApi = {
  // Get all parity rates
  getParityRates: async (): Promise<Get_ParityRates_WC_MLS_XAction_Response> => {
    const response = await api.get<GenericApiResponse<Get_ParityRates_WC_MLS_XAction_Response>>('/parities');
    return response.data.object;
  },

  // Create a new parity rate
  createParityRate: async (parityRateData: Create_ParityRate_WC_MLS_XAction): Promise<Create_ParityRate_WC_MLS_XAction_Response> => {
    const response = await api.post<GenericApiResponse<Create_ParityRate_WC_MLS_XAction_Response>>('/parities', parityRateData);
    return response.data.object;
  },
};
const chatRoot = '/live-chat/admin/conversations';

export const chatApi = {
  unreadCount: async (villaid: string, signal: AbortSignal) => {
    const response = await api.get<GenericApiResponse<number>>('/live-chat/admin/unread-count', {
      params: { villaid }, signal,
    });
    return response.data.object;
  },

  conversations: async (villaid: string, page: number, signal: AbortSignal) => {
    const response = await api.get<GenericApiResponse<ChatConversation[]>>(chatRoot, {
      params: { villaid, page }, signal,
    });
    return response.data.object;
  },

  conversation: async (villaid: string, id: string, signal: AbortSignal) => {
    const response = await api.get<GenericApiResponse<ChatConversation>>(`${chatRoot}/${id}`, {
      params: { villaid }, signal,
    });
    return response.data.object;
  },

  messages: async (villaid: string, id: string, page: number, signal: AbortSignal) => {
    const response = await api.get<GenericApiResponse<ChatMessage[]>>(`${chatRoot}/${id}/messages`, {
      params: { villaid, page }, signal,
    });
    return response.data.object;
  },

  reply: async (villaid: string, id: string, text: string) => {
    await api.post(`${chatRoot}/${id}/messages`, { text }, { params: { villaid } });
  },

  markRead: async (villaid: string, id: string) => {
    await api.post(`${chatRoot}/${id}/read`, null, { params: { villaid } });
  },

  events: async (villaid: string, signal: AbortSignal) => {
    const response = await api.get<ReadableStream<Uint8Array>>('/live-chat/admin/events', {
      params: { villaid }, signal, adapter: 'fetch', responseType: 'stream', timeout: 0,
      headers: { Accept: 'text/event-stream, application/json' },
    });
    return response.data;
  },
};

export const socialHealthApi = {
  get: async (villaid: string) => {
    const response = await api.get<GenericApiResponse<SocialHealth>>('/social-health', { params: { villaid }, timeout: 15000 });
    return response.data.object;
  },
  check: async (villaid: string) => {
    const response = await api.post<GenericApiResponse<SocialHealth>>('/social-health/check', null,
      { params: { villaid }, timeout: 45000 });
    return response.data.object;
  },
  read: async (villaid: string, ids: string[]) => {
    await api.post('/social-health/read', { villaid, ids });
  },
};

export const socialAccountsApi = {
  list: async (villaid: string) => {
    const response = await api.get<GenericApiResponse<SocialAccount[]>>('/social-accounts', { params: { villaid } });
    return response.data.object;
  },
  save: async (villaid: string, { id, ...fields }: SaveSocialAccount) => {
    const body = { villaid, ...fields };
    const response = id
      ? await api.put<GenericApiResponse<SocialAccount>>(`/social-accounts/${id}`, body)
      : await api.post<GenericApiResponse<SocialAccount>>('/social-accounts', body);
    return response.data.object;
  },
  disconnect: async (villaid: string, { id, version }: SocialAccount) => {
    await api.delete<GenericApiResponse<null>>(`/social-accounts/${id}`, { params: { villaid, version } });
  },
};

export const socialInboxApi = {
  sourcePosts: async (villaid: string, platform: SocialPlatform, direct: boolean, from: number, until: number,
    after: string | undefined, signal: AbortSignal) => {
    const { data } = await api.get<GenericApiResponse<InquirySourcePage>>('/social-inbox/inquiries/source-posts',
      { params: { villaid, platform, direct, from, until, after }, signal, timeout: 36_000 });
    return data.object;
  },
  sourcePost: async (villaid: string, platform: SocialPlatform, postid: string, signal: AbortSignal) => {
    const { data } = await api.get<GenericApiResponse<InquirySourcePost>>('/social-inbox/inquiries/source-post',
      { params: { villaid, platform, postid }, signal });
    return data.object;
  },
  postOutcomes: async (villaid: string, signal: AbortSignal) => {
    const { data } = await api.get<GenericApiResponse<SocialPostOutcome[]>>('/social-inbox/inquiries/post-outcomes',
      { params: { villaid }, signal });
    return data.object;
  },
  reservations: async (villaid: string, query: string, signal: AbortSignal) => {
    const { data } = await api.get<GenericApiResponse<InquiryReservation[]>>('/social-inbox/inquiries/reservations',
      { params: { villaid, query }, signal });
    return data.object;
  },
  comparison: async (villaid: string, from: number, until: number, signal: AbortSignal) => {
    const { data } = await api.get<GenericApiResponse<InquiryChannel[]>>('/social-inbox/inquiries/comparison',
      { params: { villaid, from, until }, signal });
    return data.object;
  },
  posts: async (villaid: string, signal: AbortSignal) => {
    const result = await api.get<GenericApiResponse<InboxPost[]>>('/social-inbox/posts', { params: { villaid }, signal });
    return result.data.object;
  },
  inquiries: async (villaid: string, signal: AbortSignal) => {
    const result = await api.get<GenericApiResponse<GuestInquiry[]>>('/social-inbox/inquiries', { params: { villaid }, signal });
    return result.data.object;
  },
  followup: async (villaid: string, item: GuestInquiry, action: FollowupAction) => {
    const { data } = await api.post<GenericApiResponse<GuestInquiry>>('/social-inbox/inquiries/follow-up',
      { villaid, threadkey: item.threadkey, version: item.version, action });
    return data.object;
  },
  saveInquiry: async (villaid: string, request: SaveInquiry) => {
    const result = await api.post<GenericApiResponse<GuestInquiry>>('/social-inbox/inquiries',
      { ...request, villaid }, { timeout: 36_000 });
    return result.data.object;
  },
  list: async (villaid: string, source: InboxSource, signal: AbortSignal) => {
    const result = await api.get<GenericApiResponse<InboxPage>>('/social-inbox',
      { params: { villaid, ...source }, signal, timeout: 36_000 });
    return result.data.object;
  },
  quote: async (villaid: string, startdate: string, enddate: string) => {
    const result = await api.get<GenericApiResponse<InboxQuote>>('/social-inbox/quote',
      { params: { villaid, startdate, enddate }, timeout: 15_000 });
    return result.data.object;
  },
  suggest: async (villaid: string, request: InboxRequest) => {
    const result = await api.post<GenericApiResponse<{ message: string }>>('/social-inbox/suggest',
      { ...request, villaid }, { timeout: 85_000 });
    return result.data.object.message;
  },
  reply: async (villaid: string, request: InboxReply) => {
    const result = await api.post<GenericApiResponse<boolean>>('/social-inbox/reply',
      { ...request, villaid }, { timeout: 50_000 });
    if (result.data.object !== true) throw new Error('Unconfirmed delivery');
  },
};

export const socialCaptionsApi = {
  recommendations: async (villaid: string, request: SocialRecommendationRequest, signal: AbortSignal) => {
    const response = await api.post<GenericApiResponse<SocialRecommendations>>('/social-captions/recommendations',
      { ...request, villaid }, { signal, timeout: 55_000 });
    return response.data.object;
  },
  plan: async (villaid: string, request: SocialPlanRequest, signal: AbortSignal) => {
    const response = await api.post<GenericApiResponse<{ ideas: SocialPlanIdea[] }>>('/social-captions/plan',
      { ...request, villaid }, { signal, timeout: 55_000 });
    return response.data.object.ideas;
  },
  status: async (villaid: string) => {
    const response = await api.get<GenericApiResponse<SocialCaptionKey>>('/social-captions/key', { params: { villaid } });
    return response.data.object;
  },
  save: async (villaid: string, current: SocialCaptionKey, apikey: string) => {
    try {
      const response = await api.put<GenericApiResponse<SocialCaptionKey>>('/social-captions/key', {
        villaid, id: current.id, version: current.version, apikey,
      });
      return response.data.object;
    } catch (error) {
      // Axios errors include the request body. Keep it out of the mutation cache.
      throw new Error(isAxiosError(error) && error.response?.status === 400 && error.response.data?.message
        ? String(error.response.data.message) : 'Could not confirm the key change. Check your connection and refresh OpenAI settings.');
    }
  },
  remove: async (villaid: string, current: SocialCaptionKey) => {
    await api.delete(`/social-captions/key/${current.id}`, { params: { villaid, version: current.version } });
  },
  generate: async (villaid: string, request: CaptionRequest, signal: AbortSignal) => {
    const response = await api.post<GenericApiResponse<{ captions: string[] }>>('/social-captions/generate',
      { villaid, ...request }, { signal, timeout: 50_000 });
    return response.data.object.captions;
  },
};

export const socialCampaignsApi = {
  list: async (villaid: string) => {
    const response = await api.get<GenericApiResponse<SocialCampaign[]>>('/social-campaigns', { params: { villaid } });
    return response.data.object;
  },
  save: async (villaid: string, { id, ...fields }: SaveSocialCampaign) => {
    const body = { villaid, ...fields };
    const response = id
      ? await api.put<GenericApiResponse<SocialCampaign>>(`/social-campaigns/${id}`, body)
      : await api.post<GenericApiResponse<SocialCampaign>>('/social-campaigns', body);
    return response.data.object;
  },
  assign: async (villaid: string, post: SocialPost, campaignid: string | null) => {
    await api.put(`/social-campaigns/posts/${post.id}`, { villaid, previousid: post.campaignid ?? null, campaignid });
  },
};

export const socialTemplatesApi = {
  list: async (villaid: string) => {
    const response = await api.get<GenericApiResponse<SocialTextTemplate[]>>('/social-templates', { params: { villaid } });
    return response.data.object;
  },
  save: async (villaid: string, { id, ...fields }: SaveSocialTextTemplate) => {
    const body = { ...fields, villaid };
    const response = id
      ? await api.put<GenericApiResponse<SocialTextTemplate>>(`/social-templates/${id}`, body)
      : await api.post<GenericApiResponse<SocialTextTemplate>>('/social-templates', body);
    return response.data.object;
  },
  remove: async (villaid: string, { id, version }: SocialTextTemplate) => {
    await api.delete(`/social-templates/${id}`, { params: { villaid, version } });
  },
};

export const socialStudioApi = {
  list: async (villaid: string) => {
    const response = await api.get<GenericApiResponse<SocialStudio>>('/social-studio', { params: { villaid }, timeout: 12000 });
    return response.data.object;
  },
  save: async (villaid: string, { id, ...fields }: SaveStudioDesign) => {
    const payload = { villaid, ...fields };
    const response = id
      ? await api.put<GenericApiResponse<StudioDesign>>('/social-studio/designs/' + id, payload)
      : await api.post<GenericApiResponse<StudioDesign>>('/social-studio/designs', payload);
    return response.data.object;
  },
  remove: async (villaid: string, { id, version }: StudioDesign) => {
    await api.delete('/social-studio/designs/' + id, { params: { villaid, version } });
  },
  brand: async (villaid: string, fields: { kit: StudioKit; version?: number }) => {
    const response = await api.put<GenericApiResponse<StudioBrand>>('/social-studio/brand', { villaid, ...fields });
    return response.data.object;
  },
};

export const socialMusicApi = {
  list: async (villaid: string) => {
    const response = await api.get<GenericApiResponse<SocialMusicTrack[]>>('/social-music', { params: { villaid } });
    return response.data.object;
  },
  audio: async (villaid: string, id: string, signal: AbortSignal) => {
    const response = await api.get<Blob>(`/social-music/${id}/audio`, { params: { villaid }, responseType: 'blob', signal });
    return response.data;
  },
  save: async (villaid: string, track: { title: string; audio: Blob; rightsconfirmed: boolean }) => {
    const form = new FormData();
    form.set('villaid', villaid);
    form.set('title', track.title);
    form.set('rightsconfirmed', String(track.rightsconfirmed));
    form.set('audio', track.audio);
    const response = await api.post<GenericApiResponse<SocialMusicTrack>>('/social-music', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data.object;
  },
  remove: async (villaid: string, id: string) => {
    await api.delete(`/social-music/${id}`, { params: { villaid } });
  },
};

export const socialDraftsApi = {
  fromPlan: async (villaid: string, plan: SaveSocialPlan) => {
    const response = await api.post<GenericApiResponse<SavedSocialDraft[]>>('/social-drafts/from-plan', { ...plan, villaid });
    return response.data.object;
  },
  duplicate: async (villaid: string, source: DuplicateSocialSource) => {
    const response = await api.post<GenericApiResponse<SavedSocialDraft>>('/social-drafts/duplicate', { villaid, ...source });
    return response.data.object;
  },
  list: async (villaid: string) => {
    const response = await api.get<GenericApiResponse<SavedSocialDraft[]>>('/social-drafts', { params: { villaid } });
    return response.data.object;
  },
  save: async (villaid: string, { id, video, ...fields }: SaveSocialDraft) => {
    const form = new FormData();
    const videothumbnail = video && await videoThumbnail(video);
    form.set('draft', new Blob([JSON.stringify({ ...fields, villaid, videothumbnail })], { type: 'application/json' }));
    if (video) form.set('video', video);
    const options = { headers: { 'Content-Type': 'multipart/form-data' } };
    const response = id
      ? await api.put<GenericApiResponse<SavedSocialDraft>>(`/social-drafts/${id}`, form, options)
      : await api.post<GenericApiResponse<SavedSocialDraft>>('/social-drafts', form, options);
    return response.data.object;
  },
  video: async (villaid: string, { id, version, videoname }: SavedSocialDraft) => {
    if (!videoname) return undefined;
    const response = await api.get<Blob>(`/social-drafts/${id}/video`, {
      params: { villaid, version }, responseType: 'blob',
    });
    if (!response.data.size || !['video/mp4', 'video/quicktime'].includes(response.data.type)) {
      throw new Error('Invalid draft video');
    }
    return new File([response.data], videoname, { type: response.data.type });
  },
  remove: async (villaid: string, { id, version }: SavedSocialDraft) => {
    await api.delete(`/social-drafts/${id}`, { params: { villaid, version } });
  },
};

// A range can include many posts. Limit simultaneous reads across filter changes.
const insightQueue: Array<() => void> = [];
let insightSlots = 3;

export const socialPostsApi = {
  storyVideo: async (villaid: string, id: string) => {
    const { data } = await api.get<Blob>(`/social-posts/${id}/story-video`, { params: { villaid }, responseType: 'blob' });
    if (!data.size || !['video/mp4', 'video/quicktime'].includes(data.type)) throw new Error('Invalid video');
    return new File([data], data.type === 'video/mp4' ? 'villa-story.mp4' : 'villa-story.mov', { type: data.type });
  },
  finishStory: async (villaid: string, id: string, version: number, shared: boolean) => {
    const { data } = await api.post<GenericApiResponse<SocialPost>>(`/social-posts/${id}/finish-story`, null,
      { params: { villaid, version, shared } });
    return data.object;
  },
  stays: async (villaid: string, signal: AbortSignal) => {
    const response = await api.get<GenericApiResponse<SocialStays>>('/social-posts/stays', { params: { villaid }, signal });
    return response.data.object;
  },
  mediaUsage: async (villaid: string, signal: AbortSignal) => {
    const response = await api.get<GenericApiResponse<SocialMediaUsage[]>>('/social-posts/media-usage', {
      params: { villaid }, signal,
    });
    return response.data.object;
  },
  history: async (villaid: string, id: string, platform: SocialPlatform, signal: AbortSignal) => {
    const response = await api.get<GenericApiResponse<SocialInsights[]>>(`/social-posts/${id}/history`, {
      params: { villaid, platform }, signal,
    });
    return response.data.object;
  },
  postingTimes: async (villaid: string, signal: AbortSignal) => {
    const response = await api.get<GenericApiResponse<SocialPostingSample[]>>('/social-posts/posting-times', {
      params: { villaid }, signal,
    });
    return response.data.object;
  },
  conversions: async (villaid: string, from: number, until: number, signal: AbortSignal) => {
    const response = await api.get<GenericApiResponse<SocialConversion[]>>('/social-posts/conversions', {
      params: { villaid, from, until }, signal,
    });
    return response.data.object;
  },
  direct: async (villaid: string, platform: SocialPlatform, from: number, until: number,
    after: string | undefined, signal: AbortSignal) => {
    const response = await api.get<GenericApiResponse<DirectSocialPosts>>('/social-posts/analytics/direct', {
      params: { villaid, platform, from, until, after }, signal,
    });
    return response.data.object;
  },
  analytics: async (villaid: string, from: number, until: number, signal: AbortSignal) => {
    const response = await api.get<GenericApiResponse<SocialPost[]>>('/social-posts/analytics', {
      params: { villaid, from, until }, signal,
    });
    return response.data.object;
  },
  insights: async (villaid: string, id: string, platform: SocialPlatform, signal: AbortSignal) => {
    if (insightSlots > 0) insightSlots--;
    else await new Promise<void>(resolve => insightQueue.push(resolve));
    try {
      signal.throwIfAborted();
      const response = await api.get<GenericApiResponse<SocialInsights>>(`/social-posts/${id}/insights`, {
        params: { villaid, platform }, signal,
      });
      return response.data.object;
    } finally {
      const next = insightQueue.shift();
      if (next) next();
      else insightSlots++;
    }
  },
  calendar: async (villaid: string, from: number, until: number) => {
    const response = await api.get<GenericApiResponse<SocialPost[]>>('/social-posts/calendar', {
      params: { villaid, from, until },
    });
    return response.data.object;
  },
  list: async (villaid: string) => {
    const response = await api.get<GenericApiResponse<SocialPosts>>('/social-posts', { params: { villaid } });
    return response.data.object;
  },
  review: async (villaid: string, { video, ...draft }: SocialPostDraft) => {
    // Review only the hash, including when the video was restored from a private draft.
    const digest = video && await crypto.subtle.digest('SHA-256', await video.arrayBuffer());
    const videohash = digest && Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
    const response = await api.post<GenericApiResponse<SocialPost>>('/social-posts/review', {
      ...draft, villaid, videohash,
    });
    return response.data.object;
  },
  confirmDelivery: async (villaid: string, id: string, version: number, platform: SocialPlatform) => {
    const response = await api.post<GenericApiResponse<SocialPost>>(
      `/social-posts/${id}/confirm-delivery`, null, { params: { villaid, version, platform, confirmed: true } });
    return response.data.object;
  },
  publish: async (villaid: string, id: string, video?: File, scheduledat?: number, verifiedabsent?: boolean) => {
    const form = new FormData();
    form.set('villaid', villaid);
    form.set('approved', 'true');
    if (verifiedabsent) form.set('verifiedabsent', 'true');
    if (video) {
      form.set('video', video);
      const thumbnail = await videoThumbnail(video);
      if (thumbnail) form.set('videothumbnail', thumbnail);
    }
    if (scheduledat != null) form.set('scheduledat', String(scheduledat));
    const action = scheduledat == null ? 'publish' : 'schedule';
    const response = await api.post<GenericApiResponse<SocialPost>>(`/social-posts/${id}/${action}`, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data.object;
  },
  changeSchedule: async (villaid: string, change: ScheduleChange) => {
    const timing = change.action === 'reschedule' ? { scheduledat: change.scheduledat, approved: true } : {};
    const response = await api.post<GenericApiResponse<SocialPost>>(
      `/social-posts/${change.id}/${change.action}`, null, { params: { villaid, version: change.version, ...timing } });
    return response.data.object;
  },
};

const feedsPath = (villaid: string) => `/villas/${encodeURIComponent(villaid)}/channel-calendars`;
export const channelFeedsApi = {
  async list(villaid: string) {
    const response = await api.get<GenericApiResponse<ChannelFeed[]>>(feedsPath(villaid));
    return response.data.object;
  },
  connect: (villaid: string, channel: string, url: string) =>
    api.post(feedsPath(villaid), { channel, url }),
  disconnect: (villaid: string, id: string) => api.delete(`${feedsPath(villaid)}/${id}`),
  dismiss: (villaid: string, id: string, key: string) =>
    api.post(`${feedsPath(villaid)}/${id}/blocks/${key}/dismiss`),
};
