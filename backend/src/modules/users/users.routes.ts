import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { conflict, notFound } from '../../lib/errors.js';
import { AuthenticatedRequest, requireAuth } from '../../middleware/auth.js';
import { asyncHandler, validateBody } from '../../middleware/validate.js';

const router = Router();
router.use(requireAuth);

const updateUserSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  email: z.string().trim().email().toLowerCase().optional(),
});

const safeSelect = {
  id: true,
  name: true,
  email: true,
  createdAt: true,
  updatedAt: true,
  settings: true,
};

router.get(
  '/me',
  asyncHandler(async (req, res) => {
    const { userId } = req as AuthenticatedRequest;
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: safeSelect,
    });
    if (!user) throw notFound('User not found');
    res.json({ user });
  })
);

router.put(
  '/me',
  validateBody(updateUserSchema),
  asyncHandler(async (req, res) => {
    const { userId } = req as AuthenticatedRequest;
    const { name, email } = req.body as z.infer<typeof updateUserSchema>;

    if (email) {
      const existing = await prisma.user.findFirst({
        where: { email, NOT: { id: userId } },
        select: { id: true },
      });
      if (existing) {
        throw conflict('Email is already in use by another account');
      }
    }

    const user = await prisma.user.update({
      where: { id: userId },
      data: {
        ...(name !== undefined ? { name } : {}),
        ...(email !== undefined ? { email } : {}),
      },
      select: safeSelect,
    });

    res.json({ user });
  })
);

export const usersRouter = router;
