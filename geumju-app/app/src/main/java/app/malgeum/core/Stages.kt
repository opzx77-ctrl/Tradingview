package app.malgeum.core

/** 금주 기간에 따라 열리는 풍경 */
enum class Stage(val title: String, val afterHours: Int, val note: String) {
    NIGHT("취한 밤", 0, "네온이 번지고 비가 내립니다. 병 속 술이 빠지기를 기다려요."),
    AFTER_RAIN("비 갠 새벽", 24, "비가 그쳤어요. 빈 병에서 싹이 틉니다."),
    FIRST_LIGHT("첫 햇살", 3 * 24, "산 너머가 밝아 옵니다. 네온은 거의 꺼졌어요."),
    MORNING("맑은 아침", 7 * 24, "일주일. 하늘이 제 색을 찾았어요."),
    BLOSSOM("꽃 피는 들판", 14 * 24, "2주. 나무에 꽃이 피고 꽃잎이 날려요."),
    SUMMER("여름 숲", 30 * 24, "한 달. 병이 안 보일 만큼 잎이 우거졌어요."),
    SUNSET("노을 바다", 60 * 24, "두 달. 들판 너머로 바다가 열렸어요."),
    AUTUMN("단풍 산", 100 * 24, "백일. 산이 통째로 물들었어요."),
    SNOW("첫눈", 180 * 24, "반년. 세상이 조용해졌어요."),
    AURORA("오로라", 365 * 24, "일 년. 다시 밤이지만, 이번엔 맑은 밤입니다.");

    val afterMs: Long get() = afterHours * HOUR
    val next: Stage? get() = entries.getOrNull(ordinal + 1)

    companion object {
        fun of(elapsed: Long): Stage = entries.last { elapsed.coerceAtLeast(0) >= it.afterMs }

        /** 다음 풍경까지 얼마나 왔는지 0..1. 마지막 풍경이면 1. */
        fun progress(elapsed: Long): Float {
            val s = of(elapsed)
            val n = s.next ?: return 1f
            return ((elapsed.coerceAtLeast(0) - s.afterMs).toFloat() / (n.afterMs - s.afterMs)).coerceIn(0f, 1f)
        }
    }
}
