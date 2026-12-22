import { describe, expect, it } from 'vitest'
import { toMerchantKey } from '@/lib/money/merchant-key'

describe('toMerchantKey', () => {
    it('lowercases and drops digits', () => {
        expect(toMerchantKey('CONTINENTE MODELO 1234', null)).toBe('continente modelo')
    })

    it('strips accents', () => {
        expect(toMerchantKey('Café Açoriano', null)).toBe('cafe acoriano')
    })

    it('falls back to the description when the counterparty is null or blank', () => {
        expect(toMerchantKey(null, 'Pingo Doce Lisboa')).toBe('pingo doce lisboa')
        expect(toMerchantKey('   ', 'Pingo Doce Lisboa')).toBe('pingo doce lisboa')
    })

    it('drops card payment noise tokens', () => {
        expect(toMerchantKey(null, 'COMPRA 4521 PINGO DOCE LISBOA')).toBe('pingo doce lisboa')
    })

    it('returns an empty key when only noise is left', () => {
        expect(toMerchantKey('TRF 123456', null)).toBe('')
    })
})
