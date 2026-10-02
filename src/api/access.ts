import { apiFetch } from './client';

export interface SecurityDashboard {
  totalEvents: number;
  allowedEvents: number;
  deniedEvents: number;
  openIncidents: number;
  activePeople: number;
}

export interface AccessEvent {
  id: string;
  subjectType: string;
  subjectName: string;
  identifier: string;
  apartmentCode: string | null;
  accessMethod: string;
  direction: 'IN' | 'OUT';
  decision: 'ALLOWED' | 'DENIED';
  note: string | null;
  occurredAt: string;
}

export interface SecurityResident {
  id: string;
  fullName: string;
  idCard: string;
  block: string;
  apartmentCode: string;
  phone: string | null;
  status: string;
  verificationStatus: string;
}

export interface SecurityVehicle {
  id: string;
  licensePlate: string;
  vehicleType: string;
  brand: string | null;
  color: string | null;
  ownerName: string;
  apartmentCode: string;
  status: string;
  createdAt: string;
  licensePlateColor: 'WHITE' | 'YELLOW' | 'BLUE' | 'RED' | null;
}

export interface SecurityVisitor {
  id: string;
  visitorName: string;
  phone: string;
  apartmentCode: string;
  visitDate: string | null;
  purpose: string;
  accessCode: string;
  orderCode: string | null;
  status: string;
  createdAt: string;
}

export interface SecurityDeliveryInput {
  apartmentCode: string;
  shipperName: string;
  shipperPhone: string;
  orderCode: string | null;
}

export interface SecurityDeliveryActionInput {
  action: 'HOLD' | 'HANDOVER';
  recipientIdCard?: string | null;
}

export interface VerifyAccessInput {
  subjectType: string;
  subjectName: string;
  identifier: string;
  apartmentCode: string;
  accessMethod: string;
  direction: 'IN' | 'OUT';
  decision: 'ALLOWED' | 'DENIED';
  note: string;
}

export interface SecurityIncident {
  id: string;
  title: string;
  incidentType: string;
  severity: string;
  location: string;
  description: string;
  status: 'OPEN' | 'INVESTIGATING' | 'RESOLVED' | 'DISMISSED';
  createdAt: string;
  updatedAt: string;
}

export interface CreateIncidentInput {
  title: string;
  incidentType: string;
  severity: string;
  location: string;
  description: string;
}

/** POST /access/security/gate/scan — tu choi KHONG phai loi HTTP, luon 200 kem ly do. */
export interface GateScanResult { allowed: boolean; reason: string | null; fullName: string | null; apartmentCode: string | null }
export interface InsideVisitor { code: string; fullName: string; apartmentCode: string | null; enteredAt: string; validTo: string | null; overdue: boolean }

export const accessApi = {
  dashboard: () => apiFetch<SecurityDashboard>('/access/security/dashboard'),
  events: (query = '') => apiFetch<AccessEvent[]>(`/access/security/access-events${query ? `?query=${encodeURIComponent(query)}` : ''}`),
  residents: (query: string) => apiFetch<SecurityResident[]>(`/access/security/residents?query=${encodeURIComponent(query)}`),
  vehicles: (query: string) => apiFetch<SecurityVehicle[]>(`/access/security/vehicles?query=${encodeURIComponent(query)}`),
  visitors: (query: string, kind: 'ALL' | 'VISITOR' | 'SHIPPER' = 'ALL') => apiFetch<SecurityVisitor[]>(`/access/security/visitors?kind=${kind}&query=${encodeURIComponent(query)}`),
  createDelivery: (input: SecurityDeliveryInput) => apiFetch<SecurityVisitor>('/access/security/deliveries', { method: 'POST', body: input }),
  deliveries: () => apiFetch<SecurityVisitor[]>('/access/security/deliveries'),
  updateDelivery: (id: string, input: SecurityDeliveryActionInput) => apiFetch<SecurityVisitor>(`/access/security/deliveries/${id}`, { method: 'PATCH', body: input }),
  verify: (input: VerifyAccessInput) => apiFetch<AccessEvent>('/access/security/access-events/verify', { method: 'POST', body: input }),
  incidents: () => apiFetch<SecurityIncident[]>('/access/security/incidents'),
  createIncident: (input: CreateIncidentInput) => apiFetch<SecurityIncident>('/access/security/incidents', { method: 'POST', body: input }),
  updateIncident: (id: string, status: SecurityIncident['status']) => apiFetch<SecurityIncident>(`/access/security/incidents/${id}`, { method: 'PATCH', body: { status } }),
  gateScan: (code: string, direction: 'IN' | 'OUT') => apiFetch<GateScanResult>('/access/security/gate/scan', { method: 'POST', body: { code, direction, gate: 'CONG_CHINH' } }),
  gateInside: () => apiFetch<InsideVisitor[]>('/access/security/gate/inside'),
};
