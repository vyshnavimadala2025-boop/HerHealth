import { describe, expect, it } from 'vitest'
import { buildExportBundle, buildExportCsv, buildExportJson, escapeCsvField, type ExportSourceData } from './exportService'
import type { FertilityEntry } from '@/features/fertility/types'
import type { PregnancyEntry, PregnancyProfile } from '@/features/pregnancy/types'

const stamps = { createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-01T00:00:00Z' }

function emptySource(): ExportSourceData {
  return {
    checkIns: [],
    periodRecords: [],
    journalEntries: [],
    goals: [],
    goalProgressEntries: [],
    reminderPreferences: [],
    pcosWellnessEntries: null,
    symptomEntries: [],
    sleepEntries: [],
    nutritionEntries: [],
    stressRecoveryEntries: [],
    screeningItems: [],
    fertilityEntries: [],
    pregnancyProfile: null,
    pregnancyEntries: [],
    pregnancyAppointments: [],
    pregnancyMilestones: [],
    pregnancyChecklistItems: [],
    pregnancyKickSessions: [],
  }
}

const fertilityEntry: FertilityEntry = {
  id: 'f1',
  entryDate: '2026-12-02',
  cervicalMucus: 'creamy',
  bbtCelsius: 36.6,
  ovulationTest: 'negative',
  mood: 'good',
  energyLevel: 'moderate',
  sleepQuality: 'good',
  stressLevel: 'low',
  nutritionQuality: 'fair',
  waterIntakeGlasses: 6,
  exerciseMinutes: null,
  intimacy: false,
  habits: ['exercise', 'meditation'],
  note: 'Felt "fine", mostly',
  ...stamps,
}

const pregnancyProfile: PregnancyProfile = {
  id: 'p1',
  dueDate: '2027-05-10',
  preferredHospital: null,
  emergencyContact: 'Partner',
  supportPerson: null,
  painManagementPreference: null,
  birthPlanNotes: null,
  ...stamps,
}

const pregnancyEntry: PregnancyEntry = {
  id: 'pe1',
  entryDate: '2026-12-03',
  mood: null,
  energyLevel: null,
  sleepQuality: null,
  waterIntakeGlasses: 8,
  exerciseMinutes: 20,
  weightKg: 61.5,
  bloodPressureSystolic: 112,
  bloodPressureDiastolic: 74,
  babyMovementNote: null,
  symptoms: [],
  nutritionHabits: [],
  reflection: null,
  ...stamps,
}

describe('exportService', () => {
  it('includes fertility and every pregnancy category in the bundle without internal ids', () => {
    const bundle = buildExportBundle({
      ...emptySource(),
      fertilityEntries: [fertilityEntry],
      pregnancyProfile,
      pregnancyEntries: [pregnancyEntry],
      pregnancyAppointments: [
        { id: 'a1', appointmentType: 'ultrasound', title: 'Scan', appointmentDate: '2027-01-04', appointmentTime: '10:00', note: null, ...stamps },
      ],
      pregnancyMilestones: [
        { id: 'm1', milestoneType: 'first_kick', title: 'First kick', milestoneDate: '2027-02-01', note: null, ...stamps },
      ],
      pregnancyChecklistItems: [{ id: 'c1', itemName: 'Car seat', category: 'travel', isChecked: true, ...stamps }],
      pregnancyKickSessions: [
        { id: 'k1', startedAt: '2027-03-01T09:00:00Z', endedAt: '2027-03-01T09:20:00Z', movementCount: 10, note: null, ...stamps },
      ],
    })

    expect(bundle.fertilityEntries).toHaveLength(1)
    expect(bundle.fertilityEntries[0]).toMatchObject({ entryDate: '2026-12-02', bbtCelsius: 36.6, intimacy: false })
    expect(bundle.fertilityEntries[0]).not.toHaveProperty('id')
    expect(bundle.pregnancyProfile).toMatchObject({ dueDate: '2027-05-10', emergencyContact: 'Partner' })
    expect(bundle.pregnancyProfile).not.toHaveProperty('id')
    expect(bundle.pregnancyEntries[0]).toMatchObject({ weightKg: 61.5, bloodPressureSystolic: 112 })
    expect(bundle.pregnancyAppointments[0]).toMatchObject({ title: 'Scan', appointmentTime: '10:00' })
    expect(bundle.pregnancyMilestones[0]).toMatchObject({ title: 'First kick' })
    expect(bundle.pregnancyChecklistItems[0]).toEqual({ itemName: 'Car seat', category: 'travel', isChecked: true })
    expect(bundle.pregnancyKickSessions[0]).toMatchObject({ movementCount: 10 })
  })

  it('writes a CSV section for every fertility and pregnancy category, with "(no records)" when empty', () => {
    const csv = buildExportCsv(buildExportBundle(emptySource()))
    for (const title of [
      'Fertility journey entries',
      'Pregnancy profile',
      'Pregnancy daily entries',
      'Pregnancy appointments',
      'Pregnancy milestones',
      'Pregnancy checklist',
      'Kick-count sessions',
    ]) {
      expect(csv).toContain(`## ${title}\n(no records)`)
    }
  })

  it('escapes quoted notes and joins arrays in fertility rows', () => {
    const csv = buildExportCsv(buildExportBundle({ ...emptySource(), fertilityEntries: [fertilityEntry] }))
    expect(csv).toContain('exercise; meditation')
    expect(csv).toContain('"Felt ""fine"", mostly"')
  })

  it('keeps missing values empty rather than writing 0', () => {
    expect(escapeCsvField(null)).toBe('')
    const csv = buildExportCsv(buildExportBundle({ ...emptySource(), fertilityEntries: [fertilityEntry] }))
    const row = csv.split('\n').find((line) => line.startsWith('2026-12-02'))
    // exerciseMinutes is null and must not appear as 0.
    expect(row).toContain(',6,,false,')
  })

  it('includes the new categories in the JSON export', () => {
    const json = JSON.parse(buildExportJson(buildExportBundle({ ...emptySource(), pregnancyProfile })))
    expect(json.pregnancyProfile.dueDate).toBe('2027-05-10')
    expect(Array.isArray(json.fertilityEntries)).toBe(true)
    expect(Array.isArray(json.pregnancyKickSessions)).toBe(true)
  })
})
