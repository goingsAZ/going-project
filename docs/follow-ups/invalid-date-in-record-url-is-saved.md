# 주소의 없는 날짜가 식사 기록에 저장됨

**Symptom**: `/record?date=2026-13-45`를 열면 날짜 칸은 비어 보이는데, 저장하면 그 값이 식사 기록의 날짜로 남는다.

**Observed evidence**: 로컬 Supabase와 `next dev`에서 위 주소를 열고 메뉴만 적어 저장했다. `/calendar?date=2026-13-45`로 이동했고 저장 데이터의 `meals[].date`에 `2026-13-45`가 남았다. 앱 안의 링크는 달력에서 고른 날짜만 넘기므로 주소를 직접 고쳐야 생긴다.

**Suspected cause**: (추정) `lib/refood/date.ts`의 `isIsoDate`가 `YYYY-MM-DD` 모양만 검사한다. `/calendar?date=`도 같은 함수를 쓴다.

**What was tried**: 고치지 않았다.

**Proposed next step**: `isIsoDate`가 실제로 있는 날짜인지도 확인하게 하고, 없는 날짜는 오늘로 대신한다.
