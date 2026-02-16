const ENCRYPTION_KEY = 'NibavEliteElevators2025!!!!!!@@@';

/**
 * Encrypts a string using AES-256-CBC to match the backend format.
 * Format: ivHex:encryptedHex
 */
export async function encryptPayload(text: string): Promise<string> {
    const encoder = new TextEncoder();
    const data = encoder.encode(text);
    const keyData = encoder.encode(ENCRYPTION_KEY);

    // Import the key
    const key = await window.crypto.subtle.importKey(
        'raw',
        keyData,
        { name: 'AES-CBC' },
        false,
        ['encrypt']
    );

    // Generate a random IV
    const iv = window.crypto.getRandomValues(new Uint8Array(16));

    // Encrypt
    const encrypted = await window.crypto.subtle.encrypt(
        { name: 'AES-CBC', iv },
        key,
        data
    );

    // Convert to hex
    const ivHex = Array.from(iv)
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');

    const encryptedHex = Array.from(new Uint8Array(encrypted))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');

    return `${ivHex}:${encryptedHex}`;
}
