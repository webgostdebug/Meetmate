// TEMPORARY sample data for Phase 1 (UI only).
// In Phase 2-5 every export here is replaced by a real API call from services/api.js.
export const currentUser = { id: 'u1', name: 'Aarav Kumar', email: 'aarav@example.com' }

export const groups = [
  { id: 'g1', name: 'Weekend Wanderers', description: 'Monthly escapes from the city.', members: 5, role: 'owner' },
  { id: 'g2', name: 'College Crew', description: 'Old friends, new plans.', members: 8, role: 'member' },
  { id: 'g3', name: 'Foodie Friends', description: 'Always hungry, always planning.', members: 4, role: 'admin' },
]

export const members = [
  { id: 'u1', name: 'Aarav Kumar', role: 'owner', city: 'Chennai', lat: 13.0827, lng: 80.2707 },
  { id: 'u2', name: 'Meera Nair', role: 'admin', city: 'Bengaluru', lat: 12.9716, lng: 77.5946 },
  { id: 'u3', name: 'Rohan Das', role: 'member', city: 'Hyderabad', lat: 17.385, lng: 78.4867 },
  { id: 'u4', name: 'Isha Patel', role: 'member', city: 'Pune', lat: 18.5204, lng: 73.8567 },
  { id: 'u5', name: 'Karthik S', role: 'member', city: 'Coimbatore', lat: 11.0168, lng: 76.9558 },
]

export const polls = [
  { id: 'p1', groupId: 'g1', title: 'Which weekend works best?', type: 'date', deadline: '2026-12-12', votes: 4,
    options: [{ id: 'o1', text: 'Dec 19-20', votes: 2 }, { id: 'o2', text: 'Dec 26-27', votes: 1 }, { id: 'o3', text: 'Jan 2-3', votes: 1 }] },
  { id: 'p2', groupId: 'g1', title: 'Budget per person?', type: 'budget', deadline: '2026-12-14', votes: 3,
    options: [{ id: 'o4', text: 'Under Rs 2,000', votes: 1 }, { id: 'o5', text: 'Rs 2,000-4,000', votes: 2 }, { id: 'o6', text: 'Rs 4,000+', votes: 0 }] },
]

export const places = [
  { id: 'pl1', name: 'Yelagiri Hills', address: 'Yelagiri, Tamil Nadu', lat: 12.5833, lng: 78.6333, cost: 2500, by: 'Meera Nair' },
  { id: 'pl2', name: 'Pondicherry Beach Cafes', address: 'Promenade, Puducherry', lat: 11.9416, lng: 79.8083, cost: 1800, by: 'Rohan Das' },
  { id: 'pl3', name: 'Hogenakkal Falls', address: 'Dharmapuri, Tamil Nadu', lat: 12.1167, lng: 77.7667, cost: 2200, by: 'Isha Patel' },
]

export const outings = [
  { id: 'out1', title: 'Yelagiri Weekend', groupName: 'Weekend Wanderers', date: '2026-12-19', place: 'Yelagiri Hills', meetingPoint: 'Vellore bus stand, 8:00 AM', budget: 2500, status: 'upcoming', going: 4, total: 5 },
  { id: 'out2', title: 'Biryani Night', groupName: 'Foodie Friends', date: '2026-12-22', place: 'Hyderabad House', meetingPoint: 'Main entrance, 7:30 PM', budget: 900, status: 'upcoming', going: 3, total: 4 },
  { id: 'out3', title: 'Reunion Brunch', groupName: 'College Crew', date: '2026-11-15', place: 'Cafe Mocha', meetingPoint: 'Cafe lobby, 11:00 AM', budget: 700, status: 'past', going: 7, total: 8 },
]

export const notifications = [
  { id: 'n1', title: 'New poll', message: 'Meera created "Which weekend works best?"', time: '2h ago', read: false },
  { id: 'n2', title: 'RSVP update', message: 'Rohan is going to Yelagiri Weekend', time: '5h ago', read: false },
  { id: 'n3', title: 'Invitation', message: 'You were invited to College Crew', time: '1d ago', read: true },
]
