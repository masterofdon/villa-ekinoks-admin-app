# Bookings Management Feature

## Overview
The Bookings Management system allows villa administrators to view, filter, and manage all bookings for their villa. It includes both a list view and detailed booking pages.

## Components

### BookingsManagementPage
The main component for displaying and managing villa bookings. Supports both modal and navigation modes for viewing booking details.

**Props:**
- `mode?: 'modal' | 'navigation'` - Determines how booking details are displayed when a booking card is clicked
  - `'navigation'` (default): Navigates to a dedicated booking details page (`/bookings/[id]`)
  - `'modal'`: Shows booking details in an overlay within the same page

### BookingDetailsPage
A comprehensive view of a single booking with detailed information about the guest and payment.

**Props:**
- `booking: VillaBookingSummaryView` - The booking data to display
- `onBack: () => void` - Callback when the back button is clicked
- `onStatusChange?: (bookingId: string, newStatus: VillaBookingStatus) => void` - Optional callback for status changes
- `onEdit?: (bookingId: string) => void` - Optional callback for editing bookings

**Sections:**
1. **Left Section (Main Content):**
   - Booking Overview: Check-in/out dates, nights, guests
   - Guest Information: Primary guest and additional guests with their details
   - Payment Details: Accommodation payment, additional services, payment summary

2. **Right Section (Operations):**
   - Booking Status actions (Confirm, Reject, Cancel)
   - Management actions (Edit, Download, View Contract)
   - Booking information display

## Features

### Booking origin entry
When creating a manual booking or editing its origin in Booking Details, open the field to choose a saved origin for the current villa or type a new one. Typing narrows the suggestions. Saving a new origin makes it available in future dropdowns. Clear the field and save to remove an origin.

### 📋 Booking List
- Show bookings by earliest check-in first, then check-out and booking ID for ties. Sorting happens before pagination and applies to filtered results too.
- Show guest information, dates, status, and payment details
- Include additional services and their costs
- Display booking timestamps and IDs

### 🔍 Filtering System
- **Villa ID**: Automatically set to current user's villa (required)
- **Period** defaults to the current calendar year in Istanbul. Choose a calendar month, another year, or the past or next 3, 6, or 12 months. Both check-in and check-out must fall within the dates. Edit either date for a custom range or choose **All dates** to keep only the other filters.
- **Start Date**: Filter bookings by check-in date (optional, YYYYMMDD format)
- **End Date**: Filter bookings by check-out date (optional, YYYYMMDD format)
- **Booking origin** lists saved origins for the current villa, ignoring capitalization and blank entries. Selecting one matches the full origin alongside the date and guest filters. Choose **All origins** to remove only this filter.
- **Search Query**: Free text search across guest names, emails, and booking IDs (optional)
- **Pagination**: Configurable page size (5, 10, 20, 50 items per page)

### 📊 Booking Information Displayed
- Guest details (name, email, phone)
- Booking dates (check-in/check-out)
- Number of guests
- Booking status with color-coded badges
- Payment information (amount, currency, status)
- Additional services and their costs
- Creation and last update timestamps
- Booking ID for reference

### 🎨 Status Indicators
- **PENDING**: Yellow badge
- **CONFIRMED**: Green badge
- **CANCELLED**: Red badge
- **REJECTED**: Gray badge

## API Integration

### Endpoint
`GET /villa-bookings`

The dropdown loads its choices from `GET /villa-bookings/origins?villaid=…`. The response contains an alphabetical array of origins in `object`, independent of pagination and other filters.

### Parameters
- `villaid` (required): Villa ID
- `startdate` (optional): Start date in YYYYMMDD format
- `enddate` (optional): End date in YYYYMMDD format
- `query` (optional): Free text search
- `origin` (optional) filters by booking origin before pagination. The dropdown sends `originexact=true` for a case-insensitive full match. Other callers can omit this flag for a partial match.
- `page` (required): Page number
- `size` (required): Page size

### Response
Returns `PaginatedResponse<VillaBookingSummaryView>` containing:
- Booking data array
- Pagination metadata

## Navigation
The Bookings page is accessible from the main sidebar navigation with a book icon.

## Technical Implementation

### Components
- `BookingsManagementPage`: Main container component
- `BookingCard`: Individual booking display card
- `BookingsFilterForm`: Filter and search form
- `BookingStatusBadge`: Status indicator component
- `Pagination`: Page navigation component

### Hooks
- `useVillaBookings`: React Query hook for fetching bookings data
- Automatic villa ID detection from current user context

### Date Utilities
- `formatDisplayDate`: Format YYYYMMDD to readable date
- `formatDateTime`: Format timestamp to readable date/time
- `htmlDateToYYYYMMDD`: Convert HTML date input to API format
- `yyyymmddToHtmlDate`: Convert API date to HTML input format

## Usage
1. Navigate to "Bookings" from the sidebar
2. Use the filter form to narrow down results
3. View booking details in the card layout
4. Use pagination to navigate through results
5. Adjust page size as needed for optimal viewing
