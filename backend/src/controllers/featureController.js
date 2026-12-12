import { z } from 'zod'
import {
  availabilitySlotSchema,
  availabilityToPollSchema,
  calendarQuerySchema,
  createExpenseSchema,
  createGroupSchema,
  createOutingSchema,
  createPlaceSchema,
  createPollSchema,
  expenseSettlementSchema,
  googlePlacesQuerySchema,
  inviteSchema,
  liveLocationSchema,
  liveStatusSchema,
  memberRoleSchema,
  mysteryOutingSchema,
  outingMessageReactSchema,
  outingMessageSchema,
  outingPhotoSchema,
  outingRatingSchema,
  packingItemSchema,
  placeSwipeSchema,
  placesQuerySchema,
  pollReactionSchema,
  pollSpinSchema,
  pollVetoSchema,
  rsvpSchema,
  scrapbookSchema,
  updateGroupSchema,
  updateOutingSchema,
  voteSchema,
} from '../validators/features.js'

const uuid = z.string().uuid()

export function createFeatureController({ features, googlePlaces }) {
  const id = (value) => uuid.parse(value)

  return {
    async dashboard(req, res) {
      res.json(await features.dashboard(req.user.id))
    },
    async listGroups(req, res) {
      res.json({ groups: await features.listGroups(req.user.id) })
    },
    async createGroup(req, res) {
      res.status(201).json({ group: await features.createGroup(req.user.id, createGroupSchema.parse(req.body)) })
    },
    async getGroup(req, res) {
      res.json({ group: await features.getGroup(id(req.params.groupId), req.user.id) })
    },
    async updateGroup(req, res) {
      res.json({ group: await features.updateGroup(id(req.params.groupId), req.user.id, updateGroupSchema.parse(req.body)) })
    },
    async deleteGroup(req, res) {
      await features.deleteGroup(id(req.params.groupId), req.user.id)
      res.status(204).end()
    },
    async updateMemberRole(req, res) {
      const { role } = memberRoleSchema.parse(req.body)
      res.json({ member: await features.updateMemberRole(id(req.params.groupId), req.user.id, id(req.params.memberId), role) })
    },
    async removeMember(req, res) {
      await features.removeMember(id(req.params.groupId), req.user.id, id(req.params.memberId))
      res.status(204).end()
    },
    async createInvitation(req, res) {
      res.status(201).json(await features.createInvitation(id(req.params.groupId), req.user.id))
    },
    async redeemInvitation(req, res) {
      res.json(await features.redeemInvitation(req.user.id, inviteSchema.parse(req.body).code))
    },
    async createPoll(req, res) {
      res.status(201).json({ poll: await features.createPoll(id(req.params.groupId), req.user.id, createPollSchema.parse(req.body)) })
    },
    async getPoll(req, res) {
      res.json({ poll: await features.getPoll(id(req.params.pollId), req.user.id) })
    },
    async vote(req, res) {
      const { optionId } = voteSchema.parse(req.body)
      res.json({ poll: await features.vote(id(req.params.pollId), req.user.id, optionId) })
    },
    async closePoll(req, res) {
      res.json({ poll: await features.closePoll(id(req.params.pollId), req.user.id) })
    },
    async deletePoll(req, res) {
      await features.deletePoll(id(req.params.pollId), req.user.id)
      res.status(204).end()
    },
    async reactPollOption(req, res) {
      const { emoji } = pollReactionSchema.parse(req.body)
      res.json({ poll: await features.reactPollOption(id(req.params.pollId), id(req.params.optionId), req.user.id, emoji) })
    },
    async vetoPollOption(req, res) {
      const { optionId } = pollVetoSchema.parse(req.body)
      res.json({ poll: await features.vetoPollOption(id(req.params.pollId), optionId, req.user.id) })
    },
    async spinPollWinner(req, res) {
      const { optionId } = pollSpinSchema.parse(req.body ?? {})
      res.json({ poll: await features.spinPollWinner(id(req.params.pollId), req.user.id, optionId) })
    },
    async nudgePoll(req, res) {
      res.json(await features.nudgePoll(id(req.params.pollId), req.user.id))
    },
    async getAvailability(req, res) {
      res.json(await features.getAvailability(id(req.params.groupId), req.user.id))
    },
    async setAvailabilitySlot(req, res) {
      res.json(await features.setAvailabilitySlot(id(req.params.groupId), req.user.id, availabilitySlotSchema.parse(req.body)))
    },
    async availabilityToPoll(req, res) {
      res.status(201).json({ poll: await features.availabilityToPoll(id(req.params.groupId), req.user.id, availabilityToPollSchema.parse(req.body)) })
    },
    async listAuditLogs(req, res) {
      res.json({ logs: await features.listAuditLogs(id(req.params.groupId), req.user.id) })
    },
    async undoAuditLog(req, res) {
      res.json(await features.undoAuditLog(id(req.params.groupId), id(req.params.logId), req.user.id))
    },
    async listPlaces(req, res) {
      res.json({ places: await features.listPlaces(req.user.id, placesQuerySchema.parse(req.query)) })
    },
    async searchGooglePlaces(req, res) {
      const q = googlePlacesQuerySchema.parse(req.query)
      res.json(await googlePlaces.search(q))
    },
    async swipePlace(req, res) {
      const { liked } = placeSwipeSchema.parse(req.body)
      res.json(await features.swipePlace(id(req.params.placeId), req.user.id, liked))
    },
    async createPlace(req, res) {
      res.status(201).json({ place: await features.createPlace(id(req.params.groupId), req.user.id, createPlaceSchema.parse(req.body)) })
    },
    async deletePlace(req, res) {
      await features.deletePlace(id(req.params.placeId), req.user.id)
      res.status(204).end()
    },
    async toggleSavedPlace(req, res) {
      const body = z.object({ saved: z.boolean() }).strict().parse(req.body)
      res.json(await features.toggleSavedPlace(req.user.id, id(req.params.placeId), body.saved))
    },
    async listSavedPlaces(req, res) {
      res.json({ places: await features.listSavedPlaces(req.user.id) })
    },
    async listOutings(req, res) {
      res.json({ outings: await features.listOutings(req.user.id) })
    },
    async createOuting(req, res) {
      res.status(201).json({ outing: await features.createOuting(id(req.params.groupId), req.user.id, createOutingSchema.parse(req.body)) })
    },
    async getOuting(req, res) {
      res.json({ outing: await features.getOuting(id(req.params.outingId), req.user.id) })
    },
    async rsvp(req, res) {
      const { response } = rsvpSchema.parse(req.body)
      res.json({ outing: await features.rsvp(id(req.params.outingId), req.user.id, response) })
    },
    async updateLiveStatus(req, res) {
      const { status } = liveStatusSchema.parse(req.body)
      res.json({ outing: await features.updateLiveStatus(id(req.params.outingId), req.user.id, status) })
    },
    async addPackingItem(req, res) {
      res.status(201).json({ outing: await features.addPackingItem(id(req.params.outingId), req.user.id, packingItemSchema.parse(req.body)) })
    },
    async toggleClaimPackingItem(req, res) {
      res.json({ outing: await features.toggleClaimPackingItem(id(req.params.outingId), id(req.params.itemId), req.user.id) })
    },
    async deletePackingItem(req, res) {
      res.json({ outing: await features.deletePackingItem(id(req.params.outingId), id(req.params.itemId), req.user.id) })
    },
    async updateScrapbook(req, res) {
      const { scrapbookNote } = scrapbookSchema.parse(req.body)
      res.json({ outing: await features.updateScrapbook(id(req.params.outingId), req.user.id, scrapbookNote) })
    },
    async createMysteryOuting(req, res) {
      res.status(201).json({ outing: await features.createMysteryOuting(id(req.params.groupId), req.user.id, mysteryOutingSchema.parse(req.body)) })
    },
    async revealMysteryOuting(req, res) {
      res.json({ outing: await features.revealMysteryOuting(id(req.params.outingId), req.user.id) })
    },
    async updateOuting(req, res) {
      res.json({ outing: await features.updateOuting(id(req.params.outingId), req.user.id, updateOutingSchema.parse(req.body)) })
    },
    async deleteOuting(req, res) {
      await features.deleteOuting(id(req.params.outingId), req.user.id)
      res.status(204).end()
    },
    async updateLiveLocation(req, res) {
      res.json({ outing: await features.updateLiveLocation(id(req.params.outingId), req.user.id, liveLocationSchema.parse(req.body)) })
    },
    async addOutingPhoto(req, res) {
      res.status(201).json({ outing: await features.addOutingPhoto(id(req.params.outingId), req.user.id, outingPhotoSchema.parse(req.body)) })
    },
    async deleteOutingPhoto(req, res) {
      res.json({ outing: await features.deleteOutingPhoto(id(req.params.outingId), id(req.params.photoId), req.user.id) })
    },
    async rateOuting(req, res) {
      res.json({ outing: await features.rateOuting(id(req.params.outingId), req.user.id, outingRatingSchema.parse(req.body)) })
    },
    async postOutingMessage(req, res) {
      res.status(201).json({ outing: await features.postOutingMessage(id(req.params.outingId), req.user.id, outingMessageSchema.parse(req.body)) })
    },
    async reactOutingMessage(req, res) {
      const { emoji } = outingMessageReactSchema.parse(req.body)
      res.json({ outing: await features.reactOutingMessage(id(req.params.outingId), id(req.params.msgId), req.user.id, emoji) })
    },
    async deleteOutingMessage(req, res) {
      res.json({ outing: await features.deleteOutingMessage(id(req.params.outingId), id(req.params.msgId), req.user.id) })
    },
    async deleteExpense(req, res) {
      await features.deleteExpense(id(req.params.expenseId), req.user.id)
      res.status(204).end()
    },
    async toggleClaimExpenseItem(req, res) {
      res.json({ expense: await features.toggleClaimExpenseItem(id(req.params.expenseId), id(req.params.itemId), req.user.id) })
    },
    async listExpenses(req, res) {
      res.json({ expenses: await features.listExpenses(id(req.params.groupId), req.user.id) })
    },
    async createExpense(req, res) {
      res.status(201).json({ expense: await features.createExpense(id(req.params.groupId), req.user.id, createExpenseSchema.parse(req.body)) })
    },
    async settleExpenseShare(req, res) {
      const { settled } = expenseSettlementSchema.parse(req.body)
      res.json({ share: await features.settleExpenseShare(req.user.id, id(req.params.expenseId), id(req.params.shareId), settled) })
    },
    async calendar(req, res) {
      res.json({ outings: await features.calendar(req.user.id, calendarQuerySchema.parse(req.query)) })
    },
    async notifications(req, res) {
      res.json({ notifications: await features.notifications(req.user.id) })
    },
    async markNotificationRead(req, res) {
      await features.markNotificationRead(req.user.id, id(req.params.notificationId))
      res.status(204).end()
    },
    async markAllNotificationsRead(req, res) {
      await features.markAllNotificationsRead(req.user.id)
      res.status(204).end()
    },
    async deleteNotification(req, res) {
      await features.deleteNotification(req.user.id, id(req.params.notificationId))
      res.status(204).end()
    },
  }
}
