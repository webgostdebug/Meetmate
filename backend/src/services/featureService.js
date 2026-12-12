import { createHash, randomBytes } from 'node:crypto'
import { badRequest, conflict, forbidden, notFound } from '../utils/httpError.js'

const memberKey = (groupId, userId) => ({ groupId_userId: { groupId, userId } })
const publicUser = { id: true, name: true, avatarUrl: true, city: true, latitude: true, longitude: true, upiId: true }
const dateOnly = (value) => value.toISOString().slice(0, 10)

function isMysteryHidden(outing) {
  if (!outing?.isMystery || outing.revealedAt) return false
  return dateOnly(new Date(outing.eventDate)) > dateOnly(new Date())
}

function computeBudgetComfort(estimatedCost, memberBudgets) {
  if (estimatedCost == null) return null
  const budgets = memberBudgets.filter((b) => typeof b === 'number')
  if (!budgets.length) return null
  const stretchingCount = budgets.filter((b) => estimatedCost > b).length
  return {
    fitsAll: stretchingCount === 0,
    stretchingCount,
    totalWithBudget: budgets.length,
  }
}

function computeClashWarnings(placeTags = [], dealbreakers = []) {
  const tags = new Set(placeTags ?? [])
  const warnings = []
  for (const db of dealbreakers ?? []) {
    if (db === 'veg_only' && tags.has('non_veg_only')) warnings.push('Non-veg only spot')
    if (db === 'no_alcohol' && tags.has('serves_alcohol')) warnings.push('Serves alcohol')
    if (db === 'wheelchair_access' && !tags.has('wheelchair_accessible')) warnings.push('Wheelchair access unverified')
    if (db === 'halal' && tags.has('non_veg_only') && !tags.has('halal_friendly')) warnings.push('Halal unverified')
    if (db === 'pet_friendly' && !tags.has('pet_friendly')) warnings.push('Pets unverified')
  }
  return [...new Set(warnings)]
}

function computeMeetupStreak(outings) {
  const past = outings.filter((o) => new Date(o.eventDate) <= new Date()).sort((a, b) => new Date(b.eventDate) - new Date(a.eventDate))
  if (!past.length) return { streakMonths: 0, daysSinceLast: null }
  const daysSinceLast = Math.max(0, Math.floor((Date.now() - new Date(past[0].eventDate).getTime()) / (24 * 60 * 60 * 1000)))
  const months = new Set(past.map((o) => new Date(o.eventDate).toISOString().slice(0, 7)))
  let streakMonths = 0
  const cursor = new Date()
  if (!months.has(cursor.toISOString().slice(0, 7))) cursor.setMonth(cursor.getMonth() - 1)
  while (months.has(cursor.toISOString().slice(0, 7))) {
    streakMonths += 1
    cursor.setMonth(cursor.getMonth() - 1)
  }
  return { streakMonths, daysSinceLast }
}

function computeItemizedShares(items, payerId) {
  const totals = new Map()
  for (const item of items) {
    const claimers = item.claimedByIds?.length ? item.claimedByIds : [payerId]
    const base = Math.floor(item.price / claimers.length)
    let rem = item.price % claimers.length
    for (const uid of claimers) {
      const share = base + (rem > 0 ? 1 : 0)
      rem -= 1
      totals.set(uid, (totals.get(uid) ?? 0) + share)
    }
  }
  return Array.from(totals.entries()).map(([userId, amount]) => ({
    userId,
    amount,
    ...(userId === payerId ? { settledAt: new Date() } : {}),
  }))
}

function hashInvite(code) {
  return createHash('sha256').update(code).digest('hex')
}

function distanceKm(a, b) {
  const radians = (degrees) => degrees * Math.PI / 180
  const lat = radians(b.latitude - a.latitude)
  const lng = radians(b.longitude - a.longitude)
  const n = Math.sin(lat / 2) ** 2
    + Math.cos(radians(a.latitude)) * Math.cos(radians(b.latitude)) * Math.sin(lng / 2) ** 2
  return 6371 * 2 * Math.atan2(Math.sqrt(n), Math.sqrt(1 - n))
}

