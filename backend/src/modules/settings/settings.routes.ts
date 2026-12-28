import { Router } from 'express';
import { ActivityType, ThemeMode } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { logActivity } from '../../lib/activity.js';
import { AuthenticatedRequest, requireAuth } from '../../middleware/auth.js';
import { asyncHandler, validateBody } from '../../middleware/validate.js';

const router = Router();
router.use(requireAuth);

const updateSettingsSchema = z.object({
  theme: z.nativeEnum(ThemeMode).optional(),
  dailyProductivityGoal: z.coerce.number().int().min(1).max(30).optional(),
  focusDurationMinutes: z.coerce.number().int().min(5).max(120).optional(),
  shortBreakMinutes: z.coerce.number().int().min(1).max(30).optional(),
  longBreakMinutes: z.coerce.number().int().min(5).max(60).optional(),
  notificationsEnabled: z.boolean().optional(),
});

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { userId } = req as AuthenticatedRequest;
    const settings = await prisma.userSettings.upsert({
      where: { userId },
      create: {
        userId,
        theme: ThemeMode.DARK,
        dailyProductivityGoal: 4,
        focusDurationMinutes: 25,
        shortBreakMinutes: 5,
        longBreakMinutes: 15,
        notificationsEnabled: true,
      },
      update: {},
    });

    res.json({ settings });
  })
);

router.put(
  '/',
  validateBody(updateSettingsSchema),
  asyncHandler(async (req, res) => {
    const { userId } = req as AuthenticatedRequest;
    const data = req.body as z.infer<typeof updateSettingsSchema>;

    const settings = await prisma.userSettings.upsert({
      where: { userId },
      create: {
        userId,
        theme: data.theme ?? ThemeMode.DARK,
        dailyProductivityGoal: data.dailyProductivityGoal ?? 4,
        focusDurationMinutes: data.focusDurationMinutes ?? 25,
        shortBreakMinutes: data.shortBreakMinutes ?? 5,
        longBreakMinutes: data.longBreakMinutes ?? 15,
        notificationsEnabled: data.notificationsEnabled ?? true,
      },
      update: {
        ...(data.theme !== undefined ? { theme: data.theme } : {}),
        ...(data.dailyProductivityGoal !== undefined ? { dailyProductivityGoal: data.dailyProductivityGoal } : {}),
        ...(data.focusDurationMinutes !== undefined ? { focusDurationMinutes: data.focusDurationMinutes } : {}),
        ...(data.shortBreakMinutes !== undefined ? { shortBreakMinutes: data.shortBreakMinutes } : {}),
        ...(data.longBreakMinutes !== undefined ? { longBreakMinutes: data.longBreakMinutes } : {}),
        ...(data.notificationsEnabled !== undefined ? { notificationsEnabled: data.notificationsEnabled } : {}),
      },
    });

    await logActivity({
      userId,
      type: ActivityType.SETTINGS_UPDATED,
      description: 'Updated workspace preferences and productivity targets',
    });

    res.json({ settings });
  })
);

export const settingsRouter = router;
