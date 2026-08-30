export type TaskCenter2NavigationSection = {
  id: string;
  top: number;
};

export function activeTaskCenter2NavigationId(
  sections: TaskCenter2NavigationSection[],
  activationOffset: number,
): string | null {
  if (sections.length === 0) return null;
  const ordered = [...sections].sort((left, right) => left.top - right.top);
  const reached = ordered.filter((section) => section.top <= activationOffset);
  return (reached.at(-1) ?? ordered[0]).id;
}
