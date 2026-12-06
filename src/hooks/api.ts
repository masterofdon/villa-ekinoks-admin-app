import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { authApi, dashboardApi, villasApi, villaPricingApi, villaStatsApi, villaBookingsApi, discountCodesApi, servicableItemsApi, villaFacilitiesApi, villaNearbyServicesApi, propertyGalleriesApi, villaRatePlansApi, parityRatesApi, propertyRentablesApi } from '@/lib/services';
import type { 
  UpdateVillaRequest,
  VillaBookingsFilter,
  Create_DiscountCode_WC_MLS_XAction,
  Update_DiscountCodeStatus_WC_MLS_XAction,
  Create_ServiceableItem_WC_MLS_XAction,
  Update_ServicableItem_WC_MLS_XAction,
  Update_ServicableItemStatus_WC_MLS_XAction,
  Create_VillaFacilityItem_WC_MLS_XAction,
  Create_VillaNearbyService_WC_MLS_XAction,
  Create_PropertyGallery_WC_MLS_XAction,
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
    queryKey: ['currentUser'],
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
  return useQuery({
    queryKey: ['current-villa-pricing'],
    queryFn: villaPricingApi.getCurrentVillaPricing,
    retry: false, // Don't retry if user doesn't have villa data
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

// Villa Bookings hooks
export const useVillaBookings = (filter: Omit<VillaBookingsFilter, 'villaid'>) => {
  return useQuery({
    queryKey: ['villa-bookings', filter],
    queryFn: () => villaBookingsApi.getCurrentVillaBookings(filter),
    enabled: (() => {
      // Only enable if user is authenticated and has villa data
      if (!authApi.isAuthenticated()) return false;
      const villaAdminUser = authApi.getCurrentVillaAdminUser();
      return !!(villaAdminUser && villaAdminUser.villa && villaAdminUser.villa.id);
    })(),
    retry: false, // Don't retry if user doesn't have villa data
    staleTime: 1 * 60 * 1000, // 1 minute stale time
  });
};

export const useDeleteBooking = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => villaBookingsApi.deleteBooking(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['villa-bookings'] });
    },
  });
};

export const useCreateManualBooking = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (bookingData: Omit<Create_VillaBookingManual_WC_MLS_XAction, 'villaid'>) =>
      villaBookingsApi.createCurrentVillaManualBooking(bookingData),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['villa-bookings'] });
    },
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
  return useQuery({
    queryKey: ['property-galleries'],
    queryFn: () => propertyGalleriesApi.getCurrentVillaPropertyGalleries(),
    enabled: (() => {
      if (!authApi.isAuthenticated()) return false;
      const villaAdminUser = authApi.getCurrentVillaAdminUser();
      return !!(villaAdminUser && villaAdminUser.villa && villaAdminUser.villa.id);
    })(),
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

export const useUploadGalleryImages = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      galleryId,
      file,
      description,
      uploadId,
    }: {
      galleryId: string;
      file: File;
      description?: string;
      uploadId?: string;
    }) => {
      console.log(`React Query mutation called for gallery ${galleryId}, file ${file.name}, uploadId ${uploadId}`);
      return propertyGalleriesApi.uploadGalleryImages(galleryId, file, description, uploadId);
    },
    onSuccess: (data, variables) => {
      console.log(`Upload mutation successful for ${variables.file.name}:`, data);
      queryClient.invalidateQueries({ queryKey: ['property-galleries'] });
    },
    onError: (error, variables) => {
      console.error(`Upload mutation failed for ${variables.file.name}:`, error);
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
      queryClient.invalidateQueries({ queryKey: ['property-galleries'] });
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
export const usePropertyRentables = () => {
  return useQuery({
    queryKey: ['property-rentables'],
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
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: Update_PropertyRentableOrders_WC_API_XAction) =>
      propertyRentablesApi.reorderPropertyRentables(data),
    onSuccess: (_response, data) => {
      queryClient.setQueryData<PropertyRentable[]>(['property-rentables'], (rentables) =>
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
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (rentableId: string) =>
      propertyRentablesApi.deletePropertyRentable(rentableId),
    onSuccess: (_response, rentableId) => {
      queryClient.setQueryData<PropertyRentable[]>(['property-rentables'], (rentables) =>
        rentables?.filter((rentable) => rentable.id !== rentableId)
      );
      queryClient.invalidateQueries({ queryKey: ['property-rentables'] });
    },
  });
};

export const useUploadPropertyRentableGalleryImages = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      rentableId,
      galleryId,
      files,
    }: {
      rentableId: string;
      galleryId: string;
      files: File[];
    }) => propertyRentablesApi.uploadGalleryImages(rentableId, galleryId, files),
    onSuccess: (updatedRentable) => {
      queryClient.setQueryData<PropertyRentable[]>(['property-rentables'], (rentables) =>
        rentables?.map((rentable) =>
          rentable.id === updatedRentable.id ? updatedRentable : rentable
        )
      );
      queryClient.invalidateQueries({ queryKey: ['property-rentables'] });
    },
  });
};

export const useReorderPropertyRentableGalleryImages = () => {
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
      queryClient.setQueryData<PropertyRentable[]>(['property-rentables'], (rentables) =>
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

export const useDeletePropertyRentableGalleryImage = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      rentableId,
      galleryId,
      imageId,
    }: {
      rentableId: string;
      galleryId: string;
      imageId: string;
    }) => propertyRentablesApi.deleteGalleryImage(rentableId, galleryId, imageId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['property-rentables'] });
    },
  });
};