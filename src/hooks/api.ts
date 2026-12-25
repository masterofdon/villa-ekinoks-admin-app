import { channelFeedsApi } from '@/lib/services';
import type { MinimumNightsUpdate } from '@/lib/services';
import { useEffect } from 'react';
import { socialCampaignsApi, socialInboxApi, socialCaptionsApi, socialDraftsApi, socialMusicApi, socialHealthApi, socialStudioApi, socialTemplatesApi } from '@/lib/services';
import { useInfiniteQuery, useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { socialAccountsApi, socialPostsApi, chatApi, villaAdminsApi, authApi, dashboardApi, villasApi, villaPricingApi, villaStatsApi, villaBookingsApi, guestbookApi, specialDiscountsApi, discountCodesApi, servicableItemsApi, villaFacilitiesApi, villaNearbyServicesApi, propertyGalleriesApi, villaRatePlansApi, parityRatesApi, propertyRentablesApi } from '@/lib/services';
import { createUploadProgressSSE, getStageMessage } from '@/lib/upload-progress-sse';
import type {
  SocialPlatform,
  SocialCaptionKey,
  CaptionRequest,
  SocialPlanRequest,
  SocialRecommendationRequest,
  OutcomeCounts, SocialPostOutcome, FollowupAction, GuestInquiry, SaveInquiry, InboxSource, InboxRequest, InboxReply,
  SaveSocialPlan,
  SaveSocialCampaign,
  SocialPost,
  SaveSocialAccount,
  SocialAccount,
  SocialTextTemplate,
  SaveSocialTextTemplate,
  SocialPostDraft,
  SavedSocialDraft,
  DuplicateSocialSource,
  SaveSocialDraft,
  ScheduleChange,
  UploadJob,
  VillaAdminAction,
  UpdateVillaRequest,
  Page,
  VillaBookingsFilter,
  VillaBookingSummaryView,
  GuestbookContent,
  Create_GuestbookEntry_WC_MLS_XAction,
  Save_SpecialDiscount_WC_MLS_XAction,
  Create_DiscountCode_WC_MLS_XAction,
  Update_DiscountCodeStatus_WC_MLS_XAction,
  Create_ServiceableItem_WC_MLS_XAction,
  Update_ServicableItem_WC_MLS_XAction,
  Update_ServicableItemStatus_WC_MLS_XAction,
  Create_VillaFacilityItem_WC_MLS_XAction,
  Create_VillaNearbyService_WC_MLS_XAction,
  Create_PropertyGallery_WC_MLS_XAction,
  Get_VillaPropertyGalleries_WC_MLS_XAction_Response,
  Update_PropertyGalleryImageOrders_WC_MLS_XAction,
  Update_PropertyGalleryOrders_WC_MLS_XAction,
  Create_VillaRatePlan_WC_MLS_XAction,
  Create_ParityRate_WC_MLS_XAction,
  Create_VillaBookingManual_WC_MLS_XAction,
  Reset_VillaAdminUserPassword_WC_MLS_XAction,
  Update_VillaAdminUserPersonalInfo_WC_MLS_XAction,
  PropertyRentable,
  Create_PropertyRentable_WC_API_XAction,
  Update_PropertyRentable_WC_API_XAction,
  Update_PropertyRentableOrders_WC_API_XAction,
  Update_PropertyRentableGalleryImageOrders_WC_API_XAction,
} from '@/types';

export const useVillaAdmins = (villaid: string) => useQuery({
  queryKey: ['villa-admins', villaid],
  queryFn: () => villaAdminsApi.list(villaid),
  enabled: !!villaid && authApi.isAuthenticated(),
  refetchOnWindowFocus: 'always',
});

export const useAdminInvitation = (villaid: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: { email: string } | { id: string }) =>
      'email' in request ? villaAdminsApi.invite(villaid, request.email) : villaAdminsApi.resend(villaid, request.id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['villa-admins', villaid] }),
  });
};

export const useManageVillaAdmin = (villaid: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, action }: { id: string; action: VillaAdminAction }) =>
      villaAdminsApi.manage(villaid, id, action),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['villa-admins', villaid] }),
  });
};

// Auth hooks
export const useLogin = () => {
  return useMutation({
    mutationFn: authApi.login,
  });
};

export const useVerifyLogin = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: authApi.verifyLogin,
    onSuccess: (data) => {
      // Tokens and user data are already stored in localStorage by authApi.verifyLogin
      queryClient.invalidateQueries({ queryKey: ['currentUser'] });
      queryClient.invalidateQueries({ queryKey: ['profile'] });
    },
  });
};

export const useLogout = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: authApi.logout,
    onSuccess: () => {
      queryClient.clear();
    },
  });
};

export const useResetPassword = () => {
  return useMutation({
    mutationFn: (data: Reset_VillaAdminUserPassword_WC_MLS_XAction) => authApi.resetPassword(data),
  });
};

export const useUpdatePersonalInfo = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, data }: { userId: string; data: Update_VillaAdminUserPersonalInfo_WC_MLS_XAction }) =>
      authApi.updatePersonalInfo(userId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['currentUser'] });
    },
  });
};

// Auth state hooks
export const useAuthState = () => {
  return {
    isAuthenticated: authApi.isAuthenticated(),
    accessToken: authApi.getAccessToken(),
    refreshToken: authApi.getRefreshToken(),
    user: authApi.getCurrentUser(),
  };
};

// Get current user hook with reactive updates
export const useCurrentUser = () => {
  return useQuery({
    queryKey: ['currentUser', authApi.getCurrentVillaAdminUser()?.villa.id],
    queryFn: () => {
      const user = authApi.getCurrentUser();
      if (!user) {
        throw new Error('No user found');
      }
      return user;
    },
    enabled: authApi.isAuthenticated(),
    staleTime: Infinity, // User data doesn't change often
    retry: false,
  });
};

// Dashboard hooks
export const useDashboardStats = () => {
  return useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: dashboardApi.getStats,
    refetchInterval: 5 * 60 * 1000, // Refetch every 5 minutes
  });
};

// Villa hooks
export const useVillas = (page = 1, limit = 10) => {
  return useQuery({
    queryKey: ['villas', page, limit],
    queryFn: () => villasApi.getVillas(page, limit),
    staleTime: 2 * 60 * 1000, // 2 minutes
  });
};

export const useVilla = (id: string) => {
  return useQuery({
    queryKey: ['villa', id],
    queryFn: () => villasApi.getVilla(id),
    enabled: !!id,
  });
};

export const useCreateVilla = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: villasApi.createVilla,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['villas'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
    },
  });
};

export const useUpdateVilla = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateVillaRequest }) =>
      villasApi.updateVilla(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['villas'] });
      queryClient.invalidateQueries({ queryKey: ['villa', variables.id] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
    },
  });
};

export const useDeleteVilla = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: villasApi.deleteVilla,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['villas'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
    },
  });
};

export const useToggleVillaStatus = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: villasApi.toggleVillaStatus,
    onSuccess: (_, villaId) => {
      queryClient.invalidateQueries({ queryKey: ['villas'] });
      queryClient.invalidateQueries({ queryKey: ['villa', villaId] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
    },
  });
};

// Villa Pricing hooks
export const useVillaPricing = (villaId: string) => {
  return useQuery({
    queryKey: ['villa-pricing', villaId],
    queryFn: () => villaPricingApi.getDetailedPricing(villaId),
    enabled: !!villaId,
  });
};

export const useCurrentVillaPricing = () => {
  const villaId = authApi.getCurrentVillaAdminUser()?.villa.id;
  return useQuery({
    queryKey: ['current-villa-pricing', villaId],
    queryFn: villaPricingApi.getCurrentVillaPricing,
    retry: false, // Don't retry if user doesn't have villa data
  });
};

