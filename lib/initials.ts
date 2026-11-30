export function participantInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '';
  if (parts.length === 1) {
    if (parts[0].toLocaleLowerCase('pt-BR') === 'junior') return 'JR';
    return Array.from(parts[0]).slice(0, 2).join('').toLocaleUpperCase('pt-BR');
  }
  return `${Array.from(parts[0])[0]}${Array.from(parts[parts.length - 1])[0]}`.toLocaleUpperCase('pt-BR');
}
