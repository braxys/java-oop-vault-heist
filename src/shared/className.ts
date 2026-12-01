export function toPascalCase(input: string): string {
  const words = input
    .trim()
    .replace(/[^A-Za-z0-9]+/g, ' ')
    .split(' ')
    .filter(Boolean);
  if (words.length === 0) return '';
  const joined = words
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join('');
  if (!/^[A-Za-z]/.test(joined)) return `Hacker${joined}`;
  return joined;
}