export const useUpdateMinimumNights = (villaId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (update: MinimumNightsUpdate) => villaPricingApi.updateMinimumNights(villaId, update),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['current-villa-pricing', villaId] }),
        queryClient.invalidateQueries({ queryKey: ['villa-pricing', villaId] }),
      ]);
    },
  });
};

// Villa Stats hooks
export const useVillaStats = () => {
  return useQuery({
    queryKey: ['villa-stats'],
    queryFn: villaStatsApi.getVillaStats,
    refetchInterval: 5 * 60 * 1000, // Refetch every 5 minutes
    staleTime: 2 * 60 * 1000, // 2 minutes stale time
    enabled: (() => {
      // Only enable if user is authenticated and has villa data
      if (!authApi.isAuthenticated()) return false;
      const villaAdminUser = authApi.getCurrentVillaAdminUser();
      return !!(villaAdminUser && villaAdminUser.villa && villaAdminUser.villa.id);
    })(),
    retry: false, // Don't retry if user doesn't have villa data
  });
};

// Both date filters require a stay to fit entirely inside the window. Read every
// page so cross-year stays and checkouts are included in the dashboard and calendar.
export const useAllVillaBookings = (villaId?: string) => useQuery({
  queryKey: ['villa-bookings', villaId, 'all'],
  enabled: !!villaId && authApi.isAuthenticated(),
  queryFn: async ({ signal }) => {
    if (!villaId) throw new Error('No villa selected');
    const getPage = (page: number) => villaBookingsApi.getVillaBookings({ villaid: villaId, page, size: 250 });
    const first = await getPage(0);
    const bookings = [...first.content];
    for (let page = 1; page < first.totalPages; page++) {
      signal.throwIfAborted();
      bookings.push(...(await getPage(page)).content);
    }
    return bookings;
  },
  staleTime: 60_000,
  refetchInterval: 5 * 60_000,
  retry: false,
});

// Villa Bookings hooks
export const useHoldObservations = () => {
  const villaId = authApi.getCurrentVillaAdminUser()?.villa.id;
  return useQuery({
    queryKey: ['villa-bookings', villaId, 'hold-observations'],
    enabled: !!villaId && authApi.isAuthenticated(),
    queryFn: () => {
      if (!villaId) throw new Error('No villa selected');
      return villaBookingsApi.getHoldObservations(villaId);
    },
    refetchInterval: 60_000,
    staleTime: 30_000,
    retry: false,
  });
};

export const useBookingOrigins = () => {
  const villaId = authApi.getCurrentVillaAdminUser()?.villa.id;
  return useQuery({
    queryKey: ['villa-bookings', villaId, 'origins'],
    enabled: !!villaId && authApi.isAuthenticated(),
    queryFn: () => {
      if (!villaId) throw new Error('No villa selected');
      return villaBookingsApi.getOrigins(villaId);
    },
    staleTime: 60_000,
    retry: false,
  });
};

export const useVillaBookings = (filter: Omit<VillaBookingsFilter, 'villaid'>) => {
  const villaId = authApi.getCurrentVillaAdminUser()?.villa.id;
  return useQuery({
    queryKey: ['villa-bookings', villaId, 'list', filter],
    queryFn: () => villaBookingsApi.getCurrentVillaBookings(filter),
    enabled: !!villaId && authApi.isAuthenticated(),
    retry: false, // Don't retry if user doesn't have villa data
    staleTime: 1 * 60 * 1000, // 1 minute stale time
  });
};

export const useUpdateBookingOrigin = (bookingId: string) => {
  const queryClient = useQueryClient();
  const villaId = authApi.getCurrentVillaAdminUser()?.villa.id;

  return useMutation({
    mutationFn: (origin: string | null) => villaBookingsApi.updateOrigin(bookingId, origin),
    onSuccess: (updated) => {
      queryClient.setQueriesData<Page<VillaBookingSummaryView>>(
        { queryKey: ['villa-bookings', villaId, 'list'] },
        (page) => page && ({
          ...page,
          content: page.content.map(booking => booking.id === updated.id ? updated : booking),
        })
      );
      queryClient.invalidateQueries({ queryKey: ['villa-bookings', villaId] });
    },
  });
};

export const useCancelBooking = () => {
  const queryClient = useQueryClient();
  const villaId = authApi.getCurrentVillaAdminUser()?.villa.id;

  return useMutation({
    mutationFn: villaBookingsApi.cancelBooking,
    retry: false,
    onSettled: () => Promise.all([
      queryClient.invalidateQueries({ queryKey: ['villa-bookings', villaId] }),
      queryClient.invalidateQueries({ queryKey: ['current-villa-pricing', villaId] }),
    ]),
  });
};

export const useCreateManualBooking = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (bookingData: Omit<Create_VillaBookingManual_WC_MLS_XAction, 'villaid'>) =>
      villaBookingsApi.createCurrentVillaManualBooking(bookingData),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['villa-bookings'] });
      queryClient.invalidateQueries({ queryKey: ['current-villa-pricing'] });
    },
  });
};

const guestbookKey = (villaid: string) => ['guestbook-entries', villaid] as const;

export function useGuestbookEntries(villaid: string) {
  return useQuery({
    queryKey: guestbookKey(villaid),
    queryFn: () => guestbookApi.list(villaid),
    enabled: !!villaid,
    refetchInterval: 60_000,
  });
}

export function useSaveGuestbookContent(villaid: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, content }: { id: string; content: GuestbookContent }) =>
      guestbookApi.saveContent(villaid, id, content),
    onSettled: () => queryClient.invalidateQueries({ queryKey: guestbookKey(villaid) }),
  });
}

export function useCreateGuestbookEntry(villaid: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (entry: Omit<Create_GuestbookEntry_WC_MLS_XAction, 'villaid'>) =>
      guestbookApi.create({ ...entry, villaid }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: guestbookKey(villaid) }),
  });
}

export const useSpecialDiscounts = (villaid: string) => useQuery({
  queryKey: ['special-discounts', villaid],
  queryFn: () => specialDiscountsApi.list(villaid),
  enabled: !!villaid && authApi.isAuthenticated(),
});

export const useSaveSpecialDiscount = (villaid: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...fields }: Omit<Save_SpecialDiscount_WC_MLS_XAction, 'villaid'> & { id?: string }) =>
      specialDiscountsApi.save({ ...fields, villaid }, id),
    onSuccess: () => Promise.all([
      queryClient.invalidateQueries({ queryKey: ['special-discounts', villaid] }),
      queryClient.invalidateQueries({ queryKey: ['social-stays', villaid] }),
    ]),
  });
};

// Discount Codes hooks
export const useDiscountCodes = () => {
  return useQuery({
    queryKey: ['discount-codes'],
    queryFn: () => discountCodesApi.getCurrentVillaDiscountCodes(),
    enabled: (() => {
      // Only enable if user is authenticated and has villa data
      if (!authApi.isAuthenticated()) return false;
      const villaAdminUser = authApi.getCurrentVillaAdminUser();
      return !!(villaAdminUser && villaAdminUser.villa && villaAdminUser.villa.id);
    })(),
    retry: false, // Don't retry if user doesn't have villa data
    staleTime: 2 * 60 * 1000, // 2 minutes stale time
  });
};

export const useCreateDiscountCode = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (discountCodeData: Omit<Create_DiscountCode_WC_MLS_XAction, 'villaid'>) => 
      discountCodesApi.createCurrentVillaDiscountCode(discountCodeData),
    onSuccess: () => {
      // Invalidate and refetch discount codes
      queryClient.invalidateQueries({ queryKey: ['discount-codes'] });
    },
  });
};

