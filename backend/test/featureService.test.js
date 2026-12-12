import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createFeatureService } from '../src/services/featureService.js'
import { createGooglePlacesService } from '../src/services/googlePlacesService.js'

test('only group owners and admins can edit group details', async () => {
  let updated = false
  const service = createFeatureService({
    prisma: {
      groupMember: { findUnique: async () => ({ role: 'MEMBER' }) },
      group: { update: async () => { updated = true } },
    }
  })

  await assert.rejects(() => service.updateGroup('group-id', 'user-id', { name: 'Renamed' }), { status: 403 })
  assert.equal(updated, false)
})

test('expense splits allocate remainder without losing any rupees', async () => {
  let createInput
  const service = createFeatureService({
    prisma: {
      groupMember: {
        findUnique: async () => ({ role: 'MEMBER' }),
        findMany: async () => [{ userId: 'user-a' }, { userId: 'user-b' }, { userId: 'user-c' }],
      },
      expense: {
        create: async ({ data }) => { createInput = data; return data },
      },
    }
  })

  await service.createExpense('group-id', 'user-a', { description: 'Snacks', amount: 100 })
  assert.deepEqual(createInput.shares.create.map((share) => share.amount), [34, 33, 33])
  assert.equal(createInput.shares.create.reduce((sum, share) => sum + share.amount, 0), 100)
})

test('invite codes are stored as hashes, not reusable raw tokens', async () => {
  let invitationInput
  const service = createFeatureService({
    prisma: {
      groupMember: { findUnique: async () => ({ role: 'OWNER' }) },
      invitation: { create: async ({ data }) => { invitationInput = data } },
    }
  })

  const invitation = await service.createInvitation('group-id', 'user-id')
  assert.notEqual(invitation.code, invitationInput.tokenHash)
  assert.match(invitationInput.tokenHash, /^[a-f0-9]{64}$/)
  assert.ok(invitation.expiresAt > new Date())
})

test('golden veto rejects users who already used a veto within 30 days', async () => {
  const service = createFeatureService({
    prisma: {
      groupMember: { findUnique: async () => ({ role: 'MEMBER' }) },
      poll: { findUnique: async () => ({ id: 'poll-1', groupId: 'g-1', status: 'ACTIVE', deadline: null, options: [{ id: 'opt-1' }] }) },
      goldenVeto: { findFirst: async () => ({ id: 'existing-veto' }) },
    }
  })

  await assert.rejects(() => service.vetoPollOption('poll-1', 'opt-1', 'user-1'), { status: 403 })
})

test('spinPollWinner requires creator/admin and stores winnerOptionId', async () => {
  let updatedData = null
  const service = createFeatureService({
    prisma: {
      groupMember: {
        findUnique: async () => ({ role: 'ADMIN' }),
        findMany: async () => [{ userId: 'admin-1' }],
      },
      poll: {
        findUnique: async () => ({
          id: 'poll-1',
          groupId: 'g-1',
          createdBy: 'other-user',
          title: 'Dinner?',
          status: 'ACTIVE',
          deadline: null,
          creator: { id: 'other-user', name: 'Other' },
          goldenVetos: [],
          options: [
            { id: 'opt-1', optionText: 'Tacos', sortOrder: 0, _count: { votes: 2 }, votes: [], reactions: [] },
            { id: 'opt-2', optionText: 'Ramen', sortOrder: 1, _count: { votes: 2 }, votes: [], reactions: [] },
          ],
        }),
        update: async ({ data }) => { updatedData = data },
      },
      goldenVeto: { findFirst: async () => null },
    }
  })

  const poll = await service.spinPollWinner('poll-1', 'admin-1', 'opt-2')
  assert.equal(updatedData.status, 'CLOSED')
  assert.equal(updatedData.winnerOptionId, 'opt-2')
  assert.ok(poll)
})

test('swipePlace reports squad match when 2 or more members like a place', async () => {
  const service = createFeatureService({
    prisma: {
      groupMember: {
        findUnique: async () => ({ role: 'MEMBER' }),
        findMany: async () => [{ userId: 'u-1' }, { userId: 'u-2' }],
      },
      place: { findUnique: async () => ({ id: 'p-1', groupId: 'g-1', name: 'Rooftop Cafe' }) },
      placeSwipe: {
        upsert: async () => ({}),
        count: async () => 2,
      },
      notification: { createMany: async () => ({}) },
    }
  })

  const res = await service.swipePlace('p-1', 'u-1', true)
  assert.equal(res.isSquadMatch, true)
  assert.equal(res.likesCount, 2)
})

