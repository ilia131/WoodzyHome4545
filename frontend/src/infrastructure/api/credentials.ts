type Credentials = { phone: string; password: string } | FormData;
const pending = new Map<string, Credentials>();

export function holdCredentials(value: Credentials) {
  const key = crypto.randomUUID();
  pending.set(key, value);
  return key;
}

export function takeCredentials(key: string) {
  const value = pending.get(key);
  pending.delete(key);
  return value;
}
