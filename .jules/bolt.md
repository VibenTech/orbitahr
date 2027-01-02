## 2026-03-30 - Batch field-level permission filtering in API responses
**Learning:** Calling single-item object filtering functions inside array `.map()` allocates lookup `Set`s and runs array filtering repeatedly (`O(N)` set instantiations and `O(N * M)` operations). Furthermore, deleting object properties via `delete` degrades V8 hidden class optimization into dictionary mode.
**Action:** When filtering response arrays for RBAC/field policies, pre-calculate the property `Set` once before iterating, and build clean new objects by property assignment rather than `delete`.
