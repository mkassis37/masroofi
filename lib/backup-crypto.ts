import { Platform } from "react-native";
import { nativeBridge } from "./native-bridge";

const FORMAT = "masroofi-encrypted-backup-v1";
const ITERATIONS = 210_000;
const MIN_ITERATIONS = 100_000;
const MAX_ITERATIONS = 1_000_000;
const MIN_PASSWORD_LENGTH = 8;

function encodeBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  }
  return btoa(binary);
}

function decodeBase64(value: string): Uint8Array {
  const binary = atob(value);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  return buffer;
}

function getSubtleCrypto(): SubtleCrypto {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) throw new Error("Secure backup encryption is unavailable in this browser.");
  return subtle;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isEncryptedBackupPayload(payload: string): boolean {
  try {
    const parsed: unknown = JSON.parse(payload);
    return isRecord(parsed) && parsed.format === FORMAT;
  } catch {
    return false;
  }
}

async function deriveWebKey(password: string, salt: Uint8Array, iterations: number) {
  const subtle = getSubtleCrypto();
  const material = await subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveKey"]);
  return subtle.deriveKey(
    { name: "PBKDF2", salt: toArrayBuffer(salt), iterations, hash: "SHA-256" },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function encryptBackupPayload(payload: string, password: string): Promise<string> {
  if (password.length < MIN_PASSWORD_LENGTH) throw new Error("Use a backup password with at least 8 characters.");
  if (Platform.OS === "android") return nativeBridge.encryptBackup(payload, password);
  const subtle = getSubtleCrypto();
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveWebKey(password, salt, ITERATIONS);
  const ciphertext = await subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(payload));
  return JSON.stringify({
    format: FORMAT,
    kdf: "PBKDF2WithHmacSHA256",
    iterations: ITERATIONS,
    cipher: "AES-256-GCM",
    salt: encodeBase64(salt),
    iv: encodeBase64(iv),
    ciphertext: encodeBase64(new Uint8Array(ciphertext)),
  });
}

export async function decryptBackupPayload(encryptedPayload: string, password: string): Promise<string> {
  const parsed: unknown = JSON.parse(encryptedPayload);
  if (!isRecord(parsed)) throw new Error("Unsupported or damaged backup format.");
  if (!Object.prototype.hasOwnProperty.call(parsed, "format")) return encryptedPayload;
  if (parsed.format !== FORMAT) throw new Error("Unsupported or damaged encrypted backup.");
  if (password.length < MIN_PASSWORD_LENGTH) throw new Error("Use the password that protects this backup.");
  if (Platform.OS === "android") return nativeBridge.decryptBackup(encryptedPayload, password);
  const envelope = parsed as {
    format?: string;
    kdf?: string;
    iterations?: number;
    cipher?: string;
    salt?: string;
    iv?: string;
    ciphertext?: string;
  };
  if (
    envelope.format !== FORMAT ||
    envelope.kdf !== "PBKDF2WithHmacSHA256" ||
    envelope.cipher !== "AES-256-GCM" ||
    !Number.isInteger(envelope.iterations) ||
    (envelope.iterations ?? 0) < MIN_ITERATIONS ||
    (envelope.iterations ?? 0) > MAX_ITERATIONS ||
    !envelope.salt || !envelope.iv || !envelope.ciphertext
  ) throw new Error("Unsupported or damaged encrypted backup.");
  const salt = decodeBase64(envelope.salt);
  const iv = decodeBase64(envelope.iv);
  const ciphertext = decodeBase64(envelope.ciphertext);
  if (salt.length !== 16 || iv.length !== 12 || ciphertext.length < 16) throw new Error("Encrypted backup dimensions are invalid.");
  try {
    const subtle = getSubtleCrypto();
    const key = await deriveWebKey(password, salt, envelope.iterations!);
    const plaintext = await subtle.decrypt({ name: "AES-GCM", iv: toArrayBuffer(iv) }, key, toArrayBuffer(ciphertext));
    return new TextDecoder().decode(plaintext);
  } catch {
    throw new Error("The password is incorrect or the backup is damaged.");
  }
}
