export const customerStatuses = ["aktif", "nonaktif", "pindah"] as const;

export type CustomerStatus = (typeof customerStatuses)[number];

export const customerStatusLabels: Record<CustomerStatus, string> = {
  aktif: "Aktif",
  nonaktif: "Nonaktif",
  pindah: "Pindah",
};