export const useUpdateDiscountCodeStatus = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ discountCodeId, statusData }: { 
      discountCodeId: string; 
      statusData: Update_DiscountCodeStatus_WC_MLS_XAction 
    }) => discountCodesApi.updateDiscountCodeStatus(discountCodeId, statusData),
    onSuccess: () => {
      // Invalidate and refetch discount codes
      queryClient.invalidateQueries({ queryKey: ['discount-codes'] });
    },
  });
};

// Serviceable Items hooks
export const useServicableItems = (page = 0, size = 10) => {
  return useQuery({
    queryKey: ['servicable-items', page, size],
    queryFn: () => servicableItemsApi.getCurrentVillaServicableItems(page, size),
    enabled: (() => {
      // Only enable if user is authenticated and has villa data
      if (!authApi.isAuthenticated()) return false;
      const villaAdminUser = authApi.getCurrentVillaAdminUser();
      return !!(villaAdminUser && villaAdminUser.villa && villaAdminUser.villa.id);
    })(),
    retry: false, // Don't retry if user doesn't have villa data
    staleTime: 2 * 60 * 1000, // 2 minutes stale time
  });
};

export const useCreateServicableItem = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (servicableItemData: Omit<Create_ServiceableItem_WC_MLS_XAction, 'villaid'>) => 
      servicableItemsApi.createCurrentVillaServicableItem(servicableItemData),
    onSuccess: () => {
      // Invalidate and refetch serviceable items
      queryClient.invalidateQueries({ queryKey: ['servicable-items'] });
    },
  });
};

export const useUpdateServicableItem = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ servicableItemId, itemData }: {
      servicableItemId: string;
      itemData: Update_ServicableItem_WC_MLS_XAction
    }) => servicableItemsApi.updateServicableItem(servicableItemId, itemData),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['servicable-items'] });
    },
  });
};

export const useUpdateServicableItemStatus = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ servicableItemId, statusData }: { 
      servicableItemId: string; 
      statusData: Update_ServicableItemStatus_WC_MLS_XAction 
    }) => servicableItemsApi.updateServicableItemStatus(servicableItemId, statusData),
    onSuccess: () => {
      // Invalidate and refetch serviceable items
      queryClient.invalidateQueries({ queryKey: ['servicable-items'] });
    },
  });
};

export const useDeleteServicableItem = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (servicableItemId: string) => 
      servicableItemsApi.deleteServicableItem(servicableItemId),
    onSuccess: () => {
      // Invalidate and refetch serviceable items
      queryClient.invalidateQueries({ queryKey: ['servicable-items'] });
    },
  });
};

// Villa Facilities hooks
export const useVillaFacilityItems = () => {
  return useQuery({
    queryKey: ['villa-facility-items'],
    queryFn: () => villaFacilitiesApi.getCurrentVillaFacilityItems(),
    enabled: (() => {
      // Only enable if user is authenticated and has villa data
      if (!authApi.isAuthenticated()) return false;
      const villaAdminUser = authApi.getCurrentVillaAdminUser();
      return !!(villaAdminUser && villaAdminUser.villa && villaAdminUser.villa.id);
    })(),
    retry: false, // Don't retry if user doesn't have villa data
    staleTime: 2 * 60 * 1000, // 2 minutes stale time
  });
};

export const useAvailableVillaFacilities = () => {
  return useQuery({
    queryKey: ['available-villa-facilities'],
    queryFn: () => villaFacilitiesApi.getAvailableVillaFacilities(),
    staleTime: 5 * 60 * 1000, // 5 minutes stale time (these don't change often)
  });
};

export const useCreateVillaFacilityItem = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (facilityData: Create_VillaFacilityItem_WC_MLS_XAction) => 
      villaFacilitiesApi.createCurrentVillaFacilityItem(facilityData),
    onSuccess: () => {
      // Invalidate and refetch villa facility items
      queryClient.invalidateQueries({ queryKey: ['villa-facility-items'] });
    },
  });
};

// Villa Nearby Services hooks
export const useVillaNearbyServices = () => {
  return useQuery({
    queryKey: ['villa-nearby-services'],
    queryFn: () => villaNearbyServicesApi.getCurrentVillaNearbyServices(),
    enabled: (() => {
      // Only enable if user is authenticated and has villa data
      if (!authApi.isAuthenticated()) return false;
      const villaAdminUser = authApi.getCurrentVillaAdminUser();
      return !!(villaAdminUser && villaAdminUser.villa && villaAdminUser.villa.id);
    })(),
    retry: false, // Don't retry if user doesn't have villa data
    staleTime: 2 * 60 * 1000, // 2 minutes stale time
  });
};

export const useCreateVillaNearbyService = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (serviceData: Omit<Create_VillaNearbyService_WC_MLS_XAction, 'villaid'>) => 
      villaNearbyServicesApi.createCurrentVillaNearbyService(serviceData),
    onSuccess: () => {
      // Invalidate and refetch villa nearby services
      queryClient.invalidateQueries({ queryKey: ['villa-nearby-services'] });
    },
  });
};

export const useDeleteVillaNearbyService = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => villaNearbyServicesApi.deleteVillaNearbyService(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['villa-nearby-services'] });
    },
  });
};

// Property Galleries hooks
export const usePropertyGalleries = () => {
  const villaId = authApi.getCurrentVillaAdminUser()?.villa?.id;
  return useQuery({
    queryKey: ['property-galleries', villaId],
    queryFn: () => propertyGalleriesApi.getPropertyGalleries(villaId!),
    enabled: authApi.isAuthenticated() && !!villaId,
    select: (data) => ({
      ...data,
      galleries: data.galleries.map((gallery) => ({
        ...gallery,
        images: [...(gallery.images ?? [])].sort(
          (a, b) => (a.order ?? Number.MAX_SAFE_INTEGER) - (b.order ?? Number.MAX_SAFE_INTEGER)
        ),
      })),
    }),
    retry: false,
    staleTime: 2 * 60 * 1000,
  });
};

export const useCreatePropertyGallery = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (galleryData: Create_PropertyGallery_WC_MLS_XAction) =>
      propertyGalleriesApi.createCurrentVillaPropertyGallery(galleryData),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['property-galleries'] });
    },
  });
};

// Each photo needs a POST and a progress stream. Leave room for other API requests.
const MAX_GALLERY_UPLOADS = 2;

type GalleryUploadBatch<T extends UploadJob = UploadJob> = {
  galleryId: string;
  jobs: T[];
  updateJob: (id: string, changes: Partial<UploadJob>) => void;
};

async function runGalleryUploads<T extends UploadJob>(
  { jobs, updateJob }: GalleryUploadBatch<T>,
  concurrency: number,
  upload: (job: T) => Promise<UploadJob['result']>,
) {
  const queue = jobs.values();
  let failedCount = 0;
  const worker = async () => {
    for (const job of queue) {
      const stream = createUploadProgressSSE(job.id);
      try {
        updateJob(job.id, { status: 'uploading', stageMessage: 'Uploading photo' });
        stream.addListener(event => {
          // Only the POST response confirms that the transaction committed.
          if (event.stage === 'complete' || event.stage === 'error') return;
          updateJob(job.id, {
            progress: event.percentage ?? 0,
            stage: event.stage,
            stageMessage: event.message || getStageMessage(event.stage),
          });
        });
        // The first event may arrive only after the multipart request is received.
        void stream.connect().catch(() => {
          // Progress is optional. Continue waiting for the upload response.
        });
        const result = await upload(job);
        updateJob(job.id, { status: 'completed', progress: 100, stage: 'complete', result });
      } catch (error) {
        failedCount += 1;
        updateJob(job.id, {
          status: 'failed',
          stage: 'error',
          error: error instanceof Error ? error.message : 'Upload failed',
        });
      } finally {
        stream.disconnect();
      }
    }
  };

  await Promise.all(Array.from({ length: Math.min(concurrency, jobs.length) }, worker));
  return { failedCount };
}

