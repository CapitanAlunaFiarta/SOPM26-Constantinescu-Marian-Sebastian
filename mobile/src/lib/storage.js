import AsyncStorage from "@react-native-async-storage/async-storage";

export async function loadJson(key, fallback, validate) {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (raw == null) return fallback;
    const value = JSON.parse(raw);
    return validate && !validate(value) ? fallback : value;
  } catch {
    return fallback;
  }
}

export async function saveJson(key, value) {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch {}
}
