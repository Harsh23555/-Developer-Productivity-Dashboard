import { ActivityType } from '@prisma/client';
import { prisma } from './prisma.js';

export interface LogActivityInput {
  userId: string;
  type: ActivityType;
  description: string;
  projectId?: string | null;
  taskId?: string | null;
}

export async function logActivity(input: LogActivityInput) {
  return prisma.activity.create({
    data: {
      userId: input.userId,
      type: input.type,
      description: input.description,
      projectId: input.projectId ?? null,
      taskId: input.taskId ?? null,
    },
  });
}

export function formatDurationCompact(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0) return `${minutes}m`;
  return `${seconds}s`;
}
