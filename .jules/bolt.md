## 2025-09-12 - Precomputing Tree Indexing for Org Charts
**Learning:** In hierarchical tree structures (like Org Charts), performing recursive O(N) traversals during render for operations like `findNode`, `findParent`, or `countDescendants` leads to redundant computations whenever component props or filter states change.
**Action:** Pre-build O(1) index Maps (`nodeMap`, `parentMap`, `descendantsMap`) alongside tree creation in memoized builders so that UI interactions and metric cards do not trigger repetitive deep tree walks.
