import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";

export type PlatformSettings = {
  platformName: string;
  supportEmail: string;
  allowRegistrations: boolean;
  maintenanceMode: boolean;
};

export const DEFAULT_PLATFORM_SETTINGS: PlatformSettings = {
  platformName: "SentriX",
  supportEmail: "support@sentrix.local",
  allowRegistrations: true,
  maintenanceMode: false,
};

const SETTINGS_KEY = "platform";

export async function getPlatformSettings(): Promise<PlatformSettings> {
  const row = await prisma.platformSetting.findUnique({ where: { key: SETTINGS_KEY } });
  if (!row) return DEFAULT_PLATFORM_SETTINGS;
  return { ...DEFAULT_PLATFORM_SETTINGS, ...(row.value as Partial<PlatformSettings>) };
}

export async function savePlatformSettings(settings: PlatformSettings): Promise<void> {
  const value = settings as unknown as Prisma.InputJsonValue;
  await prisma.platformSetting.upsert({
    where: { key: SETTINGS_KEY },
    update: { value },
    create: { key: SETTINGS_KEY, value },
  });
}
