# 핵심 흐름 E2E가 재료 등록에서 시간 초과로 실패

**Symptom**: `e2e/core-loop.spec.ts`의 첫 번째 테스트가 냉장고 화면에서 30초 시간 초과로 실패한다.

**Observed evidence**: 로컬 Supabase를 대상으로 `bun run test:e2e`를 실행했다. `main`(55254e2)과 `feat/ingredient-and-meal-management`에서 똑같이 실패한다. 실패 시점의 스냅샷에서 `재료 이름` 콤보박스가 열린 채이고(`listbox`에 두부, 순두부) 나머지 화면이 `aria-hidden`이어서 `유통기한` 입력에 닿지 못한다.

**Suspected cause**: (추정) 테스트의 `register` 도우미가 이름을 채운 뒤 자동완성 팝업을 닫지 않는다.

**What was tried**: 테스트는 고치지 않고 두 브랜치의 결과만 비교했다. 실패는 그대로 남아 있다.

**Proposed next step**: `register`에서 팝업을 닫은 뒤(항목 선택 또는 Tab) 다음 입력으로 넘어가게 하고, 핵심 흐름 전체가 통과하는지 확인한다. Escape를 쓸 때는 입력값이 지워지지 않는지 먼저 확인한다.
