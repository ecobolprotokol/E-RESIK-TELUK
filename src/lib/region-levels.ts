export const regionLevels = ["rw", "rt", "blok"] as const;

export type RegionLevel = (typeof regionLevels)[number];

export const regionLevelLabels: Record<RegionLevel, string> = {
  rw: "RW",
  rt: "RT",
  blok: "Blok",
};
