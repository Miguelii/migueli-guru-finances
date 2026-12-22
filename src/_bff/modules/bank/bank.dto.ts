import { z } from 'zod'
import { BankPurpose } from '@/types/BankConnection'

// Optional so existing callers (`bank.get()`) keep reading the emergency fund connection
export const bankPurposeInputSchema = z
    .object({ purpose: z.enum(BankPurpose).default(BankPurpose.EmergencyFund) })
    .optional()
