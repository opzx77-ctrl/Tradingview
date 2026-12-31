package app.malgeum.core

data class Recovery(val afterHours: Int, val label: String, val text: String)

/** 일반적인 회복 흐름. 개인차가 크므로 단정하지 않는 문장으로 쓴다. */
val RECOVERY = listOf(
    Recovery(24, "하루", "탈수와 숙취가 가라앉기 시작해요."),
    Recovery(72, "3일", "매일 많이 마셨다면 이때까지가 금단 증상이 가장 센 시기예요. 심하면 병원에 가세요."),
    Recovery(7 * 24, "1주", "깊은 잠이 조금씩 돌아와요."),
    Recovery(14 * 24, "2주", "초기 지방간이라면 간에 낀 기름이 빠지기 시작해요."),
    Recovery(30 * 24, "한 달", "혈압, 몸무게, 인슐린 저항성이 좋아질 수 있어요."),
    Recovery(120 * 24, "120일", "적혈구가 거의 모두 새것으로 바뀌는 데 걸리는 시간이에요."),
    Recovery(365 * 24, "1년", "금주가 길어질수록 구강암과 식도암 위험이 내려가요."),
)
