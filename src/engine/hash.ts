export function checksum(payload: string) {
  // All valid payload fields (including card IDs) are ASCII.
  let hash = 0x811c9dc5
  for (let i = 0; i < payload.length; i++) hash = Math.imul(hash ^ payload.charCodeAt(i), 0x01000193)
  return (hash >>> 0).toString(16).padStart(8, '0')
}
export const hashSeed = (text: string) => parseInt(checksum(text), 16)
