# 저장 실패 안내가 화면 밖에 나타남

**Symptom**: 화면 아래쪽에서 저장에 실패하면 안내가 맨 위에만 나타나, 스크롤한 상태에서는 보이지 않는다.

**Observed evidence**: `components/refood/refood-gate.tsx`가 `saveError`를 본문 맨 위의 일반 `Alert`로 그린다. 고정 위치가 아니다. 식사 기록 폼과 추천 목록은 화면 높이보다 길다. 이번 작업 이전부터 있던 구조다.

**Suspected cause**: (추정) 안내가 문서 흐름에 놓여 있다.

**What was tried**: 고치지 않았다.

**Proposed next step**: 390x844 화면에서 추천 목록 아래쪽 저장 실패를 재현한 뒤, 안내를 스크롤 위치와 상관없이 보이게 한다.
