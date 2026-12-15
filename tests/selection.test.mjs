import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTree, initialSelection, requiredSeats, selectBranch } from '../src/selection.ts';

const depts = [
  { id: 'a', parent: '' },
  { id: 'b', parent: 'a' },
  { id: 'c', parent: '' },
];
const matches = [
  { member: { id: 'one', departments: ['b'] }, action: '新增' },
  { member: { id: 'two', departments: ['b', 'c'] }, action: '复用账号' },
  { member: { id: 'three', departments: [] }, action: '恢复' },
  { member: { id: 'four', departments: ['a'] }, action: '冲突' },
];
const tree = buildTree(depts);

test('部门级联保留其他已选部门的成员，不自动选中冲突', () => {
  const all = initialSelection(depts, matches);
  assert.deepEqual([...all.people], ['one', 'two']);
  const subset = selectBranch(all, tree, matches, 'a', false);
  assert.deepEqual([...subset.units], ['c']);
  assert.deepEqual([...subset.people], ['two']);
  const again = selectBranch(subset, tree, matches, 'a', true);
  assert.deepEqual(again.people, all.people);
  assert.equal(requiredSeats(matches, again.people), 2);
});

test('重新计算保留手动缩小的范围，过滤已消失和冲突成员', () => {
  const selection = initialSelection(depts, matches, {
    people: new Set(['two', 'three', 'four', 'gone']),
    units: new Set(['c', 'gone']),
  });
  assert.deepEqual([...selection.people], ['two', 'three']);
  assert.deepEqual([...selection.units], ['c']);
  assert.equal(requiredSeats(matches, selection.people), 2);
});