export const useUploadGalleryImages = () => {
  const queryClient = useQueryClient();
  const villaId = authApi.getCurrentVillaAdminUser()?.villa?.id;

  return useMutation({
    // Release the batch's File references as soon as the upload panel closes.
    gcTime: 0,
    retry: false,
    mutationFn: (batch: GalleryUploadBatch) =>
      runGalleryUploads(batch, MAX_GALLERY_UPLOADS, job =>
        propertyGalleriesApi.uploadGalleryImages(batch.galleryId, job.file, job.description, job.id)
      ),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['property-galleries', villaId] }),
  });
};

export const useReorderGalleryImages = (galleryId: string) => {
  const queryClient = useQueryClient();
  const villaId = authApi.getCurrentVillaAdminUser()?.villa?.id;

  return useMutation({
    mutationFn: (body: Update_PropertyGalleryImageOrders_WC_MLS_XAction) =>
      propertyGalleriesApi.reorderGalleryImages(galleryId, body),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['property-galleries', villaId] }),
  });
};

export const useDeleteGalleryPhotos = (galleryId: string) => {
  const queryClient = useQueryClient();
  const villaId = authApi.getCurrentVillaAdminUser()?.villa?.id;

  return useMutation({
    mutationFn: async (ids: string[]) => {
      const failed: string[] = [];
      // Limit simultaneous storage deletes.
      for (let i = 0; i < ids.length; i += 4) {
        const batch = ids.slice(i, i + 4);
        const results = await Promise.allSettled(
          batch.map(id => propertyGalleriesApi.deleteGalleryImage(galleryId, id))
        );
        failed.push(...batch.filter((_, index) => results[index].status === 'rejected'));
      }
      return failed;
    },
    onSuccess: async (failed, ids) => {
      const removed = new Set(ids);
      failed.forEach(id => removed.delete(id));
      if (!removed.size) return;

      // Keep the grid and cover in sync without waiting for another gallery fetch.
      const queryKey = ['property-galleries', villaId];
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData<Get_VillaPropertyGalleries_WC_MLS_XAction_Response>(queryKey, data =>
        data && {
          ...data,
          galleries: data.galleries.map(gallery => gallery.id === galleryId
            ? { ...gallery, images: gallery.images.filter(photo => !removed.has(photo.id)) }
            : gallery
          ),
        }
      );
    },
  });
};

export const useDeleteGalleryImage = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ galleryId, imageId }: { galleryId: string; imageId: string }) =>
      propertyGalleriesApi.deleteGalleryImage(galleryId, imageId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['property-galleries'] });
    },
  });
};

export const useDeletePropertyGallery = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (galleryId: string) => propertyGalleriesApi.deletePropertyGallery(galleryId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['property-galleries'] });
    },
  });
};

export const useReorderPropertyGalleries = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (reorderData: Update_PropertyGalleryOrders_WC_MLS_XAction) =>
      propertyGalleriesApi.reorderPropertyGalleries(reorderData),
    onSuccess: () => {
      return queryClient.invalidateQueries({ queryKey: ['property-galleries'] });
    },
  });
};

// Villa Rate Plans hooks
export const useVillaRatePlans = () => {
  return useQuery({
    queryKey: ['villa-rate-plans'],
    queryFn: () => villaRatePlansApi.getCurrentVillaRatePlans(),
    enabled: (() => {
      // Only enable if user is authenticated and has villa data
      if (!authApi.isAuthenticated()) return false;
      const villaAdminUser = authApi.getCurrentVillaAdminUser();
      return !!(villaAdminUser && villaAdminUser.villa && villaAdminUser.villa.id);
    })(),
    retry: false, // Don't retry if user doesn't have villa data
    staleTime: 2 * 60 * 1000, // 2 minutes stale time
  });
};

export const useCreateVillaRatePlan = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (ratePlanData: Create_VillaRatePlan_WC_MLS_XAction) => 
      villaRatePlansApi.createCurrentVillaRatePlan(ratePlanData),
    onSuccess: () => {
      // Invalidate and refetch villa rate plans
      queryClient.invalidateQueries({ queryKey: ['villa-rate-plans'] });
    },
  });
};

export const useDeleteVillaRatePlan = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (ratePlanId: string) => 
      villaRatePlansApi.deleteVillaRatePlan(ratePlanId),
    onSuccess: () => {
      // Invalidate and refetch villa rate plans
      queryClient.invalidateQueries({ queryKey: ['villa-rate-plans'] });
    },
  });
};

// Parity Rates hooks
export const useParityRates = () => {
  return useQuery({
    queryKey: ['parity-rates'],
    queryFn: () => parityRatesApi.getParityRates(),
    enabled: authApi.isAuthenticated(),
    staleTime: 5 * 60 * 1000, // 5 minutes stale time
  });
};

export const useCreateParityRate = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (parityRateData: Create_ParityRate_WC_MLS_XAction) => 
      parityRatesApi.createParityRate(parityRateData),
    onSuccess: () => {
      // Invalidate and refetch parity rates
      queryClient.invalidateQueries({ queryKey: ['parity-rates'] });
    },
  });
};

// Re-export bulk delete hook
export { useBulkDelete } from './useBulkDelete';

// Property Rentables hooks
const rentableKey = () => ['property-rentables', authApi.getCurrentVillaAdminUser()?.villa?.id] as const;

export const usePropertyRentables = () => {
  return useQuery({
    queryKey: rentableKey(),
    queryFn: () => propertyRentablesApi.getCurrentVillaPropertyRentables(),
    enabled: (() => {
      if (!authApi.isAuthenticated()) return false;
      const villaAdminUser = authApi.getCurrentVillaAdminUser();
      return Boolean(villaAdminUser?.villa?.id);
    })(),
    retry: false,
    staleTime: 2 * 60 * 1000,
  });
};

export const useCreatePropertyRentable = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: Create_PropertyRentable_WC_API_XAction) =>
      propertyRentablesApi.createCurrentVillaPropertyRentable(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['property-rentables'] });
    },
  });
};

export const useUpdatePropertyRentable = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Update_PropertyRentable_WC_API_XAction }) =>
      propertyRentablesApi.updatePropertyRentable(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['property-rentables'] });
    },
  });
};

export const useReorderPropertyRentables = () => {
  const key = rentableKey();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: Update_PropertyRentableOrders_WC_API_XAction) =>
      propertyRentablesApi.reorderPropertyRentables(data),
    onSuccess: (_response, data) => {
      queryClient.setQueryData<PropertyRentable[]>(key, (rentables) =>
        rentables?.map((rentable) => ({
          ...rentable,
          order: data.idordermap[rentable.id] ?? rentable.order,
        }))
      );
      queryClient.invalidateQueries({ queryKey: ['property-rentables'] });
    },
  });
};

export const useDeletePropertyRentable = () => {
  const key = rentableKey();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (rentableId: string) =>
      propertyRentablesApi.deletePropertyRentable(rentableId),
    onSuccess: (_response, rentableId) => {
      queryClient.setQueryData<PropertyRentable[]>(key, (rentables) =>
        rentables?.filter((rentable) => rentable.id !== rentableId)
      );
      queryClient.invalidateQueries({ queryKey: ['property-rentables'] });
    },
  });
};

export const useUploadPropertyRentableGalleryImages = () => {
  const queryClient = useQueryClient();

  return useMutation({
    gcTime: 0,
    retry: false,
    mutationFn: (batch: GalleryUploadBatch<UploadJob & { imageOrder: number }> & { rentableId: string }) =>
      runGalleryUploads(batch, MAX_GALLERY_UPLOADS, async job => {
        await propertyRentablesApi.uploadGalleryImages(
          batch.rentableId, batch.galleryId, [job.file], job.id, job.imageOrder
        );
        return undefined;
      }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['property-rentables'] }),
  });
};

