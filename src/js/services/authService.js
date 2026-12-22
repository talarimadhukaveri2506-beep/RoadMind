/**
 * Authentication Service (localStorage-backed).
 * Handles user registration, duplicate username/email validation, login,
 * session persistence, profile updates, and logout.
 */

const USERS_KEY = 'roammind_users';
const SESSION_KEY = 'roammind_session';

function readUsers() {
  try {
    const raw = localStorage.getItem(USERS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function writeUsers(users) {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

// Simple client-side deterministic obfuscation (demo only, no backend)
function encodePass(pass) {
  return btoa(unescape(encodeURIComponent(`rm::${pass}`)));
}

export const authService = {
  ensureDemoUser() {
    const users = readUsers();
    const exists = users.some((u) => u.username.toLowerCase() === 'madhu');
    if (!exists) {
      users.push({
        id: 'usr_demo_madhu',
        fullName: 'Madhu',
        username: 'madhu',
        email: 'madhu@roammind.demo',
        passwordHash: encodePass('Madhu@123'),
        createdAt: new Date().toISOString()
      });
      writeUsers(users);
    }
  },

  getSessionUser() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const session = JSON.parse(raw);
      const users = readUsers();
      return users.find((u) => u.id === session.userId) || null;
    } catch {
      return null;
    }
  },

  register({ fullName, username, email, password }) {
    const users = readUsers();
    const cleanUsername = username.trim().toLowerCase();
    const cleanEmail = email.trim().toLowerCase();

    if (users.some((u) => u.username.toLowerCase() === cleanUsername)) {
      return { ok: false, errorKey: 'auth.errDuplicateUsername', field: 'username' };
    }
    if (users.some((u) => u.email.toLowerCase() === cleanEmail)) {
      return { ok: false, errorKey: 'auth.errDuplicateEmail', field: 'email' };
    }

    const newUser = {
      id: `usr_${Date.now()}`,
      fullName: fullName.trim(),
      username: username.trim(),
      email: email.trim(),
      passwordHash: encodePass(password),
      createdAt: new Date().toISOString()
    };

    users.push(newUser);
    writeUsers(users);
    localStorage.setItem(SESSION_KEY, JSON.stringify({ userId: newUser.id }));
    return { ok: true, user: newUser };
  },

  login({ identifier, password }) {
    this.ensureDemoUser();
    const users = readUsers();
    const needle = identifier.trim().toLowerCase();
    const hash = encodePass(password);

    const found = users.find(
      (u) =>
        (u.username.toLowerCase() === needle || u.email.toLowerCase() === needle) &&
        u.passwordHash === hash
    );

    if (!found) {
      return { ok: false, errorKey: 'auth.errInvalidCredentials' };
    }

    localStorage.setItem(SESSION_KEY, JSON.stringify({ userId: found.id }));
    return { ok: true, user: found };
  },

  updateProfile(userId, { fullName, username, email }) {
    const users = readUsers();
    const cleanUsername = username.trim().toLowerCase();
    const cleanEmail = email.trim().toLowerCase();

    if (users.some((u) => u.id !== userId && u.username.toLowerCase() === cleanUsername)) {
      return { ok: false, errorKey: 'auth.errDuplicateUsername', field: 'username' };
    }
    if (users.some((u) => u.id !== userId && u.email.toLowerCase() === cleanEmail)) {
      return { ok: false, errorKey: 'auth.errDuplicateEmail', field: 'email' };
    }

    const idx = users.findIndex((u) => u.id === userId);
    if (idx === -1) return { ok: false, errorKey: 'auth.errInvalidCredentials' };

    users[idx] = {
      ...users[idx],
      fullName: fullName.trim(),
      username: username.trim(),
      email: email.trim()
    };
    writeUsers(users);
    return { ok: true, user: users[idx] };
  },

  logout() {
    localStorage.removeItem(SESSION_KEY);
  }
};
