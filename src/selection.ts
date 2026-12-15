export interface Department {
  id: string;
  name: string;
  parent: string;
}
export interface Match {
  member: { id: string; name: string; mobile: string; number: string; email: string; departments: string[] };
  action: string;
  accountId?: string;
}
export interface Selection {
  people: Set<string>;
  units: Set<string>;
}

export function toggle(ids: Set<string>, id: string, selected: boolean) {
  const next = new Set(ids);
  if (selected) next.add(id);
  else next.delete(id);
  return next;
}

export function initialSelection(departments: Department[], matches: Match[], previous?: Selection): Selection {
  return {
    units: new Set(departments.filter(d => !previous || previous.units.has(d.id)).map(d => d.id)),
    people: new Set(
      matches
        .filter(m => m.action !== '冲突' && (previous ? previous.people.has(m.member.id) : m.action !== '恢复'))
        .map(m => m.member.id),
    ),
  };
}

export function buildTree(departments: Department[]) {
  const ids = new Set(departments.map(d => d.id));
  const tree = new Map<string, Department[]>();
  for (const department of departments) {
    const parent = ids.has(department.parent) ? department.parent : '';
    if (!tree.has(parent)) tree.set(parent, []);
    tree.get(parent)!.push(department);
  }
  return tree;
}

export function selectBranch(
  selection: Selection,
  tree: Map<string, Department[]>,
  matches: Match[],
  id: string,
  checked: boolean,
) {
  const units = new Set(selection.units),
    people = new Set(selection.people);
  const branch = new Set([id]);
  for (const key of branch) {
    for (const child of tree.get(key) || []) branch.add(child.id);
    if (checked) units.add(key);
    else units.delete(key);
  }
  for (const { member, action } of matches) {
    if (!member.departments.some(d => branch.has(d))) continue;
    if (checked && action !== '冲突') people.add(member.id);
    if (!checked && !member.departments.some(d => units.has(d))) people.delete(member.id);
  }
  return { units, people };
}

export function requiredSeats(matches: Match[], people: Set<string>) {
  return matches.filter(x => people.has(x.member.id) && ['新增', '恢复', '复用账号'].includes(x.action)).length;
}
