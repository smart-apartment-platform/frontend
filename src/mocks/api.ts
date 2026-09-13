import { apiFetch } from '../api/client';
import { tatCaTrang, type Trang } from '../api/trang';

export interface HouseholdMember {
  id: string;
  name: string;
  relation: string; // "Chủ hộ", "Vợ", "Con", "Bố/Mẹ"
  dob: string;
  phone?: string;
  job?: string;
}

export interface Household {
  id: string;
  apartment: string;
  headName: string;
  moveInDate: string;
  status: 'APPROVED' | 'PENDING' | 'MOVED_OUT';
  members: HouseholdMember[];
}

export const api = {
  // --- Household API ---
  getHouseholds: async (): Promise<Household[]> => {
    return tatCaTrang<Household>((page, size) => 
      apiFetch<Trang<Household>>(`/residence/households?page=${page}&size=${size}`)
    );
  },
  createHousehold: async (data: Omit<Household, 'id'>): Promise<Household> => {
    return apiFetch<Household>('/residence/households', {
      method: 'POST',
      body: data
    });
  },
  updateHousehold: async (id: string, data: Partial<Omit<Household, 'id'>>): Promise<Household> => {
    return apiFetch<Household>(`/residence/households/${id}`, {
      method: 'PATCH',
      body: data
    });
  },
  deleteHousehold: async (id: string): Promise<void> => {
    return apiFetch<void>(`/residence/households/${id}`, { method: 'DELETE' });
  },
};