export const useReorderPropertyRentableGalleryImages = () => {
  const key = rentableKey();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      rentableId,
      galleryId,
      data,
    }: {
      rentableId: string;
      galleryId: string;
      data: Update_PropertyRentableGalleryImageOrders_WC_API_XAction;
    }) => propertyRentablesApi.reorderGalleryImages(rentableId, galleryId, data),
    onSuccess: (_response, { rentableId, galleryId, data }) => {
      queryClient.setQueryData<PropertyRentable[]>(key, (rentables) =>
        rentables?.map((rentable) =>
          rentable.id === rentableId && rentable.gallery?.id === galleryId
            ? {
                ...rentable,
                gallery: {
                  ...rentable.gallery,
                  images: rentable.gallery.images.map((galleryImage) => ({
                    ...galleryImage,
                    order: data.idordermap[galleryImage.id] ?? galleryImage.order,
                  })),
                },
              }
            : rentable
        )
      );
      queryClient.invalidateQueries({ queryKey: ['property-rentables'] });
    },
  });
};

export const useDeletePropertyRentableGalleryImages = () => {
  const queryClient = useQueryClient();

  return useMutation({
    retry: false,
    mutationFn: async ({ rentableId, galleryId, imageIds }: {
      rentableId: string;
      galleryId: string;
      imageIds: string[];
    }) => {
      const results = await Promise.allSettled(
        imageIds.map(imageId => propertyRentablesApi.deleteGalleryImage(rentableId, galleryId, imageId))
      );
      return imageIds.filter((_, index) => results[index].status === 'rejected');
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['property-rentables'] }),
  });
};
const chatKey = (villaid: string) => ['live-chat', villaid] as const;
const nextChatPage = (last: unknown[], pages: unknown[][]) =>
  last.length === 50 && pages.length < 200 ? pages.length : undefined;

export function useChatUnreadCount(villaid: string) {
  return useQuery({
    queryKey: [...chatKey(villaid), 'unread'],
    enabled: !!villaid,
    queryFn: ({ signal }) => chatApi.unreadCount(villaid, signal),
    retry: false,
    refetchInterval: 20000,
  });
}

export function useChatInbox(villaid: string) {
  return useInfiniteQuery({
    queryKey: [...chatKey(villaid), 'inbox'],
    enabled: !!villaid,
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) => chatApi.conversations(villaid, pageParam, signal),
    getNextPageParam: nextChatPage,
    retry: false,
    refetchInterval: 20000,
  });
}

export function useChatConversation(villaid: string, id: string) {
  return useQuery({
    queryKey: [...chatKey(villaid), 'conversation', id],
    enabled: !!villaid && !!id,
    queryFn: ({ signal }) => chatApi.conversation(villaid, id, signal),
    retry: false,
    refetchInterval: 20000,
  });
}

export function useChatThread(villaid: string, id: string) {
  const client = useQueryClient();
  const history = useInfiniteQuery({
    queryKey: [...chatKey(villaid), 'messages', id],
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) => chatApi.messages(villaid, id, pageParam, signal),
    getNextPageParam: nextChatPage,
    retry: false,
    refetchInterval: 15000,
  });
  const reply = useMutation({
    mutationFn: (text: string) => chatApi.reply(villaid, id, text),
    onSuccess: () => { void client.invalidateQueries({ queryKey: chatKey(villaid) }); },
  });
  const read = useMutation({
    mutationFn: () => chatApi.markRead(villaid, id),
    onSuccess: () => { void client.invalidateQueries({ queryKey: chatKey(villaid) }); },
  });
  return { history, reply, read };
}

// The top bar persists across routes, so one authenticated stream covers the whole admin app.
export function useChatEvents(villaid: string) {
  const client = useQueryClient();
  useEffect(() => {
    if (!villaid) return;
    const controller = new AbortController();
    const { signal } = controller;
    let retry: number;
    async function connect() {
      try {
        const stream = await chatApi.events(villaid, signal);
        const reader = stream.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        while (!signal.aborted) {
          const { value, done } = await reader.read();
          if (done) break;
          const lines = (buffer + decoder.decode(value, { stream: true })).split('\n');
          buffer = lines.pop() ?? '';
          if (lines.some(line => line.startsWith('data:'))) {
            void client.invalidateQueries({ queryKey: chatKey(villaid) });
          }
        }
      } catch {
        // The inbox refresh interval covers upstream and network interruptions.
      } finally {
        if (!signal.aborted) retry = window.setTimeout(connect, 3000);
      }
    }
    void connect();
    return () => { controller.abort(); clearTimeout(retry); };
  }, [client, villaid]);
}

export function useSocialHealth(villaid: string, poll = false) {
  const client = useQueryClient();
  const userid = authApi.getCurrentVillaAdminUser()?.id;
  const queryKey = ['social-health', villaid, userid];
  const summary = useQuery({
    queryKey, queryFn: () => socialHealthApi.get(villaid),
    enabled: !!villaid && !!userid && authApi.isAuthenticated(),
    retry: false, staleTime: 15000, refetchInterval: poll ? 60000 : false,
  });
  const check = useMutation({
    mutationFn: () => socialHealthApi.check(villaid), retry: false,
    onSuccess: async data => {
      await client.cancelQueries({ queryKey });
      client.setQueryData(queryKey, data);
      await client.invalidateQueries({ queryKey: ['social-accounts', villaid] });
    },
  });
  const read = useMutation({
    mutationFn: (ids: string[]) => socialHealthApi.read(villaid, ids), retry: false,
    onSettled: () => client.invalidateQueries({ queryKey }),
  });
  return { summary, check, read };
}

export const useSocialAccounts = (villaid: string) => useQuery({
  queryKey: ['social-accounts', villaid],
  queryFn: () => socialAccountsApi.list(villaid),
  enabled: !!villaid && authApi.isAuthenticated(),
  refetchOnWindowFocus: 'always',
});

export const useManageSocialAccounts = (villaid: string) => {
  const client = useQueryClient();
  const refresh = async () => {
    await Promise.all([
      client.invalidateQueries({ queryKey: ['social-accounts', villaid] }),
      client.invalidateQueries({ queryKey: ['social-health', villaid] }),
      client.invalidateQueries({ queryKey: ['social-insights', villaid] }),
      client.invalidateQueries({ queryKey: ['social-posts', villaid] }),
    ]);
  };
  const save = useMutation({
    mutationFn: (data: SaveSocialAccount) => socialAccountsApi.save(villaid, data),
    gcTime: 0,
    networkMode: 'always',
    retry: false,
    onSettled: refresh,
  });
  const disconnect = useMutation({
    mutationFn: (account: SocialAccount) => socialAccountsApi.disconnect(villaid, account),
    retry: false,
    onSettled: refresh,
  });
  return { save, disconnect };
};

const captionKeyQuery = (villaid: string) => ['social-caption-key', villaid];

export const useCaptionKey = (villaid: string) => useQuery({
  queryKey: captionKeyQuery(villaid),
  queryFn: () => socialCaptionsApi.status(villaid),
  enabled: !!villaid && authApi.isAuthenticated(),
  refetchOnWindowFocus: 'always',
  retry: false,
});

export function useManageCaptionKey(villaid: string, readKey: () => string) {
  const client = useQueryClient();
  const refresh = () => client.invalidateQueries({ queryKey: captionKeyQuery(villaid) });
  // Read the password input only for the request. Mutation variables contain just the key ID and version.
  const save = useMutation({
    mutationFn: (current: SocialCaptionKey) => socialCaptionsApi.save(villaid, current, readKey()),
    onSettled: refresh, retry: false, gcTime: 0, networkMode: 'always',
  });
  const remove = useMutation({
    mutationFn: (current: SocialCaptionKey) => socialCaptionsApi.remove(villaid, current),
    onSettled: refresh, retry: false, gcTime: 0, networkMode: 'always',
  });
  return { save, remove };
}

