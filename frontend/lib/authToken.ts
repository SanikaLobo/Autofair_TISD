// Holds the login token used as "Authorization: Bearer" by the mobile app.
// The web app does not need it (it uses the HttpOnly cookie), so on the web nothing is stored.
// The mobile build replaces `storage` with Keychain/Keystore-backed secure storage (see lib/native).

export interface TokenStorage {
  get: () => Promise<string | null>;
  set: (token: string) => Promise<void>;
  remove: () => Promise<void>;
}

const noStorage: TokenStorage = {
  get: async () => null,
  set: async () => {},
  remove: async () => {},
};

let storage: TokenStorage = noStorage;
let token: string | null = null;

export const useTokenStorage = (s: TokenStorage) => {
  storage = s;
};

export const getToken = () => token;

export const loadToken = async () => {
  token = await storage.get();
  return token;
};

export const saveToken = async (value: string | undefined | null) => {
  if (!value) return;
  token = value;
  await storage.set(value);
};

export const clearToken = async () => {
  token = null;
  await storage.remove();
};