export function createFeatureService({ prisma }) {
  async function requireMember(groupId, userId) {
    const membership = await prisma.groupMember.findUnique({ where: memberKey(groupId, userId) })
    if (!membership) throw forbidden('You must be a group member to access this.')
    return membership
  }

  async function groupMemberIds(groupId) {
    const members = await prisma.groupMember.findMany({ where: { groupId }, select: { userId: true } })
    return members.map((member) => member.userId)
  }

  async function notifyUsers(userIds, { title, message, link }, exceptUserId) {
    const recipients = [...new Set(userIds)].filter((id) => id !== exceptUserId)
    if (recipients.length) {
      await prisma.notification.createMany({
        data: recipients.map((userId) => ({ userId, title, message, link })),
      })
    }
  }

  async function getPoll(pollId, userId) {
    const poll = await prisma.poll.findUnique({
      where: { id: pollId },
      include: {
        creator: { select: publicUser },
        goldenVetos: { include: { user: { select: publicUser } } },
        options: {
          orderBy: { sortOrder: 'asc' },
          include: {
            _count: { select: { votes: true } },
            votes: { where: { userId }, select: { optionId: true } },
            reactions: { select: { emoji: true, userId: true } },
          },
        },
      },
    })
    if (!poll) throw notFound('Poll not found.')
    await requireMember(poll.groupId, userId)
    if (poll.status === 'ACTIVE' && poll.deadline && poll.deadline <= new Date()) {
      await prisma.poll.update({ where: { id: poll.id }, data: { status: 'CLOSED' } })
      poll.status = 'CLOSED'
    }
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
    const recentVeto = prisma.goldenVeto?.findFirst
      ? await prisma.goldenVeto.findFirst({ where: { userId, createdAt: { gte: thirtyDaysAgo } }, select: { id: true, pollId: true } })
      : null
    const vetosByOption = new Map()
    for (const veto of poll.goldenVetos ?? []) {
      const list = vetosByOption.get(veto.optionId) ?? []
      list.push(veto.user)
      vetosByOption.set(veto.optionId, list)
    }
    return {
      ...poll,
      votedOptionId: poll.options.find((option) => option.votes.length > 0)?.id ?? null,
      totalVotes: poll.options.reduce((total, option) => total + option._count.votes, 0),
      myVetoAvailable: !recentVeto,
      myVetoedOptionId: (poll.goldenVetos ?? []).find((v) => v.userId === userId)?.optionId ?? null,
      options: poll.options.map(({ _count, votes: _votes, reactions = [], ...option }) => {
        const counts = new Map()
        let myReaction = null
        for (const r of reactions) {
          counts.set(r.emoji, (counts.get(r.emoji) ?? 0) + 1)
          if (r.userId === userId) myReaction = r.emoji
        }
        return {
          ...option,
          votes: _count.votes,
          myReaction,
          reactions: Array.from(counts.entries()).map(([emoji, count]) => ({ emoji, count })),
          vetoedBy: vetosByOption.get(option.id) ?? [],
        }
      }),
    }
  }

  async function getOuting(outingId, userId) {
    const outing = await prisma.outing.findUnique({
      where: { id: outingId },
      include: {
        group: { select: { id: true, name: true, vibe: true } },
        place: true,
        attendees: { include: { user: { select: publicUser } } },
        packingItems: {
          orderBy: { createdAt: 'asc' },
          include: { claimedBy: { select: publicUser } },
        },
        photos: {
          orderBy: { createdAt: 'desc' },
          include: { user: { select: publicUser } },
        },
        ratings: {
          include: { user: { select: publicUser } },
        },
        messages: {
          orderBy: { createdAt: 'asc' },
          take: 100,
          include: { user: { select: publicUser } },
        },
      },
    })
    if (!outing) throw notFound('Outing not found.')
    await requireMember(outing.groupId, userId)
    const now = new Date()
    const me = outing.attendees.find((attendee) => attendee.userId === userId)
    const hidden = isMysteryHidden(outing)
    const attendees = outing.attendees.map((a) => {
      const locActive = a.liveLocExpiresAt && a.liveLocExpiresAt > now
      return {
        ...a,
        liveLat: locActive ? a.liveLat : null,
        liveLng: locActive ? a.liveLng : null,
        liveLocActive: Boolean(locActive),
      }
    })
    const ratings = outing.ratings ?? []
    const avgRatings = ratings.length ? {
      place: Number((ratings.reduce((s, r) => s + r.placeScore, 0) / ratings.length).toFixed(1)),
      vibe: Number((ratings.reduce((s, r) => s + r.vibeScore, 0) / ratings.length).toFixed(1)),
      host: Number((ratings.reduce((s, r) => s + r.hostScore, 0) / ratings.length).toFixed(1)),
      count: ratings.length,
    } : null
    return {
      ...outing,
      mysteryHidden: hidden,
      place: hidden ? null : outing.place,
      meetingPoint: hidden ? '🎭 Mystery Spot — reveals on meetup day!' : outing.meetingPoint,
      attendees,
      avgRatings,
      myRating: ratings.find((r) => r.userId === userId) ?? null,
      myResponse: me?.response ?? 'PENDING',
      myLiveStatus: me?.liveStatus ?? null,
      myLiveLocActive: Boolean(me?.liveLocExpiresAt && me.liveLocExpiresAt > now),
    }
  }

  return {
    async dashboard(userId) {
      const groups = await prisma.group.findMany({
        where: { members: { some: { userId } } },
        orderBy: { createdAt: 'desc' },
        include: {
          members: { where: { userId }, select: { role: true } },
          _count: { select: { members: true } },
        },
      })
      const groupIds = groups.map((group) => group.id)
      const [polls, outings] = await Promise.all([
        prisma.poll.findMany({
          where: { groupId: { in: groupIds }, status: 'ACTIVE' },
          orderBy: { createdAt: 'desc' },
          take: 6,
          include: { options: { include: { _count: { select: { votes: true } } } }, group: { select: { name: true } } },
        }),
        prisma.outing.findMany({
          where: { groupId: { in: groupIds }, eventDate: { gte: new Date() }, status: { not: 'CANCELLED' } },
          orderBy: { eventDate: 'asc' },
          take: 6,
          include: { group: { select: { name: true } }, place: true, _count: { select: { attendees: true } }, attendees: { where: { response: 'GOING' }, select: { id: true } } },
        }),
      ])
      return {
        groups: groups.map((group) => ({ ...group, role: group.members[0]?.role, members: group._count.members })),
        polls: polls.map((poll) => ({
          ...poll,
          type: poll.pollType.toLowerCase(),
          votes: poll.options.reduce((sum, option) => sum + option._count.votes, 0),
          options: undefined,
        })),
        outings: outings.map((outing) => {
          const hidden = isMysteryHidden(outing)
          return {
            ...outing,
            date: dateOnly(outing.eventDate),
            status: 'upcoming',
            placeName: hidden ? '🎭 Mystery Spot' : (outing.place?.name ?? outing.meetingPoint ?? 'Place to be decided'),
            going: outing.attendees.length,
            total: outing._count.attendees,
            _count: undefined,
            attendees: undefined,
          }
        }),
      }
    },

    async listGroups(userId) {
      const groups = await prisma.group.findMany({
        where: { members: { some: { userId } } },
        orderBy: { createdAt: 'desc' },
        include: {
          members: { where: { userId }, select: { role: true } },
          _count: { select: { members: true } },
        },
      })
      return groups.map((group) => ({ ...group, role: group.members[0]?.role, members: group._count.members, _count: undefined }))
    },

    async createGroup(userId, input) {
      return prisma.group.create({
        data: {
          name: input.name,
          description: input.description || null,
          vibe: input.vibe || 'chill',
          createdBy: userId,
          members: { create: { userId, role: 'OWNER' } },
        },
        include: { _count: { select: { members: true } } },
      })
    },

    async getGroup(groupId, userId) {
      await requireMember(groupId, userId)
      const group = await prisma.group.findUnique({
        where: { id: groupId },
        include: {
          members: { include: { user: { select: { ...publicUser, maxBudget: true, dealbreakers: true } } }, orderBy: { joinedAt: 'asc' } },
          polls: {
            orderBy: { createdAt: 'desc' },
            include: { options: { include: { _count: { select: { votes: true } } } } },
          },
          places: {
            orderBy: { createdAt: 'desc' },
            include: {
              user: { select: publicUser },
              _count: { select: { savedBy: true } },
              outings: { include: { ratings: { select: { placeScore: true } } } },
            },
          },
          outings: {
            where: { status: { not: 'CANCELLED' } },
            orderBy: { eventDate: 'asc' },
            include: {
              place: true,
              _count: { select: { attendees: true } },
              attendees: { select: { id: true, userId: true, response: true, liveStatus: true } },
              photos: { select: { userId: true } },
              ratings: { select: { userId: true } },
            },
          },
          expenses: {
            select: { paidBy: true, amount: true, isLuckyDraw: true },
          },
          auditLogs: {
            orderBy: { createdAt: 'desc' },
            take: 15,
            include: { actor: { select: publicUser } },
          },
        },
      })
      if (!group) throw notFound('Group not found.')

      const memberMap = new Map(group.members.map((m) => [m.userId, m.user.name]))
      const pollCounts = new Map()
      for (const p of group.polls) pollCounts.set(p.createdBy, (pollCounts.get(p.createdBy) ?? 0) + 1)
      const goingCounts = new Map()
      const lateCounts = new Map()
      const earlyCounts = new Map()
      const photoCounts = new Map()
      const memoryCounts = new Map()
      for (const o of group.outings) {
        for (const a of o.attendees) {
          if (a.response === 'GOING' && a.userId) goingCounts.set(a.userId, (goingCounts.get(a.userId) ?? 0) + 1)
          if (a.liveStatus === 'LATE_10' && a.userId) lateCounts.set(a.userId, (lateCounts.get(a.userId) ?? 0) + 1)
          if (a.liveStatus === 'AT_SPOT' && a.userId) earlyCounts.set(a.userId, (earlyCounts.get(a.userId) ?? 0) + 1)
        }
        for (const ph of o.photos ?? []) photoCounts.set(ph.userId, (photoCounts.get(ph.userId) ?? 0) + 1)
        for (const r of o.ratings ?? []) memoryCounts.set(r.userId, (memoryCounts.get(r.userId) ?? 0) + 1)
      }
      const treatCounts = new Map()
      const paidTotals = new Map()
      for (const e of group.expenses ?? []) {
        paidTotals.set(e.paidBy, (paidTotals.get(e.paidBy) ?? 0) + e.amount)
        if (e.isLuckyDraw) treatCounts.set(e.paidBy, (treatCounts.get(e.paidBy) ?? 0) + 1)
      }
      const pickTop = (map) => {
        let bestId = null
        let bestVal = 0
        for (const [uid, val] of map.entries()) {
          if (val > bestVal) { bestId = uid; bestVal = val }
        }
        return bestId ? { userId: bestId, name: memberMap.get(bestId) ?? 'Member', value: bestVal } : null
      }
      const squadAwards = [
        pickTop(treatCounts) && { key: 'treat_hero', emoji: '🍩', title: 'Treat Hero', ...pickTop(treatCounts), detail: `${pickTop(treatCounts).value} lucky round(s)` },
        pickTop(paidTotals) && { key: 'banker', emoji: '💸', title: 'Squad Banker', ...pickTop(paidTotals), detail: `₹${pickTop(paidTotals).value} fronted` },
        pickTop(plannerMapSafe(pollCounts)) && { key: 'planner', emoji: '🗳️', title: 'Decision Maker', ...pickTop(pollCounts), detail: `${pickTop(pollCounts).value} poll(s) started` },
        pickTop(goingCounts) && { key: 'always_in', emoji: '🙌', title: 'Always Down', ...pickTop(goingCounts), detail: `${pickTop(goingCounts).value} outing(s) going` },
        pickTop(photoCounts) && { key: 'photographer', emoji: '📸', title: 'Photographer', ...pickTop(photoCounts), detail: `${pickTop(photoCounts).value} photo(s) dropped` },
        pickTop(memoryCounts) && { key: 'memory_keeper', emoji: '🧠', title: 'Memory Keeper', ...pickTop(memoryCounts), detail: `${pickTop(memoryCounts).value} recap(s)` },
        pickTop(earlyCounts) && { key: 'early_bird', emoji: '🐦', title: 'Early Bird', ...pickTop(earlyCounts), detail: `${pickTop(earlyCounts).value} first at spot` },
        pickTop(lateCounts) && { key: 'always_late', emoji: '⏰', title: 'Always Late', ...pickTop(lateCounts), detail: `${pickTop(lateCounts).value} late check-in(s)` },
      ].filter(Boolean)

      function plannerMapSafe(m) { return m }

      const topRatedPlaces = group.places
        .map((pl) => {
          const scores = (pl.outings ?? []).flatMap((o) => (o.ratings ?? []).map((r) => r.placeScore))
          const avgRating = scores.length ? Number((scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1)) : null
          return { id: pl.id, name: pl.name, category: pl.category, avgRating, ratingCount: scores.length }
        })
        .filter((pl) => pl.avgRating !== null)
        .sort((a, b) => b.avgRating - a.avgRating)
        .slice(0, 5)

      const meetupMeter = computeMeetupStreak(group.outings)
      // Strip private maxBudget from member objects before returning
      const sanitizedMembers = group.members.map(({ user, ...rest }) => ({
        ...rest,
        user: { id: user.id, name: user.name, avatarUrl: user.avatarUrl, city: user.city, latitude: user.latitude, longitude: user.longitude, upiId: user.upiId },
      }))

      return { ...group, members: sanitizedMembers, squadAwards, topRatedPlaces, meetupMeter }
    },

    async updateGroup(groupId, userId, input) {
      const membership = await requireMember(groupId, userId)
      if (!['OWNER', 'ADMIN'].includes(membership.role)) throw forbidden('Only group owners and admins can edit this group.')
      const before = await prisma.group.findUnique({ where: { id: groupId }, select: { name: true, description: true, vibe: true } })
      const updated = await prisma.group.update({
        where: { id: groupId },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.description !== undefined ? { description: input.description || null } : {}),
          ...(input.vibe !== undefined ? { vibe: input.vibe } : {}),
        },
      })
      if (prisma.auditLog?.create && before) {
        await prisma.auditLog.create({
          data: {
            groupId,
            actorId: userId,
            action: 'UPDATE_GROUP',
            entityType: 'GROUP',
            entityId: groupId,
            summary: `Updated group settings (${Object.keys(input).join(', ')})`,
            previousData: before,
          },
        })
      }
      return updated
    },

    async deleteGroup(groupId, userId) {
      const membership = await requireMember(groupId, userId)
      if (membership.role !== 'OWNER') throw forbidden('Only the group owner can delete this group.')
      await prisma.group.delete({ where: { id: groupId } })
    },

    async getAvailability(groupId, userId) {
      await requireMember(groupId, userId)
      const slots = await prisma.availabilitySlot.findMany({
        where: { groupId },
        include: { user: { select: { id: true, name: true } } },
      })
      return { slots }
    },

    async setAvailabilitySlot(groupId, userId, { day, slot, status }) {
      await requireMember(groupId, userId)
      if (status === 'NONE') {
        await prisma.availabilitySlot.deleteMany({ where: { groupId, userId, day, slot } })
      } else {
        await prisma.availabilitySlot.upsert({
          where: { groupId_userId_day_slot: { groupId, userId, day, slot } },
          create: { groupId, userId, day, slot, status },
          update: { status },
        })
      }
      return this.getAvailability(groupId, userId)
    },

    async availabilityToPoll(groupId, userId, input) {
      return this.createPoll(groupId, userId, {
        title: input.title || 'Best time from Availability Heatmap 📅',
        type: 'DATE',
        options: input.options,
      })
    },

    async updateMemberRole(groupId, userId, memberId, role) {
      const actor = await requireMember(groupId, userId)
      if (actor.role !== 'OWNER') throw forbidden('Only the group owner can manage member roles.')
      const target = await prisma.groupMember.findUnique({ where: memberKey(groupId, memberId) })
      if (!target || target.role === 'OWNER') throw badRequest('The group owner role cannot be changed.')
      return prisma.groupMember.update({ where: memberKey(groupId, memberId), data: { role } })
    },

    async removeMember(groupId, userId, memberId) {
      const actor = await requireMember(groupId, userId)
      if (!['OWNER', 'ADMIN'].includes(actor.role)) throw forbidden('Only group owners and admins can remove members.')
      const target = await prisma.groupMember.findUnique({ where: memberKey(groupId, memberId) })
      if (!target) throw notFound('Group member not found.')
      if (target.role === 'OWNER') throw badRequest('The group owner cannot be removed.')
      if (actor.role !== 'OWNER' && target.role === 'ADMIN') throw forbidden('Admins cannot remove other admins.')
      await prisma.groupMember.delete({ where: memberKey(groupId, memberId) })
    },

    async createInvitation(groupId, userId) {
      const member = await requireMember(groupId, userId)
      if (!['OWNER', 'ADMIN'].includes(member.role)) throw forbidden('Only group owners and admins can invite members.')
      const code = randomBytes(24).toString('base64url')
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
      await prisma.invitation.create({ data: { groupId, createdBy: userId, tokenHash: hashInvite(code), expiresAt } })
      return { code, expiresAt }
    },

    async redeemInvitation(userId, code) {
      const invitation = await prisma.invitation.findUnique({ where: { tokenHash: hashInvite(code) }, include: { group: true } })
      if (!invitation || invitation.revokedAt || invitation.expiresAt <= new Date()) throw badRequest('This invite code is invalid or has expired.')
      const existing = await prisma.groupMember.findUnique({ where: memberKey(invitation.groupId, userId) })
      if (existing) throw conflict('You are already a member of this group.')
      const futureOutings = await prisma.outing.findMany({
        where: { groupId: invitation.groupId, eventDate: { gt: new Date() }, status: { not: 'CANCELLED' } },
        select: { id: true, eventDate: true },
      })
      await prisma.$transaction(async (tx) => {
        await tx.groupMember.create({ data: { groupId: invitation.groupId, userId, role: 'MEMBER' } })
        await tx.notification.create({
          data: { userId, title: 'Welcome to your group', message: `You joined ${invitation.group.name}.`, link: `/app/groups/${invitation.groupId}` },
        })
        if (futureOutings.length) {
          await tx.outingAttendee.createMany({ data: futureOutings.map((outing) => ({ outingId: outing.id, userId })) })
          await tx.reminder.createMany({
            data: futureOutings.map((outing) => ({
              outingId: outing.id,
              userId,
              remindAt: new Date(Math.max(Date.now(), outing.eventDate.getTime() - 24 * 60 * 60 * 1000)),
            })),
          })
        }
      })
      await notifyUsers(await groupMemberIds(invitation.groupId), {
        title: 'New group member',
        message: 'A new member joined your group.',
        link: `/app/groups/${invitation.groupId}`,
      }, userId)
      return { groupId: invitation.groupId, groupName: invitation.group.name }
    },

    async createPoll(groupId, userId, input) {
      await requireMember(groupId, userId)
      const poll = await prisma.poll.create({
        data: {
          groupId,
          createdBy: userId,
          title: input.title,
          pollType: input.type,
          deadline: input.deadline,
          options: { create: input.options.map((optionText, sortOrder) => ({ optionText, sortOrder })) },
        },
      })
      await notifyUsers(await groupMemberIds(groupId), {
        title: 'New poll',
        message: `A new poll was created: ${input.title}`,
        link: `/app/polls/${poll.id}`,
      }, userId)
      return getPoll(poll.id, userId)
    },

    getPoll,

    async vote(pollId, userId, optionId) {
      const poll = await prisma.poll.findUnique({ where: { id: pollId }, include: { options: { select: { id: true } } } })
      if (!poll) throw notFound('Poll not found.')
      await requireMember(poll.groupId, userId)
      if (poll.status !== 'ACTIVE' || (poll.deadline && poll.deadline <= new Date())) throw badRequest('This poll is closed.')
      if (!poll.options.some((option) => option.id === optionId)) throw badRequest('That option does not belong to this poll.')
      await prisma.pollVote.upsert({
        where: { pollId_userId: { pollId, userId } },
        create: { pollId, optionId, userId },
        update: { optionId, createdAt: new Date() },
      })
      await notifyUsers(await groupMemberIds(poll.groupId), {
        title: 'Poll vote updated',
        message: 'A group member voted in a poll.',
        link: `/app/polls/${pollId}`,
      }, userId)
      return getPoll(pollId, userId)
    },

    async closePoll(pollId, userId) {
      const poll = await prisma.poll.findUnique({ where: { id: pollId }, select: { id: true, groupId: true, createdBy: true } })
      if (!poll) throw notFound('Poll not found.')
      const member = await requireMember(poll.groupId, userId)
      if (poll.createdBy !== userId && !['OWNER', 'ADMIN'].includes(member.role)) {
        throw forbidden('Only the poll creator or a group admin can close this poll.')
      }
      await prisma.poll.update({ where: { id: pollId }, data: { status: 'CLOSED' } })
      return getPoll(pollId, userId)
    },

    async deletePoll(pollId, userId) {
      const poll = await prisma.poll.findUnique({ where: { id: pollId }, select: { id: true, groupId: true, createdBy: true } })
      if (!poll) throw notFound('Poll not found.')
      const member = await requireMember(poll.groupId, userId)
      if (poll.createdBy !== userId && !['OWNER', 'ADMIN'].includes(member.role)) {
        throw forbidden('Only the poll creator or a group admin can delete this poll.')
      }
      await prisma.poll.delete({ where: { id: pollId } })
    },

    async reactPollOption(pollId, optionId, userId, emoji) {
      const option = await prisma.pollOption.findUnique({
        where: { id: optionId },
        include: { poll: { select: { id: true, groupId: true } } },
      })
      if (!option || option.pollId !== pollId) throw notFound('Poll option not found.')
      await requireMember(option.poll.groupId, userId)
      const existing = await prisma.pollReaction.findUnique({ where: { optionId_userId: { optionId, userId } } })
      if (existing && existing.emoji === emoji) {
        await prisma.pollReaction.delete({ where: { optionId_userId: { optionId, userId } } })
      } else {
        await prisma.pollReaction.upsert({
          where: { optionId_userId: { optionId, userId } },
          create: { optionId, userId, emoji },
          update: { emoji },
        })
      }
      return getPoll(pollId, userId)
    },

    async vetoPollOption(pollId, optionId, userId) {
      const poll = await prisma.poll.findUnique({
        where: { id: pollId },
        include: { options: { select: { id: true } } },
      })
      if (!poll) throw notFound('Poll not found.')
      await requireMember(poll.groupId, userId)
      if (poll.status !== 'ACTIVE' || (poll.deadline && poll.deadline <= new Date())) throw badRequest('This poll is already closed.')
      if (!poll.options.some((opt) => opt.id === optionId)) throw badRequest('That option does not belong to this poll.')
      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
      const recentVeto = await prisma.goldenVeto.findFirst({ where: { userId, createdAt: { gte: thirtyDaysAgo } } })
      if (recentVeto) throw forbidden('You already used your Golden Veto within the last 30 days!')
      await prisma.goldenVeto.create({ data: { pollId, optionId, userId } })
      await notifyUsers(await groupMemberIds(poll.groupId), {
        title: 'Golden Veto dropped! 🚫',
        message: `Someone used their Golden Veto on "${poll.title}".`,
        link: `/app/polls/${pollId}`,
      }, userId)
      return getPoll(pollId, userId)
    },

    async spinPollWinner(pollId, userId, requestedOptionId) {
      const poll = await prisma.poll.findUnique({
        where: { id: pollId },
        include: {
          options: { include: { _count: { select: { votes: true } } } },
          goldenVetos: { select: { optionId: true } },
        },
      })
      if (!poll) throw notFound('Poll not found.')
      const member = await requireMember(poll.groupId, userId)
      if (poll.createdBy !== userId && !['OWNER', 'ADMIN'].includes(member.role)) {
        throw forbidden('Only the poll creator or a group admin can lock the spin wheel winner.')
      }
      let winnerId = requestedOptionId
      if (winnerId) {
        if (!poll.options.some((o) => o.id === winnerId)) throw badRequest('Invalid winning option.')
      } else {
        const vetoed = new Set(poll.goldenVetos.map((v) => v.optionId))
        const eligible = poll.options.filter((o) => !vetoed.has(o.id))
        const pool = eligible.length ? eligible : poll.options
        const maxVotes = Math.max(...pool.map((o) => o._count.votes))
        const topOptions = pool.filter((o) => o._count.votes === maxVotes)
        winnerId = topOptions[Math.floor(Math.random() * topOptions.length)].id
      }
      await prisma.poll.update({ where: { id: pollId }, data: { status: 'CLOSED', winnerOptionId: winnerId } })
      const winnerOption = poll.options.find((o) => o.id === winnerId)
      await notifyUsers(await groupMemberIds(poll.groupId), {
        title: 'Spin Wheel decided! 🎡',
        message: `"${winnerOption?.optionText ?? 'Winner'}" won "${poll.title}"!`,
        link: `/app/polls/${pollId}`,
      }, userId)
      return getPoll(pollId, userId)
    },

    async nudgePoll(pollId, userId) {
      const poll = await prisma.poll.findUnique({
        where: { id: pollId },
        include: {
          options: { include: { votes: { select: { userId: true } } } },
        },
      })
      if (!poll) throw notFound('Poll not found.')
      await requireMember(poll.groupId, userId)
      if (poll.status !== 'ACTIVE') throw badRequest('This poll is already closed.')
      const allMemberIds = await groupMemberIds(poll.groupId)
      const votedIds = new Set(poll.options.flatMap((o) => o.votes.map((v) => v.userId)))
      const waitingIds = allMemberIds.filter((id) => !votedIds.has(id))
      if (waitingIds.length) {
        const votedCount = votedIds.size
        await notifyUsers(waitingIds, {
          title: 'Poll nudge 👀',
          message: `${votedCount || 1} friend(s) are waiting on you for "${poll.title}"!`,
          link: `/app/polls/${pollId}`,
        }, userId)
      }
      return { nudgedCount: waitingIds.length }
    },

    async listPlaces(userId, filters) {
      const groups = await prisma.group.findMany({
        where: { members: { some: { userId } } },
        include: { members: { include: { user: { select: { id: true, maxBudget: true, dealbreakers: true } } } } },
      })
      const groupIds = groups.map((group) => group.id)
      if (!groupIds.length) return []
      const groupBudgets = new Map()
      const groupDealbreakers = new Map()
      for (const g of groups) {
        groupBudgets.set(g.id, g.members.map((m) => m.user.maxBudget).filter((b) => typeof b === 'number'))
        groupDealbreakers.set(g.id, g.members.flatMap((m) => m.user.dealbreakers ?? []))
      }
      const places = await prisma.place.findMany({
        where: {
          groupId: { in: groupIds },
          ...(filters.savedOnly ? { savedBy: { some: { userId } } } : {}),
          ...(filters.category ? { category: filters.category } : {}),
          ...(filters.maxCost !== undefined ? { estimatedCost: { lte: filters.maxCost } } : {}),
          ...(filters.search ? { OR: [{ name: { contains: filters.search, mode: 'insensitive' } }, { address: { contains: filters.search, mode: 'insensitive' } }] } : {}),
        },
        orderBy: { createdAt: 'desc' },
        take: 100,
        include: {
          group: { select: { id: true, name: true } },
          user: { select: publicUser },
          savedBy: { where: { userId }, select: { id: true } },
          swipes: { select: { userId: true, liked: true } },
          outings: { include: { ratings: { select: { placeScore: true } } } },
        },
      })
      return places
        .map((place) => {
          const swipes = place.swipes ?? []
          const likesCount = swipes.filter((s) => s.liked).length
          const passesCount = swipes.filter((s) => !s.liked).length
          const mySwipeRecord = swipes.find((s) => s.userId === userId)
          const scores = (place.outings ?? []).flatMap((o) => (o.ratings ?? []).map((r) => r.placeScore))
          const avgRating = scores.length ? Number((scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1)) : null
          const budgetComfort = computeBudgetComfort(place.estimatedCost, groupBudgets.get(place.groupId) ?? [])
          const clashWarnings = computeClashWarnings(place.tags, groupDealbreakers.get(place.groupId) ?? [])
          return {
            ...place,
            saved: place.savedBy.length > 0,
            savedBy: undefined,
            swipes: undefined,
            outings: undefined,
            likesCount,
            passesCount,
            mySwipe: mySwipeRecord ? mySwipeRecord.liked : null,
            isSquadMatch: likesCount >= 2,
            avgRating,
            ratingCount: scores.length,
            budgetComfort,
            clashWarnings,
            distanceKm: filters.latitude !== undefined && place.latitude !== null
              ? Number(distanceKm({ latitude: filters.latitude, longitude: filters.longitude }, { latitude: place.latitude, longitude: place.longitude }).toFixed(1))
              : null,
          }
        })
        .filter((place) => filters.radiusKm === undefined || (place.distanceKm !== null && place.distanceKm <= filters.radiusKm))
    },

    async swipePlace(placeId, userId, liked) {
      const place = await prisma.place.findUnique({ where: { id: placeId }, select: { id: true, groupId: true, name: true } })
      if (!place) throw notFound('Place not found.')
      await requireMember(place.groupId, userId)
      await prisma.placeSwipe.upsert({
        where: { placeId_userId: { placeId, userId } },
        create: { placeId, userId, liked },
        update: { liked, createdAt: new Date() },
      })
      const likesCount = await prisma.placeSwipe.count({ where: { placeId, liked: true } })
      const isSquadMatch = liked && likesCount >= 2
      if (isSquadMatch) {
        await notifyUsers(await groupMemberIds(place.groupId), {
          title: 'Squad Match! ❤️',
          message: `${likesCount} friends matched on ${place.name}!`,
          link: '/app/discover',
        }, userId)
      }
      return { placeId, liked, likesCount, isSquadMatch }
    },

    async createPlace(groupId, userId, input) {
      await requireMember(groupId, userId)
      const place = await prisma.place.create({
        data: {
          groupId,
          suggestedBy: userId,
          name: input.name,
          address: input.address || null,
          latitude: input.latitude,
          longitude: input.longitude,
          estimatedCost: input.estimatedCost,
          category: input.category,
          tags: input.tags ?? [],
        },
        include: { group: { select: { id: true, name: true } }, user: { select: publicUser } },
      })
      await notifyUsers(await groupMemberIds(groupId), {
        title: 'New place suggestion',
        message: `${input.name} was suggested for your group.`,
        link: '/app/discover',
      }, userId)
      return place
    },

    async deletePlace(placeId, userId) {
      const place = await prisma.place.findUnique({ where: { id: placeId }, select: { id: true, groupId: true, suggestedBy: true } })
      if (!place) throw notFound('Place not found.')
      const member = await requireMember(place.groupId, userId)
      if (place.suggestedBy !== userId && !['OWNER', 'ADMIN'].includes(member.role)) {
        throw forbidden('Only the suggester or a group admin can delete this place.')
      }
      await prisma.place.delete({ where: { id: placeId } })
    },

    async toggleSavedPlace(userId, placeId, saved) {
      const place = await prisma.place.findUnique({ where: { id: placeId }, select: { id: true, groupId: true } })
      if (!place) throw notFound('Place not found.')
      await requireMember(place.groupId, userId)
      if (saved) {
        await prisma.savedPlace.upsert({
          where: { userId_placeId: { userId, placeId } },
          create: { userId, placeId },
          update: {},
        })
      } else {
        await prisma.savedPlace.deleteMany({ where: { userId, placeId } })
      }
      return { saved }
    },

    async listSavedPlaces(userId) {
      return prisma.savedPlace.findMany({
        where: { userId, place: { group: { members: { some: { userId } } } } },
        orderBy: { createdAt: 'desc' },
        include: { place: { include: { group: { select: { id: true, name: true } }, user: { select: publicUser } } } },
      })
    },

    async listOutings(userId) {
      const groups = await prisma.group.findMany({ where: { members: { some: { userId } } }, select: { id: true } })
      const outings = await prisma.outing.findMany({
        where: { groupId: { in: groups.map((group) => group.id) }, status: { not: 'CANCELLED' } },
        orderBy: { eventDate: 'asc' },
        include: {
          group: { select: { id: true, name: true } },
          place: true,
          attendees: { where: { response: 'GOING' }, select: { id: true } },
          _count: { select: { attendees: true } },
        },
      })
      return outings.map((outing) => {
        const hidden = isMysteryHidden(outing)
        return {
          ...outing,
          mysteryHidden: hidden,
          place: hidden ? null : outing.place,
          date: dateOnly(outing.eventDate),
          status: outing.eventDate < new Date() ? 'past' : 'upcoming',
          placeName: hidden ? '🎭 Mystery Spot (Reveals on day!)' : (outing.place?.name ?? outing.meetingPoint ?? 'Place to be decided'),
          going: outing.attendees.length,
          total: outing._count.attendees,
        }
      })
    },

    async createMysteryOuting(groupId, userId, input) {
      await requireMember(groupId, userId)
      const places = await prisma.place.findMany({
        where: {
          groupId,
          ...(input.maxBudget != null ? { OR: [{ estimatedCost: null }, { estimatedCost: { lte: input.maxBudget } }] } : {}),
        },
      })
      const chosen = places.length ? places[Math.floor(Math.random() * places.length)] : null
      const memberIds = await groupMemberIds(groupId)
      const remindAt = new Date(Math.max(Date.now(), input.eventDate.getTime() - 24 * 60 * 60 * 1000))
      const outing = await prisma.outing.create({
        data: {
          groupId,
          title: input.title,
          eventDate: input.eventDate,
          placeId: chosen?.id ?? null,
          meetingPoint: chosen?.address || chosen?.name || 'Surprise location',
          budget: input.maxBudget ?? chosen?.estimatedCost ?? null,
          isMystery: true,
          attendees: { create: memberIds.map((memberId) => ({ userId: memberId })) },
          reminders: { create: memberIds.map((memberId) => ({ userId: memberId, remindAt })) },
        },
      })
      await notifyUsers(memberIds, {
        title: 'Mystery Meetup planned! 🎭',
        message: `${input.title} — destination is secret until meetup day!`,
        link: `/app/outings/${outing.id}`,
      }, userId)
      return getOuting(outing.id, userId)
    },

    async revealMysteryOuting(outingId, userId) {
      const outing = await prisma.outing.findUnique({ where: { id: outingId }, select: { id: true, groupId: true, title: true } })
      if (!outing) throw notFound('Outing not found.')
      await requireMember(outing.groupId, userId)
      await prisma.outing.update({ where: { id: outingId }, data: { revealedAt: new Date() } })
      await notifyUsers(await groupMemberIds(outing.groupId), {
        title: 'Mystery Spot Revealed! 🎁',
        message: `Check where you're going for "${outing.title}"!`,
        link: `/app/outings/${outingId}`,
      }, userId)
      return getOuting(outingId, userId)
    },

    async updateOuting(outingId, userId, input) {
      const outing = await prisma.outing.findUnique({ where: { id: outingId } })
      if (!outing) throw notFound('Outing not found.')
      await requireMember(outing.groupId, userId)
      const previousData = { title: outing.title, eventDate: outing.eventDate.toISOString(), meetingPoint: outing.meetingPoint, budget: outing.budget }
      await prisma.outing.update({
        where: { id: outingId },
        data: {
          ...(input.title !== undefined ? { title: input.title } : {}),
          ...(input.eventDate !== undefined ? { eventDate: input.eventDate } : {}),
          ...(input.meetingPoint !== undefined ? { meetingPoint: input.meetingPoint || null } : {}),
          ...(input.budget !== undefined ? { budget: input.budget } : {}),
        },
      })
      if (prisma.auditLog?.create) {
        await prisma.auditLog.create({
          data: {
            groupId: outing.groupId,
            actorId: userId,
            action: 'UPDATE_OUTING',
            entityType: 'OUTING',
            entityId: outingId,
            summary: `Edited outing "${outing.title}" (${Object.keys(input).join(', ')})`,
            previousData,
          },
        })
      }
      return getOuting(outingId, userId)
    },

    async deleteOuting(outingId, userId) {
      const outing = await prisma.outing.findUnique({ where: { id: outingId }, select: { id: true, groupId: true } })
      if (!outing) throw notFound('Outing not found.')
      const member = await requireMember(outing.groupId, userId)
      if (!['OWNER', 'ADMIN'].includes(member.role)) {
        throw forbidden('Only group owners and admins can delete outings.')
      }
      await prisma.outing.delete({ where: { id: outingId } })
    },

    async createOuting(groupId, userId, input) {
      await requireMember(groupId, userId)
      if (input.placeId) {
        const place = await prisma.place.findUnique({ where: { id: input.placeId }, select: { groupId: true } })
        if (!place || place.groupId !== groupId) throw badRequest('Choose a place suggested to this group.')
      }
      const memberIds = await groupMemberIds(groupId)
      const remindAt = new Date(Math.max(Date.now(), input.eventDate.getTime() - 24 * 60 * 60 * 1000))
      const outing = await prisma.outing.create({
        data: {
          groupId,
          title: input.title,
          eventDate: input.eventDate,
          placeId: input.placeId,
          meetingPoint: input.meetingPoint || null,
          budget: input.budget,
          attendees: { create: memberIds.map((memberId) => ({ userId: memberId })) },
          reminders: { create: memberIds.map((memberId) => ({ userId: memberId, remindAt })) },
        },
        include: { group: { select: { id: true, name: true } }, place: true },
      })
      await notifyUsers(memberIds, {
        title: 'New outing planned',
        message: `${input.title} is on the calendar.`,
        link: `/app/outings/${outing.id}`,
      }, userId)
      return outing
    },

    getOuting,

    async rsvp(outingId, userId, response) {
      const outing = await prisma.outing.findUnique({ where: { id: outingId }, select: { id: true, groupId: true, title: true, eventDate: true, status: true } })
      if (!outing) throw notFound('Outing not found.')
      await requireMember(outing.groupId, userId)
      if (outing.status === 'CANCELLED' || outing.eventDate < new Date()) throw badRequest('RSVPs are closed for this outing.')
      await prisma.outingAttendee.upsert({
        where: { outingId_userId: { outingId, userId } },
        create: { outingId, userId, response },
        update: { response },
      })
      await notifyUsers(await groupMemberIds(outing.groupId), {
        title: 'RSVP updated',
        message: 'A group member updated their outing RSVP.',
        link: `/app/outings/${outingId}`,
      }, userId)
      return getOuting(outingId, userId)
    },

    async updateLiveStatus(outingId, userId, status) {
      const outing = await prisma.outing.findUnique({ where: { id: outingId }, select: { id: true, groupId: true } })
      if (!outing) throw notFound('Outing not found.')
      await requireMember(outing.groupId, userId)
      const nextStatus = status === 'NONE' ? null : status
      await prisma.outingAttendee.upsert({
        where: { outingId_userId: { outingId, userId } },
        create: { outingId, userId, liveStatus: nextStatus, liveStatusAt: nextStatus ? new Date() : null },
        update: { liveStatus: nextStatus, liveStatusAt: nextStatus ? new Date() : null },
      })
      return getOuting(outingId, userId)
    },

    async addPackingItem(outingId, userId, input) {
      const outing = await prisma.outing.findUnique({ where: { id: outingId }, select: { id: true, groupId: true } })
      if (!outing) throw notFound('Outing not found.')
      await requireMember(outing.groupId, userId)
      await prisma.packingItem.create({
        data: { outingId, label: input.label, emoji: input.emoji || '🎒' },
      })
      return getOuting(outingId, userId)
    },

    async toggleClaimPackingItem(outingId, itemId, userId) {
      const item = await prisma.packingItem.findUnique({
        where: { id: itemId },
        include: { outing: { select: { id: true, groupId: true } } },
      })
      if (!item || item.outingId !== outingId) throw notFound('Packing item not found.')
      await requireMember(item.outing.groupId, userId)
      const nextClaimedById = item.claimedById === userId ? null : (item.claimedById ? item.claimedById : userId)
      if (item.claimedById && item.claimedById !== userId) {
        throw conflict('Someone else already claimed this item!')
      }
      await prisma.packingItem.update({
        where: { id: itemId },
        data: { claimedById: nextClaimedById },
      })
      return getOuting(outingId, userId)
    },

    async deletePackingItem(outingId, itemId, userId) {
      const item = await prisma.packingItem.findUnique({
        where: { id: itemId },
        include: { outing: { select: { id: true, groupId: true } } },
      })
      if (!item || item.outingId !== outingId) throw notFound('Packing item not found.')
      await requireMember(item.outing.groupId, userId)
      await prisma.packingItem.delete({ where: { id: itemId } })
      return getOuting(outingId, userId)
    },

    async updateScrapbook(outingId, userId, scrapbookNote) {
      const outing = await prisma.outing.findUnique({ where: { id: outingId }, select: { id: true, groupId: true } })
      if (!outing) throw notFound('Outing not found.')
      await requireMember(outing.groupId, userId)
      await prisma.outing.update({
        where: { id: outingId },
        data: { scrapbookNote: scrapbookNote || null },
      })
      return getOuting(outingId, userId)
    },

    async updateLiveLocation(outingId, userId, { lat, lng, durationMinutes = 120, stop = false }) {
      const outing = await prisma.outing.findUnique({ where: { id: outingId }, select: { id: true, groupId: true } })
      if (!outing) throw notFound('Outing not found.')
      await requireMember(outing.groupId, userId)
      if (stop || lat == null || lng == null) {
        await prisma.outingAttendee.upsert({
          where: { outingId_userId: { outingId, userId } },
          create: { outingId, userId, liveLat: null, liveLng: null, liveLocExpiresAt: null },
          update: { liveLat: null, liveLng: null, liveLocExpiresAt: null },
        })
      } else {
        const expiresAt = new Date(Date.now() + durationMinutes * 60 * 1000)
        await prisma.outingAttendee.upsert({
          where: { outingId_userId: { outingId, userId } },
          create: { outingId, userId, liveLat: lat, liveLng: lng, liveLocExpiresAt: expiresAt },
          update: { liveLat: lat, liveLng: lng, liveLocExpiresAt: expiresAt },
        })
      }
      return getOuting(outingId, userId)
    },

    async addOutingPhoto(outingId, userId, { imageData, caption }) {
      const outing = await prisma.outing.findUnique({ where: { id: outingId }, select: { id: true, groupId: true } })
      if (!outing) throw notFound('Outing not found.')
      await requireMember(outing.groupId, userId)
      await prisma.outingPhoto.create({
        data: { outingId, userId, imageData, caption: caption || null },
      })
      return getOuting(outingId, userId)
    },

    async deleteOutingPhoto(outingId, photoId, userId) {
      const photo = await prisma.outingPhoto.findUnique({
        where: { id: photoId },
        include: { outing: { select: { groupId: true } } },
      })
      if (!photo || photo.outingId !== outingId) throw notFound('Photo not found.')
      const member = await requireMember(photo.outing.groupId, userId)
      if (photo.userId !== userId && !['OWNER', 'ADMIN'].includes(member.role)) {
        throw forbidden('Only the uploader or a group admin can delete this photo.')
      }
      await prisma.outingPhoto.delete({ where: { id: photoId } })
      return getOuting(outingId, userId)
    },

    async rateOuting(outingId, userId, { placeScore, vibeScore, hostScore, comment }) {
      const outing = await prisma.outing.findUnique({ where: { id: outingId }, select: { id: true, groupId: true } })
      if (!outing) throw notFound('Outing not found.')
      await requireMember(outing.groupId, userId)
      await prisma.outingRating.upsert({
        where: { outingId_userId: { outingId, userId } },
        create: { outingId, userId, placeScore, vibeScore, hostScore, comment: comment || null },
        update: { placeScore, vibeScore, hostScore, comment: comment || null },
      })
      return getOuting(outingId, userId)
    },

    async postOutingMessage(outingId, userId, { text }) {
      const outing = await prisma.outing.findUnique({ where: { id: outingId }, select: { id: true, groupId: true } })
      if (!outing) throw notFound('Outing not found.')
      await requireMember(outing.groupId, userId)
      await prisma.outingMessage.create({ data: { outingId, userId, text } })
      return getOuting(outingId, userId)
    },

    async reactOutingMessage(outingId, msgId, userId, emoji) {
      const msg = await prisma.outingMessage.findUnique({
        where: { id: msgId },
        include: { outing: { select: { groupId: true } } },
      })
      if (!msg || msg.outingId !== outingId) throw notFound('Message not found.')
      await requireMember(msg.outing.groupId, userId)
      const reactions = typeof msg.reactions === 'object' && msg.reactions !== null ? { ...msg.reactions } : {}
      const list = Array.isArray(reactions[emoji]) ? [...reactions[emoji]] : []
      const idx = list.indexOf(userId)
      if (idx >= 0) list.splice(idx, 1)
      else list.push(userId)
      if (list.length) reactions[emoji] = list
      else delete reactions[emoji]
      await prisma.outingMessage.update({ where: { id: msgId }, data: { reactions } })
      return getOuting(outingId, userId)
    },

    async deleteOutingMessage(outingId, msgId, userId) {
      const msg = await prisma.outingMessage.findUnique({
        where: { id: msgId },
        include: { outing: { select: { groupId: true } } },
      })
      if (!msg || msg.outingId !== outingId) throw notFound('Message not found.')
      const member = await requireMember(msg.outing.groupId, userId)
      if (msg.userId !== userId && !['OWNER', 'ADMIN'].includes(member.role)) {
        throw forbidden('Only the author or a group admin can delete this message.')
      }
      await prisma.outingMessage.delete({ where: { id: msgId } })
      return getOuting(outingId, userId)
    },

    async listExpenses(groupId, userId) {
      await requireMember(groupId, userId)
      return prisma.expense.findMany({
        where: { groupId },
        orderBy: { createdAt: 'desc' },
        include: {
          payer: { select: publicUser },
          shares: { include: { user: { select: publicUser } } },
          items: { orderBy: { createdAt: 'asc' } },
          outing: { select: { id: true, title: true } },
        },
      })
    },

    async createExpense(groupId, userId, input) {
      await requireMember(groupId, userId)
      const members = await prisma.groupMember.findMany({ where: { groupId }, select: { userId: true } })
      if (input.outingId) {
        const outing = await prisma.outing.findUnique({ where: { id: input.outingId }, select: { groupId: true } })
        if (!outing || outing.groupId !== groupId) throw badRequest('Choose an outing from this group.')
      }

      if (input.items?.length) {
        const totalFromItems = input.items.reduce((s, it) => s + it.price, 0)
        const sharesData = computeItemizedShares(input.items, userId)
        return prisma.expense.create({
          data: {
            groupId,
            outingId: input.outingId,
            paidBy: userId,
            description: input.description,
            amount: totalFromItems,
            items: {
              create: input.items.map((it) => ({
                name: it.name,
                price: it.price,
                claimedByIds: it.claimedByIds?.length ? it.claimedByIds : [userId],
              })),
            },
            shares: { create: sharesData },
          },
          include: {
            payer: { select: publicUser },
            shares: { include: { user: { select: publicUser } } },
            items: { orderBy: { createdAt: 'asc' } },
            outing: { select: { id: true, title: true } },
          },
        })
      }

      if (input.isLuckyDraw) {
        const treaterId = input.treatedBy || userId
        if (!members.some((member) => member.userId === treaterId)) {
          throw badRequest('Treat Hero must be a group member.')
        }
        return prisma.expense.create({
          data: {
            groupId,
            outingId: input.outingId,
            paidBy: treaterId,
            description: input.description,
            amount: input.amount,
            isLuckyDraw: true,
            shares: {
              create: [{ userId: treaterId, amount: input.amount, settledAt: new Date() }],
            },
          },
          include: { payer: { select: publicUser }, shares: { include: { user: { select: publicUser } } }, items: true, outing: { select: { id: true, title: true } } },
        })
      }

      const participants = input.participantIds ?? members.map((member) => member.userId)
      if (new Set(participants).size !== participants.length || participants.some((id) => !members.some((member) => member.userId === id))) {
        throw badRequest('All expense participants must be unique members of the group.')
      }
      if (!participants.includes(userId)) throw badRequest('Include yourself in the expense split.')
      const base = Math.floor(input.amount / participants.length)
      let remainder = input.amount % participants.length
      return prisma.expense.create({
        data: {
          groupId,
          outingId: input.outingId,
          paidBy: userId,
          description: input.description,
          amount: input.amount,
          shares: {
            create: participants.map((participantId) => {
              const share = base + (remainder > 0 ? 1 : 0)
              remainder -= 1
              return { userId: participantId, amount: share, ...(participantId === userId ? { settledAt: new Date() } : {}) }
            }),
          },
        },
        include: { payer: { select: publicUser }, shares: { include: { user: { select: publicUser } } }, items: true, outing: { select: { id: true, title: true } } },
      })
    },

    async toggleClaimExpenseItem(expenseId, itemId, userId) {
      const expense = await prisma.expense.findUnique({
        where: { id: expenseId },
        include: { items: { orderBy: { createdAt: 'asc' } } },
      })
      if (!expense) throw notFound('Expense not found.')
      await requireMember(expense.groupId, userId)
      const item = expense.items.find((i) => i.id === itemId)
      if (!item) throw notFound('Receipt item not found.')
      const current = new Set(item.claimedByIds ?? [])
      if (current.has(userId)) current.delete(userId)
      else current.add(userId)
      const nextClaimers = Array.from(current)
      await prisma.expenseItem.update({
        where: { id: itemId },
        data: { claimedByIds: nextClaimers },
      })
      const updatedItems = expense.items.map((i) => (i.id === itemId ? { ...i, claimedByIds: nextClaimers } : i))
      const newShares = computeItemizedShares(updatedItems, expense.paidBy)
      await prisma.$transaction(async (tx) => {
        await tx.expenseShare.deleteMany({ where: { expenseId } })
        await tx.expenseShare.createMany({
          data: newShares.map((s) => ({ ...s, expenseId })),
        })
      })
      return prisma.expense.findUnique({
        where: { id: expenseId },
        include: {
          payer: { select: publicUser },
          shares: { include: { user: { select: publicUser } } },
          items: { orderBy: { createdAt: 'asc' } },
          outing: { select: { id: true, title: true } },
        },
      })
    },

    async listAuditLogs(groupId, userId) {
      await requireMember(groupId, userId)
      return prisma.auditLog.findMany({
        where: { groupId },
        orderBy: { createdAt: 'desc' },
        take: 25,
        include: { actor: { select: publicUser } },
      })
    },

    async undoAuditLog(groupId, logId, userId) {
      const member = await requireMember(groupId, userId)
      const log = await prisma.auditLog.findUnique({ where: { id: logId } })
      if (!log || log.groupId !== groupId) throw notFound('Audit entry not found.')
      if (log.actorId !== userId && !['OWNER', 'ADMIN'].includes(member.role)) {
        throw forbidden('Only the actor or a group admin can undo this change.')
      }
      if (log.undoneAt) throw badRequest('This change was already undone.')
      if (!log.previousData) throw badRequest('No snapshot available to undo.')

      const prev = log.previousData
      if (log.entityType === 'GROUP') {
        await prisma.group.update({
          where: { id: log.entityId },
          data: { name: prev.name, description: prev.description, vibe: prev.vibe },
        })
      } else if (log.entityType === 'OUTING') {
        await prisma.outing.update({
          where: { id: log.entityId },
          data: {
            title: prev.title,
            eventDate: new Date(prev.eventDate),
            meetingPoint: prev.meetingPoint,
            budget: prev.budget,
          },
        })
      }
      await prisma.auditLog.update({ where: { id: logId }, data: { undoneAt: new Date() } })
      return { undone: true }
    },

    async settleExpenseShare(userId, expenseId, shareId, settled) {
      const share = await prisma.expenseShare.findUnique({
        where: { id: shareId },
        include: { expense: { select: { id: true, groupId: true, paidBy: true } } },
      })
      if (!share || share.expenseId !== expenseId) throw notFound('Expense share not found.')
      await requireMember(share.expense.groupId, userId)
      if (share.userId !== userId && share.expense.paidBy !== userId) throw forbidden('Only the participant or payer can update this settlement.')
      return prisma.expenseShare.update({
        where: { id: shareId },
        data: { settledAt: settled ? (share.settledAt ?? new Date()) : null },
        include: { user: { select: publicUser } },
      })
    },

    async deleteExpense(expenseId, userId) {
      const expense = await prisma.expense.findUnique({ where: { id: expenseId }, select: { id: true, groupId: true, paidBy: true } })
      if (!expense) throw notFound('Expense not found.')
      const member = await requireMember(expense.groupId, userId)
      if (expense.paidBy !== userId && !['OWNER', 'ADMIN'].includes(member.role)) {
        throw forbidden('Only the payer or a group admin can delete this expense.')
      }
      await prisma.expense.delete({ where: { id: expenseId } })
    },

    async calendar(userId, { from, to }) {
      const groups = await prisma.group.findMany({ where: { members: { some: { userId } } }, select: { id: true } })
      const start = from ?? new Date()
      const end = to ?? new Date(start.getTime() + 180 * 24 * 60 * 60 * 1000)
      if (end.getTime() - start.getTime() > 366 * 24 * 60 * 60 * 1000) throw badRequest('Calendar range cannot exceed one year.')
      return prisma.outing.findMany({
        where: { groupId: { in: groups.map((group) => group.id) }, eventDate: { gte: start, lte: end }, status: { not: 'CANCELLED' } },
        orderBy: { eventDate: 'asc' },
        include: { group: { select: { id: true, name: true } }, place: true },
      })
    },

    async notifications(userId) {
      return prisma.notification.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 100 })
    },

    async markNotificationRead(userId, notificationId) {
      const result = await prisma.notification.updateMany({ where: { id: notificationId, userId }, data: { isRead: true } })
      if (!result.count) throw notFound('Notification not found.')
    },

    async markAllNotificationsRead(userId) {
      await prisma.notification.updateMany({ where: { userId, isRead: false }, data: { isRead: true } })
    },

    async deleteNotification(userId, notificationId) {
      const result = await prisma.notification.deleteMany({ where: { id: notificationId, userId } })
      if (!result.count) throw notFound('Notification not found.')
    },

    async markDueReminders() {
      const due = await prisma.reminder.findMany({
        where: { sentAt: null, remindAt: { lte: new Date() } },
        take: 100,
        include: { outing: { select: { id: true, title: true, eventDate: true } } },
      })
      for (const reminder of due) {
        await prisma.$transaction(async (tx) => {
          const claimed = await tx.reminder.updateMany({ where: { id: reminder.id, sentAt: null }, data: { sentAt: new Date() } })
          if (claimed.count) {
            await tx.notification.create({
              data: {
                userId: reminder.userId,
                title: 'Outing reminder',
                message: `${reminder.outing.title} is coming up on ${dateOnly(reminder.outing.eventDate)}.`,
                link: `/app/outings/${reminder.outing.id}`,
              },
            })
          }
        })
      }
      // Auto-close expired polls and announce winners
      const expiredPolls = prisma.poll?.findMany ? await prisma.poll.findMany({
        where: { status: 'ACTIVE', deadline: { lte: new Date() } },
        include: { options: { include: { _count: { select: { votes: true } } } } },
      }) : []
      for (const ep of expiredPolls) {
        const sorted = [...ep.options].sort((a, b) => b._count.votes - a._count.votes)
        const winner = sorted[0]
        await prisma.poll.update({ where: { id: ep.id }, data: { status: 'CLOSED', ...(winner ? { winnerOptionId: winner.id } : {}) } })
        const memberIds = await groupMemberIds(ep.groupId)
        await notifyUsers(memberIds, {
          title: 'Poll auto-closed ⏰',
          message: `"${ep.title}" closed! Winner: ${winner?.optionText ?? 'No votes'}`,
          link: `/app/polls/${ep.id}`,
        })
      }
      return due.length + expiredPolls.length
    },
  }
}