export function useInboxRecords(villaid: string) {
  const ownerid = authApi.getCurrentVillaAdminUser()?.id;
  const shared = {
    enabled: !!villaid && !!ownerid && authApi.isAuthenticated(),
    retry: false, gcTime: 0, refetchOnWindowFocus: false,
  };
  const posts = useQuery({
    ...shared, queryKey: ['social-inbox', villaid, ownerid, 'posts'],
    queryFn: ({ signal }) => socialInboxApi.posts(villaid, signal),
  });
  const inquiries = useQuery({
    ...shared, refetchInterval: 60_000, queryKey: ['social-inbox', villaid, ownerid, 'inquiries'],
    queryFn: ({ signal }) => socialInboxApi.inquiries(villaid, signal),
  });
  return { posts, inquiries };
}

export function useInquirySourcePosts(villaid: string, platform: SocialPlatform, direct: boolean,
  from: number, until: number, open: boolean) {
  const ownerid = authApi.getCurrentVillaAdminUser()?.id;
  return useInfiniteQuery({
    queryKey: ['social-posts', villaid, ownerid, 'inquiry-sources', platform, direct, from, until],
    queryFn: ({ pageParam, signal }) => socialInboxApi.sourcePosts(villaid, platform, direct, from, until, pageParam, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last, _pages, _param, params) =>
      last.after && !params.includes(last.after) ? last.after : undefined,
    enabled: open && !!villaid && !!ownerid && authApi.isAuthenticated(),
    retry: false, refetchOnWindowFocus: false,
  });
}

export function useInquirySourcePost(villaid: string, platform: SocialPlatform, id: string | null) {
  const ownerid = authApi.getCurrentVillaAdminUser()?.id;
  return useQuery({
    queryKey: ['social-posts', villaid, ownerid, 'inquiry-source', platform, id],
    queryFn: ({ signal }) => socialInboxApi.sourcePost(villaid, platform, id!, signal),
    enabled: !!id && !!villaid && !!ownerid && authApi.isAuthenticated(),
    retry: false, refetchOnWindowFocus: false,
  });
}

export function useInquiryReservations(villaid: string, term: string) {
  const ownerid = authApi.getCurrentVillaAdminUser()?.id;
  return useQuery({
    queryKey: ['inquiry-reservations', villaid, ownerid, term],
    queryFn: ({ signal }) => socialInboxApi.reservations(villaid, term, signal),
    enabled: !!villaid && !!ownerid && authApi.isAuthenticated() && term.length >= 2,
    retry: false, gcTime: 0,
  });
}

function indexPostOutcomes(rows: SocialPostOutcome[]) {
  const posts = new Map<string, OutcomeCounts>();
  const campaigns = new Map<string, OutcomeCounts>();
  for (const row of rows) {
    posts.set(row.platform + '/' + row.postid, row);
    if (row.campaignid) {
      const total = campaigns.get(row.campaignid) ?? { inquiries: 0, quoted: 0, bookings: 0 };
      total.inquiries += row.inquiries;
      total.quoted += row.quoted;
      total.bookings += row.bookings;
      campaigns.set(row.campaignid, total);
    }
  }
  return { posts, campaigns };
}

export function usePostOutcomes(villaid: string) {
  const ownerid = authApi.getCurrentVillaAdminUser()?.id;
  return useQuery({
    queryKey: ['social-posts', villaid, ownerid, 'outcomes'],
    queryFn: ({ signal }) => socialInboxApi.postOutcomes(villaid, signal),
    select: indexPostOutcomes, enabled: !!villaid && !!ownerid && authApi.isAuthenticated(), retry: false,
  });
}

export function useInquiryComparison(villaid: string, from: number, until: number) {
  const ownerid = authApi.getCurrentVillaAdminUser()?.id;
  return useQuery({
    queryKey: ['inquiry-comparison', villaid, ownerid, from, until],
    queryFn: ({ signal }) => socialInboxApi.comparison(villaid, from, until, signal),
    enabled: !!villaid && !!ownerid && authApi.isAuthenticated(), retry: false,
  });
}

export function useSaveInquiry(villaid: string) {
  const client = useQueryClient();
  const ownerid = authApi.getCurrentVillaAdminUser()?.id;
  const queryKey = ['social-inbox', villaid, ownerid, 'inquiries'];
  return useMutation({
    mutationFn: (request: SaveInquiry) => socialInboxApi.saveInquiry(villaid, request),
    retry: false, gcTime: 0, networkMode: 'always',
    onSuccess: async saved => {
      await client.cancelQueries({ queryKey });
      client.setQueryData<GuestInquiry[]>(queryKey, old =>
        [saved, ...(old ?? []).filter(item => item.threadkey !== saved.threadkey)]);
      void client.invalidateQueries({ queryKey: ['inquiry-comparison', villaid, ownerid] });
      void client.invalidateQueries({ queryKey: ['social-posts', villaid, ownerid, 'outcomes'] });
      void client.invalidateQueries({ queryKey });
      void client.invalidateQueries({ queryKey: ['social-health', villaid, ownerid] });
    },
    onError: () => { void client.invalidateQueries({ queryKey }); },
  });
}

export function useInquiryFollowup(villaid: string) {
  const client = useQueryClient();
  const ownerid = authApi.getCurrentVillaAdminUser()?.id;
  return useMutation({
    mutationFn: ({ item, action }: { item: GuestInquiry; action: FollowupAction }) =>
      socialInboxApi.followup(villaid, item, action),
    retry: false,
    onSettled: () => Promise.all([
      client.invalidateQueries({ queryKey: ['social-inbox', villaid, ownerid, 'inquiries'] }),
      client.invalidateQueries({ queryKey: ['social-health', villaid, ownerid] }),
    ]),
  });
}

export function useSocialInbox(villaid: string, sources: InboxSource[]) {
  const ownerid = authApi.getCurrentVillaAdminUser()?.id;
  return useQueries({
    queries: sources.map(source => ({
      queryKey: ['social-inbox', villaid, ownerid, source],
      queryFn: ({ signal }: { signal: AbortSignal }) => socialInboxApi.list(villaid, source, signal),
      enabled: !!villaid && !!ownerid && authApi.isAuthenticated(),
      retry: false, gcTime: 0, refetchOnWindowFocus: false, refetchOnReconnect: false,
    })),
  });
}

export function useInboxReply(villaid: string) {
  const client = useQueryClient();
  const ownerid = authApi.getCurrentVillaAdminUser()?.id;
  const quote = useMutation({
    mutationFn: ({ start, end }: { start: string; end: string }) => socialInboxApi.quote(villaid, start, end),
    retry: false, gcTime: 0, networkMode: 'always',
  });
  const suggest = useMutation({
    mutationFn: (request: InboxRequest) => socialInboxApi.suggest(villaid, request),
    retry: false, gcTime: 0, networkMode: 'always',
  });
  const reply = useMutation({
    mutationFn: (request: InboxReply) => socialInboxApi.reply(villaid, request),
    onSuccess: () => Promise.all([
      client.invalidateQueries({ queryKey: ['inquiry-comparison', villaid, ownerid] }),
      client.invalidateQueries({ queryKey: ['social-posts', villaid, ownerid, 'outcomes'] }),
      client.invalidateQueries({ queryKey: ['social-inbox', villaid, ownerid, 'inquiries'] }),
      client.invalidateQueries({ queryKey: ['social-health', villaid, ownerid] }),
    ]),
    retry: false, gcTime: 0, networkMode: 'always',
  });
  return { quote, suggest, reply };
}