test('packing item cannot be claimed if already claimed by someone else', async () => {
  const service = createFeatureService({
    prisma: {
      groupMember: { findUnique: async () => ({ role: 'MEMBER' }) },
      packingItem: {
        findUnique: async () => ({ id: 'item-1', outingId: 'out-1', claimedById: 'other-user', outing: { id: 'out-1', groupId: 'g-1' } }),
      },
    }
  })

  await assert.rejects(() => service.toggleClaimPackingItem('out-1', 'item-1', 'me'), { status: 409 })
})

test('lucky draw expense assigns 100% settled share to the treat hero', async () => {
  let createdData = null
  const service = createFeatureService({
    prisma: {
      groupMember: {
        findUnique: async () => ({ role: 'MEMBER' }),
        findMany: async () => [{ userId: 'u-1' }, { userId: 'u-2' }],
      },
      expense: {
        create: async ({ data }) => { createdData = data; return data },
      },
    }
  })

  await service.createExpense('g-1', 'u-1', { description: 'Gelato round', amount: 450, isLuckyDraw: true, treatedBy: 'u-2' })
  assert.equal(createdData.isLuckyDraw, true)
  assert.equal(createdData.paidBy, 'u-2')
  assert.equal(createdData.shares.create.length, 1)
  assert.equal(createdData.shares.create[0].amount, 450)
  assert.ok(createdData.shares.create[0].settledAt)
})

test('itemized receipt splits each item accurately by claimers', async () => {
  let createdData = null
  const service = createFeatureService({ prisma: {
    groupMember: {
      findUnique: async () => ({ role: 'MEMBER' }),
      findMany: async () => [{ userId: 'u-1' }, { userId: 'u-2' }, { userId: 'u-3' }],
    },
    expense: {
      create: async ({ data }) => { createdData = data; return data },
    },
  } })

  await service.createExpense('g-1', 'u-1', {
    description: 'Dinner bill',
    amount: 300,
    items: [
      { name: 'Pizza', price: 200, claimedByIds: ['u-1', 'u-2'] },
      { name: 'Pasta', price: 100, claimedByIds: ['u-3'] },
    ],
  })
  assert.equal(createdData.amount, 300)
  const shareMap = Object.fromEntries(createdData.shares.create.map((s) => [s.userId, s.amount]))
  assert.equal(shareMap['u-1'], 100)
  assert.equal(shareMap['u-2'], 100)
  assert.equal(shareMap['u-3'], 100)
})

test('nudgePoll notifies only members who have not voted', async () => {
  let notifiedIds = []
  const service = createFeatureService({ prisma: {
    groupMember: {
      findUnique: async () => ({ role: 'MEMBER' }),
      findMany: async () => [{ userId: 'u-1' }, { userId: 'u-2' }, { userId: 'u-3' }],
    },
    poll: {
      findUnique: async () => ({
        id: 'p-1',
        groupId: 'g-1',
        title: 'Where to eat?',
        status: 'ACTIVE',
        options: [{ votes: [{ userId: 'u-1' }] }],
      }),
    },
    notification: {
      createMany: async ({ data }) => { notifiedIds = data.map((d) => d.userId) },
    },
  } })

  const res = await service.nudgePoll('p-1', 'u-1')
  assert.equal(res.nudgedCount, 2)
  assert.deepEqual(notifiedIds.sort(), ['u-2', 'u-3'])
})

test('mystery outing hides place before event day', async () => {
  const futureDate = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000)
  const service = createFeatureService({ prisma: {
    groupMember: { findUnique: async () => ({ role: 'MEMBER' }) },
    outing: {
      findUnique: async () => ({
        id: 'o-1',
        groupId: 'g-1',
        title: 'Secret Hangout',
        eventDate: futureDate,
        meetingPoint: 'Secret Cafe',
        isMystery: true,
        revealedAt: null,
        place: { id: 'pl-1', name: 'Secret Cafe' },
        attendees: [],
        packingItems: [],
        photos: [],
        ratings: [],
        messages: [],
      }),
    },
  } })

  const outing = await service.getOuting('o-1', 'u-1')
  assert.equal(outing.mysteryHidden, true)
  assert.equal(outing.place, null)
  assert.match(outing.meetingPoint, /Mystery Spot/)
})

