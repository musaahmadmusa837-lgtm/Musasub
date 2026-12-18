export async function hashPin(pin: string, uid: string): Promise<string> {
  const encoder = new TextEncoder();
  const payload = encoder.encode(`musasub:${uid}:${pin}`);
  const digest = await crypto.subtle.digest('SHA-256', payload);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function isWebAuthnSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.PublicKeyCredential !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    Boolean(navigator.credentials)
  );
}

export async function triggerBiometricCheck(
  uid: string,
  displayName: string
): Promise<{ verified: boolean; reason?: string }> {
  if (!isWebAuthnSupported()) {
    return {
      verified: false,
      reason: 'Biometric passkeys are unavailable on this browser. Please authorize with your 4-digit PIN.',
    };
  }
  try {
    const challenge = crypto.getRandomValues(new Uint8Array(32));
    const userIdBytes = new TextEncoder().encode(uid.slice(0, 32));
    const credential = await navigator.credentials.create({
      publicKey: {
        challenge,
        rp: { name: 'Musasub Data' },
        user: {
          id: userIdBytes,
          name: displayName || 'Musasub User',
          displayName: displayName || 'Musasub User',
        },
        pubKeyCredParams: [{ alg: -7, type: 'public-key' }],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required',
        },
        timeout: 45000,
      },
    });
    return { verified: Boolean(credential) };
  } catch {
    return {
      verified: false,
      reason: 'Device biometric prompt was cancelled or blocked in embedded preview. Enter your 4-digit PIN to continue.',
    };
  }
}
