import { z } from 'zod';
export const rechargeSchema=z.object({packageId:z.string().uuid(),method:z.enum(['bkash','nagad','rocket','manual']),senderNumber:z.string().min(8).max(20),transactionId:z.string().min(5).max(100)});
export const unlockSchema=z.object({profileId:z.string().uuid(),unlockType:z.enum(['details','biodata','pdf'])});
