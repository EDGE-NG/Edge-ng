export interface DropdownOptionLike {
  value: string;
  disabled?: boolean;
}

export function findFirstEnabledIndex(options: DropdownOptionLike[]): number {
  return options.findIndex((o) => !o.disabled);
}

export function findLastEnabledIndex(options: DropdownOptionLike[]): number {
  for (let i = options.length - 1; i >= 0; i--) {
    if (!options[i].disabled) return i;
  }
  return -1;
}

export function findInitialActiveIndex(options: DropdownOptionLike[], value: string): number {
  const selectedIdx = options.findIndex((o) => o.value === value && !o.disabled);
  if (selectedIdx !== -1) return selectedIdx;
  return findFirstEnabledIndex(options);
}

export function findNextEnabledIndex(
  options: DropdownOptionLike[],
  currentIndex: number,
  direction: 1 | -1
): number {
  if (options.length === 0) return -1;
  let idx = currentIndex;
  for (let step = 0; step < options.length; step++) {
    idx = (idx + direction + options.length) % options.length;
    if (!options[idx].disabled) return idx;
  }
  return -1;
}
