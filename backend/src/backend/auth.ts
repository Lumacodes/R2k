import { randomUUID } from 'node:crypto';
import { BackendUser, users } from './store';
import { rewards } from './store';

const sessions = new Map<string, string>();

export function authenticate(email: string, password: string) {
  const user = users.find((candidate) => candidate.email === email && candidate.password === password);
  if (!user) return null;
  const token = randomUUID();
  sessions.set(token, user.id);
  return { token, user: publicUser(user) };
}

export function register(email: string, password: string, name: string) {
  if (users.some((user) => user.email === email)) return null;
  const user: BackendUser = {
    id: `user-${Date.now()}`,
    email,
    name,
    role: 'traveler',
    password,
    createdAt: new Date().toISOString(),
  };
  users.push(user);
  rewards.set(user.id, { userId: user.id, points: 0, earnHistory: [] });
  return authenticate(email, password);
}


export function createGuestSession(preferredId?: string, preferredName?: string) {
  const cleanId =
    preferredId && /^guest-[a-zA-Z0-9_-]{4,24}$/.test(preferredId)
      ? preferredId
      : `guest-${randomUUID().slice(0, 8)}`;
  let user = users.find((candidate) => candidate.id === cleanId);
  if (!user) {
    const tag = cleanId.slice(-4).toUpperCase();
    user = {
      id: cleanId,
      email: `${cleanId}@guest.r2k.local`,
      name: (preferredName && preferredName.trim().slice(0, 32)) || `Traveller #${tag}`,
      role: 'traveler',
      password: randomUUID(),
      createdAt: new Date().toISOString(),
    };
    users.push(user);
    rewards.set(user.id, { userId: user.id, points: 0, earnHistory: [] });
  }
  const token = randomUUID();
  sessions.set(token, user.id);
  return { token, user: publicUser(user), guest: true };
}

export function userFromToken(token: string | undefined) {
  if (!token) return null;
  const userId = sessions.get(token);
  const user = users.find((candidate) => candidate.id === userId);
  return user ? publicUser(user) : null;
}

export function revokeToken(token: string | undefined) {
  if (token) sessions.delete(token);
}

function publicUser(user: BackendUser) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    createdAt: user.createdAt,
  };
}