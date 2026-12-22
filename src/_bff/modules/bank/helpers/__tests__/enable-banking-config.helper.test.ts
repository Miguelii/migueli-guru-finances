import { createPrivateKey, generateKeyPairSync } from 'node:crypto'
import { afterEach, describe, it, expect, vi } from 'vitest'
import {
    getEnableBankingConfig,
    toPrivateKeyPem,
} from '@/_bff/modules/bank/helpers/enable-banking-config.helper'
import { ClientEnv } from '@/env/client'
import { ServerEnv } from '@/env/server'
import { BankPurpose } from '@/types/BankConnection'

vi.mock('server-only', () => ({}))
vi.mock('@/env/server', () => ({ ServerEnv: {} }))
vi.mock('@/env/client', () => ({ ClientEnv: {} }))

const { privateKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    publicKeyEncoding: { type: 'spki', format: 'pem' },
})

const isParsable = (pem: string) => {
    try {
        createPrivateKey(pem)
        return true
    } catch {
        return false
    }
}

describe('toPrivateKeyPem', () => {
    it('should keep a well-formed multi-line PEM parsable', () => {
        expect(toPrivateKeyPem(privateKey)).toBe(privateKey)
    })

    it('should rebuild a single-line PEM with the line breaks stripped', () => {
        const singleLine = privateKey.replaceAll('\n', '')

        expect(isParsable(singleLine)).toBe(false)
        expect(toPrivateKeyPem(singleLine)).toBe(privateKey)
    })

    it('should rebuild a PEM with literal \\n sequences', () => {
        expect(toPrivateKeyPem(privateKey.replaceAll('\n', String.raw`\n`))).toBe(privateKey)
    })

    it('should decode a base64-encoded PEM', () => {
        expect(toPrivateKeyPem(Buffer.from(privateKey).toString('base64'))).toBe(privateKey)
    })
})

describe('getEnableBankingConfig', () => {
    const emergencyFundEnv = {
        ENABLE_BANKING_APP_ID: 'app-id',
        ENABLE_BANKING_PRIVATE_KEY: privateKey,
        ENABLE_BANKING_ASPSP_NAME: 'Emergency Bank',
        ENABLE_BANKING_ASPSP_COUNTRY: 'PT',
    }

    const checkingEnv = {
        ENABLE_BANKING_CHECKING_ASPSP_NAME: 'Checking Bank',
        ENABLE_BANKING_CHECKING_ASPSP_COUNTRY: 'ES',
    }

    afterEach(() => {
        for (const key of [...Object.keys(emergencyFundEnv), ...Object.keys(checkingEnv)]) {
            Reflect.deleteProperty(ServerEnv, key)
        }
        Reflect.deleteProperty(ClientEnv, 'NEXT_PUBLIC_VERCEL_URL')
    })

    const setEnv = (env: Record<string, string>) => {
        Object.assign(ServerEnv, env)
        Object.assign(ClientEnv, { NEXT_PUBLIC_VERCEL_URL: 'https://wallet.test/' })
    }

    it('defaults to the emergency fund bank', () => {
        setEnv(emergencyFundEnv)

        expect(getEnableBankingConfig()).toMatchObject({
            aspspName: 'Emergency Bank',
            aspspCountry: 'PT',
        })
    })

    it('is disabled for the checking account while its bank is not configured', () => {
        setEnv(emergencyFundEnv)

        expect(getEnableBankingConfig(BankPurpose.Checking)).toBeNull()
    })

    it('uses the checking bank with the shared app credentials', () => {
        setEnv({ ...emergencyFundEnv, ...checkingEnv })

        expect(getEnableBankingConfig(BankPurpose.Checking)).toMatchObject({
            appId: 'app-id',
            aspspName: 'Checking Bank',
            aspspCountry: 'ES',
            appUrl: 'https://wallet.test',
        })
        expect(getEnableBankingConfig()?.aspspName).toBe('Emergency Bank')
    })
})
