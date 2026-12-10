"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Appointment, ID } from "@/lib/types";

export type AppointmentDraft = Partial<Pick<Appointment, "type" | "enquiryId" | "projectId" | "customerId" | "employeeIds" | "location" | "title" | "start">>;

interface UIState {
  sidebarCollapsed: boolean;
  mobileNav: boolean;
  searchOpen: boolean;
  newEnquiry: boolean;
  newCustomer: boolean;
  newTask: { open: boolean; projectId?: ID; enquiryId?: ID };
  newAppointment: { open: boolean; draft?: AppointmentDraft };
  set: (p: Partial<Omit<UIState, "set">>) => void;
}

export const useUI = create<UIState>()(
  persist(
    (set) => ({
      sidebarCollapsed: false,
      mobileNav: false,
      searchOpen: false,
      newEnquiry: false,
      newCustomer: false,
      newTask: { open: false },
      newAppointment: { open: false },
      set: (p) => set(p),
    }),
    { name: "yp-ui", partialize: (s) => ({ sidebarCollapsed: s.sidebarCollapsed }) },
  ),
);