export function usePerformanceRecommendations(villaid: string) {
  return useMutation({
    mutationFn: ({ request, signal }: { request: SocialRecommendationRequest; signal: AbortSignal }) =>
      socialCaptionsApi.recommendations(villaid, request, signal),
    retry: false, gcTime: 0, networkMode: 'always',
  });
}

export function useContentPlanner(villaid: string) {
  const client = useQueryClient();
  const ownerid = authApi.getCurrentVillaAdminUser()?.id;
  const generate = useMutation({
    mutationFn: ({ request, signal }: { request: SocialPlanRequest; signal: AbortSignal }) =>
      socialCaptionsApi.plan(villaid, request, signal),
    retry: false, gcTime: 0, networkMode: 'always',
  });
  const save = useMutation({
    mutationFn: (plan: SaveSocialPlan) => socialDraftsApi.fromPlan(villaid, plan),
    retry: false, gcTime: 0, networkMode: 'always',
    onSettled: () => Promise.all([
      client.invalidateQueries({ queryKey: ['social-drafts', villaid, ownerid] }),
      client.invalidateQueries({ queryKey: ['social-posts', villaid, ownerid, 'campaigns'] }),
      client.invalidateQueries({ queryKey: ['social-posts', villaid, ownerid], exact: true }),
    ]),
  });
  return { generate, save };
}

export function useGenerateCaptions(villaid: string) {
  return useMutation({
    mutationFn: ({ request, signal }: { request: CaptionRequest; signal: AbortSignal }) =>
      socialCaptionsApi.generate(villaid, request, signal),
    retry: false, gcTime: 0, networkMode: 'always',
  });
}

export function useSocialTemplates(villaid: string) {
  const client = useQueryClient();
  const ownerid = authApi.getCurrentVillaAdminUser()?.id;
  const queryKey = ['social-templates', villaid, ownerid];
  const refresh = () => client.invalidateQueries({ queryKey });
  const list = useQuery({
    queryKey, queryFn: () => socialTemplatesApi.list(villaid), retry: false,
    enabled: !!villaid && !!ownerid && authApi.isAuthenticated(),
  });
  const save = useMutation({
    mutationFn: (entry: SaveSocialTextTemplate) => socialTemplatesApi.save(villaid, entry),
    onSettled: refresh, retry: false,
  });
  const remove = useMutation({
    mutationFn: (entry: SocialTextTemplate) => socialTemplatesApi.remove(villaid, entry),
    onSettled: refresh, retry: false,
  });
  return { list, save, remove };
}

export function useSocialStudio(villaid: string, open: boolean) {
  const client = useQueryClient();
  const ownerid = authApi.getCurrentVillaAdminUser()?.id;
  const queryKey = ['social-studio', villaid, ownerid];
  const refresh = () => client.invalidateQueries({ queryKey });
  const list = useQuery({
    queryKey, queryFn: () => socialStudioApi.list(villaid), retry: false,
    enabled: open && !!villaid && !!ownerid && authApi.isAuthenticated(),
  });
  const save = useMutation({
    mutationFn: (design: Parameters<typeof socialStudioApi.save>[1]) => socialStudioApi.save(villaid, design),
    onSettled: refresh, retry: false,
  });
  const remove = useMutation({
    mutationFn: (design: Parameters<typeof socialStudioApi.remove>[1]) => socialStudioApi.remove(villaid, design),
    onSettled: refresh, retry: false,
  });
  const brand = useMutation({
    mutationFn: (fields: Parameters<typeof socialStudioApi.brand>[1]) => socialStudioApi.brand(villaid, fields),
    onSettled: refresh, retry: false,
  });
  return { list, save, remove, brand };
}

export function useSocialMusic(villaid: string) {
  const client = useQueryClient();
  const queryKey = ['social-music', villaid, authApi.getCurrentVillaAdminUser()?.id];
  const refresh = () => client.invalidateQueries({ queryKey });
  const library = useQuery({
    queryKey, queryFn: () => socialMusicApi.list(villaid), retry: false,
    enabled: !!villaid && authApi.isAuthenticated(),
  });
  const save = useMutation({
    mutationFn: (track: Parameters<typeof socialMusicApi.save>[1]) => socialMusicApi.save(villaid, track),
    onSuccess: refresh,
  });
  const remove = useMutation({
    mutationFn: (id: string) => socialMusicApi.remove(villaid, id),
    onSuccess: refresh,
  });
  return { library, save, remove };
}

export function useSocialCampaigns(villaid: string) {
  const client = useQueryClient();
  const ownerid = authApi.getCurrentVillaAdminUser()?.id;
  const key = ['social-posts', villaid, ownerid, 'campaigns'];
  const list = useQuery({
    queryKey: key, queryFn: () => socialCampaignsApi.list(villaid), retry: false,
    enabled: !!villaid && !!ownerid && authApi.isAuthenticated(),
  });
  const save = useMutation({
    mutationFn: (entry: SaveSocialCampaign) => socialCampaignsApi.save(villaid, entry),
    onSettled: () => client.invalidateQueries({ queryKey: key }), retry: false,
  });
  const assign = useMutation({
    mutationFn: ({ post, campaignid }: { post: SocialPost; campaignid: string | null }) =>
      socialCampaignsApi.assign(villaid, post, campaignid),
    onSettled: () => client.invalidateQueries({ queryKey: ['social-posts', villaid, ownerid] }), retry: false,
  });
  return { list, save, assign };
}

export function useSocialDrafts(villaid: string) {
  const client = useQueryClient();
  const ownerid = authApi.getCurrentVillaAdminUser()?.id;
  const queryKey = ['social-drafts', villaid, ownerid];
  const refresh = () => Promise.all([
    client.invalidateQueries({ queryKey }),
    client.invalidateQueries({ queryKey: ['social-posts', villaid, ownerid, 'campaigns'] }),
  ]);
  const list = useQuery({
    queryKey, queryFn: () => socialDraftsApi.list(villaid), retry: false,
    enabled: !!villaid && !!ownerid && authApi.isAuthenticated(),
  });
  const save = useMutation({
    mutationFn: (draft: SaveSocialDraft) => socialDraftsApi.save(villaid, draft),
    onSettled: refresh, retry: false,
  });
  const remove = useMutation({
    mutationFn: (draft: SavedSocialDraft) => socialDraftsApi.remove(villaid, draft),
    onSettled: refresh, retry: false,
  });
  const duplicate = useMutation({
    mutationFn: (source: DuplicateSocialSource) => socialDraftsApi.duplicate(villaid, source),
    onSettled: refresh, retry: false,
  });
  return { list, save, remove, duplicate };
}

export function useSocialHistory(villaid: string, id: string, platform: SocialPlatform) {
  const ownerid = authApi.getCurrentVillaAdminUser()?.id;
  return useQuery({
    queryKey: ['social-posts', villaid, ownerid, 'history', id, platform],
    queryFn: ({ signal }) => socialPostsApi.history(villaid, id, platform, signal),
    enabled: !!villaid && !!ownerid && !!id && authApi.isAuthenticated(),
    retry: false,
    staleTime: 60_000,
  });
}

export function usePostingTimes(villaid: string) {
  const ownerid = authApi.getCurrentVillaAdminUser()?.id;
  return useQuery({
    queryKey: ['social-posts', villaid, ownerid, 'posting-times'],
    queryFn: ({ signal }) => socialPostsApi.postingTimes(villaid, signal),
    enabled: !!villaid && !!ownerid && authApi.isAuthenticated(),
    retry: false,
    staleTime: 5 * 60_000,
  });
}

