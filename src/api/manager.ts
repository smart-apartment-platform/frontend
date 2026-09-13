import { apiFetch } from './client';

export interface ManagerOverview {
  residentCount: number;
  pendingVisitors: number;
  openRequests: number;
  activeFacilities: number;
  generalNotifications: number;
}

/** Tien tu billing-service la VND day du, khong phai gia tri hien thi theo nghin. */
export interface ManagerRevenueSummary {
  totalInvoices: number;
  paidInvoices: number;
  unpaidInvoices: number;
  processingInvoices: number;
  overdueInvoices: number;
  cancelledInvoices: number;
  billedAmount: number;
  collectedAmount: number;
  outstandingAmount: number;
}

export type ManagerVisitorStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED' | 'USED';
export interface ManagerVisitor {
  id: string;
  name: string;
  phone: string;
  apartmentCode: string;
  date: string | null;
  purpose: string;
  status: ManagerVisitorStatus;
  code: string;
  orderCode: string | null;
  createdAt: string;
}

export type ManagerRequestStatus = 'NEW' | 'PROCESSING' | 'DONE' | 'CANCELLED';
export interface ManagerRequest {
  id: string;
  title: string;
  category: string;
  detail: string | null;
  apartmentCode: string;
  createdAt: string;
  updatedAt: string;
  status: ManagerRequestStatus;
}

export type ManagerBookingStatus = 'PENDING' | 'CONFIRMED' | 'CANCELLED';
export interface ManagerBooking {
  id: string;
  facilityId: string;
  userId: string;
  facility: string;
  apartmentCode: string;
  date: string;
  startTime: string;
  endTime: string;
  status: ManagerBookingStatus;
  createdAt: string;
}

export type NotificationAudience = 'GENERAL' | 'PERSONAL';
export interface ManagerNotificationInput {
  audience: NotificationAudience;
  userId?: string;
  apartmentCode?: string;
  title: string;
  content: string;
  type: string;
}

export const managerApi = {
  overview: () => apiFetch<ManagerOverview>('/residence/resident/admin/overview'),
  revenue: () => apiFetch<ManagerRevenueSummary>('/billing/invoices/summary'),
  visitors: () => apiFetch<ManagerVisitor[]>('/residence/resident/admin/visitors'),
  updateVisitorStatus: (id: string, status: Exclude<ManagerVisitorStatus, 'PENDING' | 'USED'>) =>
    apiFetch<ManagerVisitor>(`/residence/resident/admin/visitors/${id}`, { method: 'PATCH', body: { status } }),
  requests: () => apiFetch<ManagerRequest[]>('/residence/resident/admin/requests'),
  updateRequestStatus: (id: string, status: ManagerRequestStatus) =>
    apiFetch<ManagerRequest>(`/residence/resident/admin/requests/${id}`, { method: 'PATCH', body: { status } }),
  bookings: () => apiFetch<ManagerBooking[]>('/residence/resident/admin/bookings'),
  updateBookingStatus: (id: string, status: ManagerBookingStatus) =>
    apiFetch<ManagerBooking>(`/residence/resident/admin/bookings/${id}`, { method: 'PATCH', body: { status } }),
  createNotification: (input: ManagerNotificationInput) =>
    apiFetch('/residence/resident/admin/notifications', { method: 'POST', body: input }),
};
