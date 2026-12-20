import { describe, it, expect } from 'vitest'
import {
    buildProjection,
    buildScenarios,
    getPlanningBase,
    getMilestones,
    togglePortfolioBase,
} from '@/modules/planning/planning-card.helpers'

const now = new Date(2026, 9, 13)

describe('buildProjection', () => {
    it('should start today and add one point per month without growth', () => {
        const points = buildProjection({
            startValueEur: 10000,
            monthlyContributionEur: 1000,
            months: 24,
            now,
        })

        expect(points).toHaveLength(25)
        expect(points[0]).toEqual({ month: '2026-10', valueEur: 10000, investedEur: 10000 })
        expect(points.at(-1)?.month).toBe('2028-10')
    })

    it('should add the exact monthly contribution over time', () => {
        const points = buildProjection({
            startValueEur: 10000,
            monthlyContributionEur: 1000,
            months: 24,
            now,
        })

        expect(points[12]?.valueEur).toBeCloseTo(22000)
        expect(points[24]?.valueEur).toBeCloseTo(34000)
        expect(points[24]?.investedEur).toBe(34000)
    })
})

describe('getMilestones', () => {
    it('should return an empty array without points', () => {
        expect(getMilestones([])).toEqual([])
    })

    it('should split the change since today into contributions and no growth', () => {
        const points = buildProjection({
            startValueEur: 10000,
            monthlyContributionEur: 1000,
            months: 24,
            now,
        })
        const milestones = getMilestones(points)

        expect(milestones.map((milestone) => milestone.offset)).toEqual([0, 12, 24])
        expect(milestones.map((milestone) => milestone.depositsEur)).toEqual([0, 12000, 24000])
        expect(milestones[1]).toMatchObject({ growthEur: 0 })
        expect(milestones[1]?.changePct).toBeCloseTo(120)
    })
})

describe('buildScenarios', () => {
    const input = { startValueEur: 10000, months: 24, now }

    it('should build one projection per monthly amount', () => {
        const scenarios = buildScenarios(input)

        expect(scenarios.map((scenario) => scenario.monthlyContributionEur)).toEqual([
            1000, 1250, 1500, 1800, 2000,
        ])
        expect(scenarios.map((scenario) => scenario.key)).toEqual([
            'contribution1000',
            'contribution1250',
            'contribution1500',
            'contribution1800',
            'contribution2000',
        ])
        expect(scenarios.map((scenario) => scenario.points.at(-1)?.investedEur)).toEqual([
            34000, 40000, 46000, 53200, 58000,
        ])
    })

    it('should compare each milestone with the first scenario', () => {
        const scenarios = buildScenarios(input)
        const differences = scenarios.map((scenario) =>
            scenario.milestones.map((milestone) => milestone.differenceEur)
        )

        expect(differences).toEqual([
            [0, 0, 0],
            [0, 3000, 6000],
            [0, 6000, 12000],
            [0, 9600, 19200],
            [0, 12000, 24000],
        ])
    })
})

describe('getPlanningBase', () => {
    it('should sum only the selected base sources', () => {
        expect(
            getPlanningBase({
                emergencyFundEur: 5000,
                investedEur: 21000,
                portfolioValueEur: 18000,
                includeEmergencyFund: false,
                includeInvested: true,
                includePortfolioValue: false,
            })
        ).toBe(21000)

        expect(
            getPlanningBase({
                emergencyFundEur: 5000,
                investedEur: 21000,
                portfolioValueEur: 18000,
                includeEmergencyFund: true,
                includeInvested: false,
                includePortfolioValue: true,
            })
        ).toBe(23000)
    })
})

describe('togglePortfolioBase', () => {
    it('should replace the current portfolio source with the newly selected source', () => {
        expect(togglePortfolioBase('invested', 'portfolioValue')).toBe('portfolioValue')
        expect(togglePortfolioBase('portfolioValue', 'invested')).toBe('invested')
    })

    it('should clear the current source when it is selected again', () => {
        expect(togglePortfolioBase('invested', 'invested')).toBeNull()
    })
})