export function useSocialStays(villaid: string, enabled = true) {
  const ownerid = authApi.getCurrentVillaAdminUser()?.id;
  return useQuery({
    queryKey: ['social-stays', villaid, ownerid],
    queryFn: ({ signal }) => socialPostsApi.stays(villaid, signal),
    enabled: enabled && !!villaid && !!ownerid && authApi.isAuthenticated(),
    staleTime: 30_000,
    refetchInterval: 60_000,
    retry: false,
  });
}

export function useSocialConversions(villaid: string, from: number, until: number) {
  const ownerid = authApi.getCurrentVillaAdminUser()?.id;
  return useQuery({
    queryKey: ['social-posts', villaid, ownerid, 'conversions', from, until],
    queryFn: ({ signal }) => socialPostsApi.conversions(villaid, from, until, signal),
    enabled: !!villaid && !!ownerid && authApi.isAuthenticated(),
    retry: false,
    refetchOnWindowFocus: false,
  });
}

export function useDirectSocialPosts(villaid: string, platform: SocialPlatform, accountid: string | null,
  from: number, until: number, enabled: boolean) {
  const ownerid = authApi.getCurrentVillaAdminUser()?.id;
  return useInfiniteQuery({
    queryKey: ['social-posts', villaid, ownerid, 'direct', platform, accountid, from, until],
    enabled: enabled && !!accountid && !!villaid && !!ownerid && authApi.isAuthenticated(),
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) => socialPostsApi.direct(villaid, platform, from, until, pageParam, signal),
    getNextPageParam: (last, _pages, _param, params) =>
      last.after && !params.includes(last.after) ? last.after : undefined,
    retry: false,
    refetchOnWindowFocus: false,
    staleTime: 60_000,
  });
}

export function useSocialAnalytics(villaid: string, from: number, until: number) {
  const ownerid = authApi.getCurrentVillaAdminUser()?.id;
  return useQuery({
    queryKey: ['social-posts', villaid, ownerid, 'analytics', from, until],
    queryFn: ({ signal }) => socialPostsApi.analytics(villaid, from, until, signal),
    enabled: !!villaid && !!ownerid && authApi.isAuthenticated(),
    retry: false,
    refetchOnWindowFocus: false,
  });
}

export function useSocialInsights(villaid: string, destinations: { id: string; platform: SocialPlatform }[]) {
  const ownerid = authApi.getCurrentVillaAdminUser()?.id;
  return useQueries({
    queries: destinations.map(({ id, platform }) => ({
      queryKey: ['social-insights', villaid, ownerid, id, platform],
      queryFn: ({ signal }: { signal: AbortSignal }) => socialPostsApi.insights(villaid, id, platform, signal),
      enabled: !!villaid && !!ownerid && authApi.isAuthenticated(),
      retry: false,
      refetchOnWindowFocus: false,
      staleTime: 60_000,
    })),
  });
}

export function useSocialCalendar(villaid: string, from: number, until: number) {
  const ownerid = authApi.getCurrentVillaAdminUser()?.id;
  return useQuery({
    queryKey: ['social-posts', villaid, ownerid, 'calendar', from, until],
    queryFn: () => socialPostsApi.calendar(villaid, from, until),
    enabled: !!villaid && !!ownerid && authApi.isAuthenticated(),
    retry: false,
    refetchInterval: query => query.state.data?.some(post =>
      (post.scheduledat != null && post.startedat == null && post.cancelledat == null) ||
      [post.instagramstatus, post.facebookstatus].some(status => status === 'SENDING' || status === 'PROCESSING')
    ) ? 15_000 : false,
  });
}

export function useMediaUsage(villaid: string) {
  const ownerid = authApi.getCurrentVillaAdminUser()?.id;
  return useQuery({
    queryKey: ['social-posts', villaid, ownerid, 'media-usage'],
    queryFn: ({ signal }) => socialPostsApi.mediaUsage(villaid, signal),
    enabled: !!villaid && !!ownerid && authApi.isAuthenticated(),
    retry: false,
    staleTime: 30_000,
    refetchInterval: 60_000,
  });
}

export const useSocialPosts = (villaid: string, userid: string) => useQuery({
  queryKey: ['social-posts', villaid, userid],
  queryFn: () => socialPostsApi.list(villaid),
  enabled: !!villaid && !!userid && authApi.isAuthenticated(),
  refetchInterval: query => query.state.data?.posts.some(post =>
    [post.instagramstatus, post.facebookstatus].some(status => status === 'PROCESSING' || status === 'SENDING')
  ) ? 10_000 : query.state.data?.scheduled?.length ? 15_000 : false,
});

export const useReviewSocialPost = (villaid: string) => useMutation({
  mutationFn: (draft: SocialPostDraft) => socialPostsApi.review(villaid, draft),
  retry: false,
});

export const usePublishSocialPost = (villaid: string) => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, video, scheduledat, draft, verifiedabsent }: {
      id: string; video?: File; scheduledat?: number; draft?: SavedSocialDraft; verifiedabsent?: boolean;
    }) => {
      const post = await socialPostsApi.publish(villaid, id, video, scheduledat, verifiedabsent);
      if (post.id !== id || post.approvedat == null) throw new Error('Approval could not be confirmed.');
      // Cleanup must never turn a confirmed approval into an invitation to submit twice.
      if (draft) {
        const results = [post.instagramstatus, post.facebookstatus].filter(Boolean);
        if (post.instagramresolution !== 'READY' && !draft.postchange && results.length && results.every(status => status === 'FAILED')) {
          return { post, draftNotice: ' Delivery failed. Your saved draft is still available.' };
        }
        try {
          await socialDraftsApi.remove(villaid, draft);
        } catch {
          return { post, draftNotice: ' Could not confirm draft removal. Check Drafts before reusing it.' };
        } finally {
          void client.invalidateQueries({ queryKey: ['social-drafts', villaid] });
        }
      }
      return { post, draftNotice: '' };
    },
    retry: false,
    onSettled: () => Promise.all([
      client.invalidateQueries({ queryKey: ['social-posts', villaid] }),
      client.invalidateQueries({ queryKey: ['social-health', villaid] }),
    ]),
  });
};

export function useStoryHandoff(villaid: string, id: string) {
  const client = useQueryClient();
  const video = useMutation({
    mutationFn: () => socialPostsApi.storyVideo(villaid, id), retry: false, gcTime: 0,
  });
  const finish = useMutation({
    mutationFn: ({ version, shared }: { version: number; shared: boolean }) =>
      socialPostsApi.finishStory(villaid, id, version, shared),
    retry: false,
    onSettled: () => Promise.all([
      client.invalidateQueries({ queryKey: ['social-posts', villaid] }),
      client.invalidateQueries({ queryKey: ['social-health', villaid] }),
    ]),
  });
  return { video, finish };
}

export function useConfirmDelivery(villaid: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, version, platform }: { id: string; version: number; platform: SocialPlatform }) =>
      socialPostsApi.confirmDelivery(villaid, id, version, platform),
    retry: false,
    onSettled: () => Promise.all([
      client.invalidateQueries({ queryKey: ['social-posts', villaid] }),
      client.invalidateQueries({ queryKey: ['social-health', villaid] }),
    ]),
  });
}

export const useChangeSocialSchedule = (villaid: string) => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (change: ScheduleChange) => socialPostsApi.changeSchedule(villaid, change),
    retry: false,
    onSettled: () => Promise.all([
      client.invalidateQueries({ queryKey: ['social-posts', villaid] }),
      client.invalidateQueries({ queryKey: ['social-health', villaid] }),
    ]),
  });
};

export function useChannelFeeds(villaid: string) {
  return useQuery({
    queryKey: ['channel-feeds', villaid],
    queryFn: () => channelFeedsApi.list(villaid),
    enabled: !!villaid,
    refetchInterval: 60_000,
  });
}