test('listPlaces computes budgetComfort and dealbreaker clashWarnings privately', async () => {
  const service = createFeatureService({ prisma: {
    group: {
      findMany: async () => [{
        id: 'g-1',
        members: [
          { user: { id: 'u-1', maxBudget: 500, dealbreakers: ['veg_only'] } },
          { user: { id: 'u-2', maxBudget: 300, dealbreakers: ['no_alcohol'] } },
        ],
      }],
    },
    place: {
      findMany: async () => [{
        id: 'pl-1',
        groupId: 'g-1',
        name: 'BBQ & Bar',
        estimatedCost: 450,
        latitude: null,
        longitude: null,
        tags: ['non_veg_only', 'serves_alcohol'],
        savedBy: [],
        swipes: [],
        outings: [],
      }],
    },
  } })

  const places = await service.listPlaces('u-1', {})
  assert.equal(places[0].budgetComfort.fitsAll, false)
  assert.equal(places[0].budgetComfort.stretchingCount, 1)
  assert.ok(places[0].clashWarnings.includes('Non-veg only spot'))
  assert.ok(places[0].clashWarnings.includes('Serves alcohol'))
})

test('undoAuditLog restores previous outing fields and marks log undone', async () => {
  let restoredData = null
  let markedUndone = false
  const service = createFeatureService({ prisma: {
    groupMember: { findUnique: async () => ({ role: 'OWNER' }) },
    auditLog: {
      findUnique: async () => ({
        id: 'log-1',
        groupId: 'g-1',
        actorId: 'u-1',
        entityType: 'OUTING',
        entityId: 'o-1',
        undoneAt: null,
        previousData: { title: 'Old Title', eventDate: '2026-12-20T10:00:00.000Z', meetingPoint: 'Park', budget: 200 },
      }),
      update: async () => { markedUndone = true },
    },
    outing: {
      update: async ({ data }) => { restoredData = data },
    },
  } })

  const res = await service.undoAuditLog('g-1', 'log-1', 'u-1')
  assert.equal(res.undone, true)
  assert.equal(restoredData.title, 'Old Title')
  assert.equal(markedUndone, true)
})

test('only group owner can delete a group', async () => {
  let deleted = false
  const service = createFeatureService({ prisma: {
    groupMember: { findUnique: async () => ({ role: 'ADMIN' }) },
    group: { delete: async () => { deleted = true } },
  } })

  await assert.rejects(() => service.deleteGroup('g-1', 'u-1'), { status: 403 })
  assert.equal(deleted, false)
})

test('expense payer can delete their own expense', async () => {
  let deletedId = null
  const service = createFeatureService({ prisma: {
    groupMember: { findUnique: async () => ({ role: 'MEMBER' }) },
    expense: {
      findUnique: async () => ({ id: 'e-1', groupId: 'g-1', paidBy: 'u-1' }),
      delete: async ({ where }) => { deletedId = where.id },
    },
  } })

  await service.deleteExpense('e-1', 'u-1')
  assert.equal(deletedId, 'e-1')
})

test('googlePlacesService returns configured: false when API key is missing', async () => {
  const gp = createGooglePlacesService({ apiKey: '' })
  const res = await gp.search({ query: 'cafe', latitude: 12.97, longitude: 77.59 })
  assert.equal(res.configured, false)
  assert.deepEqual(res.places, [])
})

test('googlePlacesService parses Google Places v1 response cleanly', async () => {
  const gp = createGooglePlacesService({
    apiKey: 'test-key',
    fetchImpl: async () => ({
      ok: true,
      json: async () => ({
        places: [{
          id: 'ChIJ123',
          displayName: { text: 'Third Wave Coffee' },
          formattedAddress: 'Indiranagar, Bengaluru',
          location: { latitude: 12.978, longitude: 77.64 },
          rating: 4.5,
          userRatingCount: 820,
          priceLevel: 'PRICE_LEVEL_MODERATE',
          types: ['cafe', 'coffee_shop'],
          primaryTypeDisplayName: { text: 'Cafe' },
          googleMapsUri: 'https://maps.google.com/?cid=123',
          currentOpeningHours: { openNow: true },
        }],
      }),
    }),
  })
  const res = await gp.search({ query: 'coffee', latitude: 12.97, longitude: 77.6 })
  assert.equal(res.configured, true)
  assert.equal(res.places.length, 1)
  assert.equal(res.places[0].name, 'Third Wave Coffee')
  assert.equal(res.places[0].rating, 4.5)
  assert.equal(res.places[0].estimatedCost, 600)
  assert.equal(res.places[0].source, 'google')
})
