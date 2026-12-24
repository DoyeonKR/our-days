// 시험 전용 — 가장 먼저 import 하면 Math.random 을 고정한다(habits 의 LAND_SESSION_SALT 처럼 모듈을 읽을 때 한 번 뽑는 세션 값이 실행마다 달라지지 않게).
// 앱 코드는 이 파일을 부르지 않는다
Math.random = () => 0.5;
export {};
