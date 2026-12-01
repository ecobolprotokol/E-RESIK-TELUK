import { describe, expect, it } from "vitest";
import {
  createTariffProposalSchema,
  decideTariffSchema,
} from "./tariff-schemas";

const validProposal = {
  categoryId: "550e8400-e29b-41d4-a716-446655440000",
  regionId: null,
  amountRupiah: 25_000,
  effectiveFrom: "2027-01-01",
  legalBasis: "Peraturan Kelurahan 1/2027",
};

describe("tariff schemas", () => {
  it("accepts integer Rupiah and a valid effective date", () => {
    expect(createTariffProposalSchema.safeParse(validProposal).success).toBe(
      true,
    );
  });

  it.each([0, -1, 25_000.5, 2_147_483_648])(
    "rejects an invalid tariff amount: %s",
    (amountRupiah) => {
      expect(
        createTariffProposalSchema.safeParse({
          ...validProposal,
          amountRupiah,
        }).success,
      ).toBe(false);
    },
  );

  it("requires a reason for both approval and rejection", () => {
    expect(
      decideTariffSchema.safeParse({
        id: "550e8400-e29b-41d4-a716-446655440000",
        status: "disetujui",
        reason: "Sesuai dasar hukum",
      }).success,
    ).toBe(true);
    expect(
      decideTariffSchema.safeParse({
        id: "550e8400-e29b-41d4-a716-446655440000",
        status: "ditolak",
        reason: " ",
      }).success,
    ).toBe(false);
  });
});
